import asyncio
import json
import logging
import secrets
from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import RedirectResponse
from sqlalchemy.orm import Session
from upstash_redis.asyncio import Redis

from core import cache_keys as keys
from core.config import settings
from core.dependencies import get_current_user, get_session_id
from core.redis_client import get_redis
from auth.oauth import build_authorization_url, exchange_code, fetch_userinfo, generate_pkce_pair
from auth.token_manager import TokenManager
from db import get_db
from db import repository as repo

logger = logging.getLogger(__name__)
router = APIRouter(tags=["auth"])

OAUTH_STATE_TTL = 600  # 10 minutes
REDIS_DELETE_BATCH = 100


@router.get("/login")
async def login(redis: Redis = Depends(get_redis)):
    state = secrets.token_urlsafe(16)
    code_verifier, code_challenge = generate_pkce_pair()

    await redis.set(
        f"oauth:{state}",
        json.dumps({"code_verifier": code_verifier}),
        ex=OAUTH_STATE_TTL,
    )

    logger.info("OAuth login initiated, state=%s", state[:8] + "...")
    return {"url": build_authorization_url(state, code_challenge)}


@router.get("/callback")
async def callback(
    code: str,
    state: str,
    redis: Redis = Depends(get_redis),
):
    raw = await redis.get(f"oauth:{state}")
    if not raw:
        logger.warning("OAuth callback state mismatch — possible CSRF or expired")
        raise HTTPException(status_code=400, detail="Invalid or expired state")

    await redis.delete(f"oauth:{state}")
    code_verifier = json.loads(raw)["code_verifier"]

    tokens = await exchange_code(code, code_verifier)
    userinfo = await fetch_userinfo(tokens["access_token"])

    session_id = secrets.token_urlsafe(32)
    tm = TokenManager(redis)
    await tm.save_session(session_id, userinfo, tokens)

    logger.info("User authenticated: %s", userinfo.get("email"))
    # Hand the session token to the SPA via the URL fragment (not sent to servers/logs)
    return RedirectResponse(f"{settings.frontend_url}/#token={session_id}")


@router.get("/me")
async def me(user: dict = Depends(get_current_user)):
    return {k: v for k, v in user.items() if k != "tokens"}


async def _forget_user(email: str, redis: Redis, db: Session) -> dict:
    """Delete the user's stored playlists/history and every cache entry tied to them.
    Each part is best-effort: a failure is logged and the rest still runs."""
    playlist_ids: set[str] = set()
    forgotten = 0
    try:
        opened = await asyncio.to_thread(repo.delete_user_data, db, email)
        forgotten = len(opened)
        playlist_ids.update(opened)
    except Exception:
        db.rollback()
        logger.exception("Logout: failed to delete stored data for %s", email)

    deleted_keys = 0
    try:
        # The cached list of the user's own playlists names more playlists whose data is cached.
        owned = await redis.get(keys.user_playlists(email))
        if owned:
            playlist_ids.update(p["id"] for p in json.loads(owned) if p.get("id"))
        to_delete = [keys.user_playlists(email), keys.accessed_playlists(email)]
        for pid in playlist_ids:
            to_delete += [keys.playlist_items(pid), keys.playlist_meta(pid)]
        for start in range(0, len(to_delete), REDIS_DELETE_BATCH):
            deleted_keys += await redis.delete(*to_delete[start:start + REDIS_DELETE_BATCH])
    except Exception:
        logger.exception("Logout: failed to clear cache for %s", email)

    return {"playlists_forgotten": forgotten, "cache_keys_deleted": deleted_keys}


@router.post("/logout")
async def logout(
    session_id: str = Depends(get_session_id),
    redis: Redis = Depends(get_redis),
    db: Session = Depends(get_db),
):
    """End the session and forget the user: stored playlists, access history and caches.
    Works even if the session already expired; the session is always deleted."""
    tm = TokenManager(redis)
    user = await tm.get_user(session_id)
    cleared = {"playlists_forgotten": 0, "cache_keys_deleted": 0}
    if user and user.get("email"):
        cleared = await _forget_user(user["email"], redis, db)
    await tm.delete_session(session_id)
    logger.info("Session terminated: %s (%s)", session_id[:8] + "...", cleared)
    return {"detail": "Logged out", **cleared}

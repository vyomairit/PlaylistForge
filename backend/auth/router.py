import json
import logging
import secrets
from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import RedirectResponse
from upstash_redis.asyncio import Redis

from core.config import settings
from core.dependencies import get_current_user, get_session_id
from core.redis_client import get_redis
from auth.oauth import build_authorization_url, exchange_code, fetch_userinfo, generate_pkce_pair
from auth.token_manager import TokenManager

logger = logging.getLogger(__name__)
router = APIRouter(tags=["auth"])

OAUTH_STATE_TTL = 600  # 10 minutes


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


@router.post("/logout")
async def logout(
    session_id: str = Depends(get_session_id),
    redis: Redis = Depends(get_redis),
):
    tm = TokenManager(redis)
    await tm.delete_session(session_id)
    logger.info("Session terminated: %s", session_id[:8] + "...")
    return {"detail": "Logged out"}

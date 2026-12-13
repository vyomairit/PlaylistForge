import asyncio
import json
import logging
import math

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from upstash_redis.asyncio import Redis

from core.dependencies import get_current_user
from core.logging_config import setup_logging
from core.redis_client import get_redis
from db import get_db
from db import repository as repo
from models.schemas import AddVideoRequest, CreatePlaylistRequest
from youtube.client import VIDEOS_PER_REQUEST, YouTubeClient
from youtube.quota_guard import QuotaGuard

logger = logging.getLogger(__name__)
setup_logging()

router = APIRouter(tags=["youtube"])

# TTLs (seconds)
_TTL_PLAYLIST_META = 3600   
_TTL_PLAYLIST_ITEMS = 1800  
_TTL_USER_PLAYLISTS = 300   
_TTL_ACCESSED = 120         


def _items_cache_key(playlist_id: str) -> str:
    return f"playlist_items:v3:{playlist_id}"


def _yt_client(user: dict) -> YouTubeClient:
    tokens = user.get("tokens", {})
    return YouTubeClient(
        access_token=tokens.get("access_token", ""),
        refresh_token=tokens.get("refresh_token"),
    )


async def _cache_get(redis: Redis, key: str):
    raw = await redis.get(key)
    return json.loads(raw) if raw else None


async def _cache_set(redis: Redis, key: str, value, ttl: int):
    await redis.set(key, json.dumps(value), ex=ttl)


def _persist_playlist_access(db: Session, email: str, playlist_data: dict):
    user = repo.upsert_user(db, email)
    playlist = repo.upsert_playlist(
        db,
        yt_playlist_id=playlist_data["id"],
        title=playlist_data.get("title", ""),
        description=playlist_data.get("description", ""),
        thumbnail_url=playlist_data.get("thumbnail_url", ""),
        item_count=playlist_data.get("item_count", 0),
    )
    repo.record_access(db, user, playlist)


@router.get("/playlist")
async def get_playlist_items(
    playlist_id: str,
    user: dict = Depends(get_current_user),
    redis: Redis = Depends(get_redis),
    db: Session = Depends(get_db),
):
    cache_key = _items_cache_key(playlist_id)
    cached = await _cache_get(redis, cache_key)
    if cached:
        logger.debug("Cache hit: %s", cache_key)
        return {"items": cached}

    guard = QuotaGuard(redis)
    await guard.consume(units=1)
    client = _yt_client(user)
    items = await client.get_playlist_items(playlist_id)
    logger.info("Fetched %d items from playlist %s", len(items), playlist_id)

    video_ids = list(dict.fromkeys(i["video_id"] for i in items if i["video_id"]))
    if video_ids:
        await guard.consume(units=math.ceil(len(video_ids) / VIDEOS_PER_REQUEST))
        durations = await client.get_video_durations(video_ids)
        for item in items:
            item["duration_seconds"] = durations.get(item["video_id"])

    await _cache_set(redis, cache_key, items, _TTL_PLAYLIST_ITEMS)

    # fetch metadata to persist (may hit cache)
    meta_key = f"playlist_meta:{playlist_id}"
    meta = await _cache_get(redis, meta_key)
    if not meta:
        await guard.consume(units=1)
        meta = await client.get_playlist(playlist_id)
        if meta:
            await _cache_set(redis, meta_key, meta, _TTL_PLAYLIST_META)

    if meta:
        email = user.get("email", "")
        await asyncio.to_thread(_persist_playlist_access, db, email, meta)

    return {"items": items}


@router.get("/playlists/accessed")
async def get_accessed_playlists(
    user: dict = Depends(get_current_user),
    redis: Redis = Depends(get_redis),
    db: Session = Depends(get_db),
):
    email = user.get("email", "")
    cache_key = f"accessed_playlists:{email}"
    cached = await _cache_get(redis, cache_key)
    if cached:
        return {"playlists": cached}

    playlists = await asyncio.to_thread(repo.get_accessed_playlists, db, email)
    await _cache_set(redis, cache_key, playlists, _TTL_ACCESSED)
    return {"playlists": playlists}


@router.get("/playlists/{playlist_id}")
async def get_playlist(
    playlist_id: str,
    user: dict = Depends(get_current_user),
    redis: Redis = Depends(get_redis),
    db: Session = Depends(get_db),
):
    cache_key = f"playlist_meta:{playlist_id}"
    cached = await _cache_get(redis, cache_key)
    if cached:
        logger.debug("Cache hit: %s", cache_key)
        email = user.get("email", "")
        await asyncio.to_thread(_persist_playlist_access, db, email, cached)
        return cached

    guard = QuotaGuard(redis)
    await guard.consume(units=1)
    client = _yt_client(user)
    playlist = await client.get_playlist(playlist_id)

    if not playlist:
        raise HTTPException(status_code=404, detail="Playlist not found")

    await _cache_set(redis, cache_key, playlist, _TTL_PLAYLIST_META)

    email = user.get("email", "")
    await asyncio.to_thread(_persist_playlist_access, db, email, playlist)

    return playlist


@router.get("/playlists")
async def get_user_playlists(
    user: dict = Depends(get_current_user),
    redis: Redis = Depends(get_redis),
    db: Session = Depends(get_db),
):
    email = user.get("email", "")
    cache_key = f"user_playlists:{email}"
    cached = await _cache_get(redis, cache_key)
    if cached:
        logger.debug("Cache hit: %s", cache_key)
        return {"playlists": cached}

    guard = QuotaGuard(redis)
    await guard.consume(units=1)
    client = _yt_client(user)
    playlists = await client.get_user_playlists()

    await _cache_set(redis, cache_key, playlists, _TTL_USER_PLAYLISTS)

    async def _persist_all():
        for p in playlists:
            await asyncio.to_thread(_persist_playlist_access, db, email, p)

    asyncio.ensure_future(_persist_all())

    return {"playlists": playlists}


@router.post("/playlists")
async def create_playlist(
    body: CreatePlaylistRequest,
    user: dict = Depends(get_current_user),
    redis: Redis = Depends(get_redis),
):
    guard = QuotaGuard(redis)
    await guard.consume(units=50)
    client = _yt_client(user)
    result = await client.create_playlist(body.title, body.description, body.privacy)
    logger.info("Created playlist '%s' (privacy=%s)", body.title, body.privacy)
    # invalidate user playlists cache
    await redis.delete(f"user_playlists:{user.get('email', '')}")
    return result


@router.post("/playlists/{playlist_id}/videos")
async def add_video(
    playlist_id: str,
    body: AddVideoRequest,
    user: dict = Depends(get_current_user),
    redis: Redis = Depends(get_redis),
):
    guard = QuotaGuard(redis)
    await guard.consume(units=50)
    client = _yt_client(user)
    result = await client.add_video_to_playlist(playlist_id, body.video_id)
    logger.info("Added video %s to playlist %s", body.video_id, playlist_id)
    # invalidate items cache for this playlist
    await redis.delete(_items_cache_key(playlist_id))
    return result


@router.delete("/playlists/{playlist_id}/items/{playlist_item_id}", status_code=204)
async def remove_playlist_item(
    playlist_id: str,
    playlist_item_id: str,
    user: dict = Depends(get_current_user),
    redis: Redis = Depends(get_redis),
):
    guard = QuotaGuard(redis)
    await guard.consume(units=50)
    client = _yt_client(user)
    await client.remove_playlist_item(playlist_item_id)
    logger.info("Removed item %s from playlist %s", playlist_item_id, playlist_id)
    # item list, item_count in metadata and the user's playlist list are all stale now
    await redis.delete(
        _items_cache_key(playlist_id),
        f"playlist_meta:{playlist_id}",
        f"user_playlists:{user.get('email', '')}",
    )


@router.get("/quota")
async def quota_status(redis: Redis = Depends(get_redis)):
    guard = QuotaGuard(redis)
    used = await guard.current_usage()
    return {"used": used, "limit": 10_000}

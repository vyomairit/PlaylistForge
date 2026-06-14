from fastapi import Depends, HTTPException
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from upstash_redis.asyncio import Redis

from core.redis_client import get_redis
from auth.token_manager import TokenManager

bearer_scheme = HTTPBearer(auto_error=False)


async def get_session_id(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
) -> str:
    if not credentials:
        raise HTTPException(status_code=401, detail="Not authenticated")
    return credentials.credentials


async def get_current_user(
    session_id: str = Depends(get_session_id),
    redis: Redis = Depends(get_redis),
) -> dict:
    tm = TokenManager(redis)
    user = await tm.get_user(session_id)
    if not user:
        raise HTTPException(status_code=401, detail="Session expired")
    return user

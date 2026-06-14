import json
import logging
from upstash_redis.asyncio import Redis

logger = logging.getLogger(__name__)

SESSION_TTL = 60 * 60 * 24 * 7  # 7 days


class TokenManager:
    def __init__(self, redis: Redis):
        self.redis = redis

    async def save_session(self, session_id: str, user_info: dict, tokens: dict) -> None:
        logger.debug("Saving session for user: %s", user_info.get("email"))
        payload = {**user_info, "tokens": tokens}
        await self.redis.set(
            f"session:{session_id}",
            json.dumps(payload),
            ex=SESSION_TTL,
        )

    async def get_user(self, session_id: str) -> dict | None:
        raw = await self.redis.get(f"session:{session_id}")
        if not raw:
            return None
        return json.loads(raw)

    async def update_tokens(self, session_id: str, tokens: dict) -> None:
        user = await self.get_user(session_id)
        if user:
            user["tokens"] = {**user.get("tokens", {}), **tokens}
            await self.redis.set(
                f"session:{session_id}",
                json.dumps(user),
                ex=SESSION_TTL,
            )

    async def delete_session(self, session_id: str) -> None:
        logger.debug("Deleting session: %s", session_id[:8] + "...")
        await self.redis.delete(f"session:{session_id}")

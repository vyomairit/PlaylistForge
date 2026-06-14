import logging
from upstash_redis.asyncio import Redis

logger = logging.getLogger(__name__)

DAILY_QUOTA_LIMIT = 10_000
QUOTA_KEY = "yt:quota:daily"
QUOTA_TTL = 60 * 60 * 24  # 24 hours


class QuotaGuard:
    def __init__(self, redis: Redis):
        self.redis = redis

    async def consume(self, units: int = 1) -> int:
        pipe = self.redis.pipeline()
        pipe.incrby(QUOTA_KEY, units)
        pipe.expire(QUOTA_KEY, QUOTA_TTL)
        results = await pipe.exec()
        used = results[0]
        if used > DAILY_QUOTA_LIMIT:
            logger.error("YouTube API quota exceeded: %d/%d", used, DAILY_QUOTA_LIMIT)
            raise RuntimeError(f"YouTube API quota exceeded ({used}/{DAILY_QUOTA_LIMIT})")
        logger.debug("Quota consumed %d units, total used: %d/%d", units, used, DAILY_QUOTA_LIMIT)
        return used

    async def current_usage(self) -> int:
        val = await self.redis.get(QUOTA_KEY)
        return int(val) if val else 0

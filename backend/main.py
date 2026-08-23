import logging
import json
import os
import asyncio
import httpx
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from googleapiclient.errors import HttpError

from core.config import settings
from core.logging_config import setup_logging
from auth.router import router as auth_router
from youtube.router import router as youtube_router
from db.db_client import SupabaseClient

logger = logging.getLogger(__name__)


KEEP_ALIVE_INTERVAL_SECONDS = 14 * 60

async def _keep_alive():
    url = os.environ.get("RENDER_EXTERNAL_URL")
    if not url:
        logger.info("RENDER_EXTERNAL_URL unset — keep-alive disabled")
        return
    async with httpx.AsyncClient(timeout=30) as client:
        while True:
            await asyncio.sleep(KEEP_ALIVE_INTERVAL_SECONDS)
            try:
                resp = await client.get(url)
                logger.info(f"keep-alive ping {url} -> {resp.status_code}")
            except Exception as exc:
                logger.warning(f"keep-alive ping failed: {exc}")
                

@asynccontextmanager
async def lifespan(app: FastAPI):
    setup_logging()
    logger.info("PlaylistForge API starting up")
    SupabaseClient().create_tables()
    keep_alive_task = asyncio.create_task(_keep_alive())
    yield
    keep_alive_task.cancel()
    logger.info("PlaylistForge API shutting down")


app = FastAPI(title="PlaylistForge API", lifespan=lifespan)


@app.exception_handler(HttpError)
async def youtube_error_handler(request: Request, exc: HttpError):
    try:
        payload = json.loads(exc.content.decode("utf-8"))
        reason = payload["error"]["errors"][0]["reason"]
    except (AttributeError, KeyError, IndexError, TypeError, json.JSONDecodeError):
        reason = None

    if reason == "youtubeSignupRequired":
        return JSONResponse(
            status_code=400,
            content={
                "detail": (
                    "This Google account needs an active YouTube channel. "
                    "Open YouTube, finish channel setup, then sign in again."
                )
            },
        )

    return JSONResponse(status_code=exc.resp.status, content={"detail": "YouTube request failed"})

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.allowed_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth_router, prefix="/api/auth")
app.include_router(youtube_router, prefix="/api/youtube")


@app.get("/api/health")
async def health():
    return {"status": "ok"}

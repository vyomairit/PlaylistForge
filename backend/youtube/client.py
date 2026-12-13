import asyncio
import logging
import re

from google.oauth2.credentials import Credentials
from google.auth.transport.requests import Request
from googleapiclient.discovery import build

from core.config import settings

logger = logging.getLogger(__name__)


class YouTubeClient:
    def __init__(self, access_token: str, refresh_token: str | None = None):
        self._creds = Credentials(
            token=access_token,
            refresh_token=refresh_token,
            client_id=settings.client_id,
            client_secret=settings.client_secret,
            token_uri="https://oauth2.googleapis.com/token",
        )

    def _service(self):
        if self._creds.expired and self._creds.refresh_token:
            logger.info("Access token expired, refreshing")
            self._creds.refresh(Request())
        return build("youtube", "v3", credentials=self._creds, cache_discovery=False)

    async def get_playlist_items(self, playlist_id: str) -> list[dict]:
        def _fetch() -> list[dict]:
            svc = self._service()
            raw: list[dict] = []
            page_token = None
            while True:
                kwargs: dict = dict(part="snippet,contentDetails", playlistId=playlist_id, maxResults=50)
                if page_token:
                    kwargs["pageToken"] = page_token
                data = svc.playlistItems().list(**kwargs).execute()
                raw.extend(data.get("items", []))
                page_token = data.get("nextPageToken")
                if not page_token:
                    break
            return [_map_video(i) for i in raw]

        return await asyncio.to_thread(_fetch)

    async def get_video_durations(self, video_ids: list[str]) -> dict[str, int]:
        """Duration in seconds per video id. Costs 1 quota unit per 50 ids.
        Deleted or private videos are absent from the result."""
        def _fetch() -> dict[str, int]:
            svc = self._service()
            out: dict[str, int] = {}
            for start in range(0, len(video_ids), VIDEOS_PER_REQUEST):
                batch = video_ids[start:start + VIDEOS_PER_REQUEST]
                data = svc.videos().list(part="contentDetails", id=",".join(batch), maxResults=VIDEOS_PER_REQUEST).execute()
                for v in data.get("items", []):
                    seconds = parse_iso8601_duration(v.get("contentDetails", {}).get("duration", ""))
                    if seconds is not None:
                        out[v["id"]] = seconds
            return out

        return await asyncio.to_thread(_fetch)

    async def get_playlist(self, playlist_id: str) -> dict:
        def _fetch() -> dict:
            svc = self._service()
            data = svc.playlists().list(
                part="snippet,contentDetails",
                id=playlist_id,
            ).execute()
            items = data.get("items", [])
            return _map_playlist(items[0]) if items else {}

        return await asyncio.to_thread(_fetch)

    async def get_user_playlists(self) -> list[dict]:
        def _fetch() -> list[dict]:
            svc = self._service()
            raw: list[dict] = []

            # owned playlists (paginated)
            page_token = None
            while True:
                kwargs: dict = dict(part="snippet,contentDetails", mine=True, maxResults=50)
                if page_token:
                    kwargs["pageToken"] = page_token
                data = svc.playlists().list(**kwargs).execute()
                raw.extend(data.get("items", []))
                page_token = data.get("nextPageToken")
                if not page_token:
                    break

            # channel special playlists (likes, uploads) — only ones the API exposes
            ch_data = svc.channels().list(part="contentDetails", mine=True).execute()
            channels = ch_data.get("items", [])
            if channels:
                related = channels[0].get("contentDetails", {}).get("relatedPlaylists", {})
                special_ids = [
                    pid for key, pid in related.items()
                    if key in ("likes", "uploads") and pid
                ]
                seen = {p["id"] for p in raw}
                new_ids = [pid for pid in special_ids if pid not in seen]
                if new_ids:
                    sp_data = svc.playlists().list(
                        part="snippet,contentDetails",
                        id=",".join(new_ids),
                    ).execute()
                    raw.extend(sp_data.get("items", []))

            return [_map_playlist(i) for i in raw]

        return await asyncio.to_thread(_fetch)

    async def create_playlist(self, title: str, description: str = "", privacy: str = "private") -> dict:
        def _create() -> dict:
            return self._service().playlists().insert(
                part="snippet,status",
                body={
                    "snippet": {"title": title, "description": description},
                    "status": {"privacyStatus": privacy},
                },
            ).execute()

        return await asyncio.to_thread(_create)

    async def add_video_to_playlist(self, playlist_id: str, video_id: str) -> dict:
        def _add() -> dict:
            return self._service().playlistItems().insert(
                part="snippet",
                body={
                    "snippet": {
                        "playlistId": playlist_id,
                        "resourceId": {"kind": "youtube#video", "videoId": video_id},
                    }
                },
            ).execute()

        return await asyncio.to_thread(_add)

    async def remove_playlist_item(self, playlist_item_id: str) -> None:
        def _remove() -> None:
            self._service().playlistItems().delete(id=playlist_item_id).execute()

        await asyncio.to_thread(_remove)


VIDEOS_PER_REQUEST = 50

_DURATION_RE = re.compile(
    r"^P(?:(?P<d>\d+)D)?(?:T(?:(?P<h>\d+)H)?(?:(?P<m>\d+)M)?(?:(?P<s>\d+)S)?)?$"
)


def parse_iso8601_duration(value: str) -> int | None:
    """'PT1H2M3S' -> 3723. Returns None for empty or unparseable values (e.g. live streams 'P0D' -> 0)."""
    match = _DURATION_RE.match(value or "")
    if not match or value in ("P", "PT"):
        return None
    parts = {k: int(v) if v else 0 for k, v in match.groupdict().items()}
    return parts["d"] * 86400 + parts["h"] * 3600 + parts["m"] * 60 + parts["s"]


def _map_playlist(item: dict) -> dict:
    snippet = item.get("snippet", {})
    thumbnails = snippet.get("thumbnails", {})
    thumb = (thumbnails.get("medium") or thumbnails.get("default") or {}).get("url", "")
    return {
        "id": item["id"],
        "title": snippet.get("title", ""),
        "description": snippet.get("description", ""),
        "item_count": item.get("contentDetails", {}).get("itemCount", 0),
        "thumbnail_url": thumb,
    }


def _map_video(item: dict) -> dict:
    snippet = item.get("snippet", {})
    thumbnails = snippet.get("thumbnails", {})
    thumb = (thumbnails.get("medium") or thumbnails.get("default") or {}).get("url", "")
    return {
        "playlist_item_id": item.get("id", ""),
        "video_id": item.get("contentDetails", {}).get("videoId", ""),
        "title": snippet.get("title", ""),
        "description": snippet.get("description", ""),
        "thumbnail_url": thumb,
        "channel_title": snippet.get("videoOwnerChannelTitle", ""),
        "published_at": snippet.get("publishedAt", ""),
    }

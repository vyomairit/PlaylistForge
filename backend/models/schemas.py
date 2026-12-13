from pydantic import BaseModel
from typing import Literal


class CreatePlaylistRequest(BaseModel):
    title: str
    description: str = ""
    privacy: Literal["public", "unlisted", "private"] = "private"


class AddVideoRequest(BaseModel):
    video_id: str


class VideoItem(BaseModel):
    playlist_item_id: str
    video_id: str
    title: str
    description: str
    thumbnail_url: str
    channel_title: str
    published_at: str
    duration_seconds: int | None = None


class PlaylistSummary(BaseModel):
    id: str
    title: str
    description: str
    item_count: int
    thumbnail_url: str

from datetime import datetime, timezone

from sqlalchemy.orm import Session

from db.schema import Playlist, User, UserAccessedPlaylist


def _now():
    return datetime.now(timezone.utc)


def upsert_user(db: Session, email: str) -> User:
    user = db.query(User).filter_by(email=email).first()
    if not user:
        user = User(email=email)
        db.add(user)
        db.commit()
        db.refresh(user)
    return user


def upsert_playlist(db: Session, yt_playlist_id: str, title: str, description: str = "", thumbnail_url: str = "", item_count: int = 0) -> Playlist:
    playlist = db.query(Playlist).filter_by(yt_playlist_id=yt_playlist_id).first()
    if playlist:
        playlist.title = title
        playlist.description = description
        playlist.thumbnail_url = thumbnail_url
        playlist.item_count = item_count
        playlist.updated_at = _now()
    else:
        playlist = Playlist(
            yt_playlist_id=yt_playlist_id,
            title=title,
            description=description,
            thumbnail_url=thumbnail_url,
            item_count=item_count,
        )
        db.add(playlist)
    db.commit()
    db.refresh(playlist)
    return playlist


def record_access(db: Session, user: User, playlist: Playlist) -> None:
    access = db.query(UserAccessedPlaylist).filter_by(user_id=user.id, playlist_id=playlist.id).first()
    if access:
        access.last_accessed_at = _now()
    else:
        access = UserAccessedPlaylist(user_id=user.id, playlist_id=playlist.id)
        db.add(access)
    db.commit()


def get_accessed_playlists(db: Session, email: str) -> list[dict]:
    user = db.query(User).filter_by(email=email).first()
    if not user:
        return []
    accesses = (
        db.query(UserAccessedPlaylist)
        .filter_by(user_id=user.id)
        .join(UserAccessedPlaylist.playlist)
        .order_by(UserAccessedPlaylist.last_accessed_at.desc())
        .all()
    )
    return [
        {
            "id": a.playlist.yt_playlist_id,
            "title": a.playlist.title,
            "description": a.playlist.description,
            "thumbnail_url": a.playlist.thumbnail_url,
            "item_count": a.playlist.item_count,
            "last_accessed_at": a.last_accessed_at.isoformat(),
        }
        for a in accesses
    ]

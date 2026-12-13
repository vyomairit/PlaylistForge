from datetime import datetime, timezone

from sqlalchemy import select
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


def delete_user_data(db: Session, email: str) -> list[str]:
    """Forget a user on logout: their row, their access history, and any stored
    playlist that no other user has opened. Playlists other users still reference
    are kept, since they back those users' "recently accessed" lists.

    Returns the YouTube ids of the playlists the user had opened, so the caller
    can clear their cached data too."""
    user = db.query(User).filter_by(email=email).first()
    if not user:
        return []

    playlist_ids = [a.playlist_id for a in db.query(UserAccessedPlaylist).filter_by(user_id=user.id)]
    yt_ids = [
        p.yt_playlist_id for p in db.query(Playlist).filter(Playlist.id.in_(playlist_ids))
    ] if playlist_ids else []

    db.query(UserAccessedPlaylist).filter_by(user_id=user.id).delete(synchronize_session=False)
    db.query(User).filter_by(id=user.id).delete(synchronize_session=False)
    if playlist_ids:
        still_referenced = select(UserAccessedPlaylist.playlist_id).where(
            UserAccessedPlaylist.playlist_id.in_(playlist_ids)
        )
        db.query(Playlist).filter(
            Playlist.id.in_(playlist_ids), ~Playlist.id.in_(still_referenced)
        ).delete(synchronize_session=False)
    db.commit()
    return yt_ids

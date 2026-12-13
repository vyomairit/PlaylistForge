"""Redis key names shared by the YouTube routes (which fill the cache) and logout (which clears it)."""


def playlist_items(playlist_id: str) -> str:
    return f"playlist_items:v3:{playlist_id}"


def playlist_meta(playlist_id: str) -> str:
    return f"playlist_meta:{playlist_id}"


def user_playlists(email: str) -> str:
    return f"user_playlists:{email}"


def accessed_playlists(email: str) -> str:
    return f"accessed_playlists:{email}"

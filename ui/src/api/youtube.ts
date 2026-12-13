import { createClient } from './client'

const client = createClient('/api/youtube')

export interface VideoItem {
  /** The video's entry in this playlist; needed to remove it. */
  playlist_item_id: string
  video_id: string
  title: string
  description: string
  thumbnail_url: string
  channel_title: string
  published_at: string
  /** null when YouTube has no duration (deleted/private video); 0 for live streams. */
  duration_seconds?: number | null
}

export interface PlaylistSummary {
  id: string
  title: string
  description: string
  item_count: number
  thumbnail_url: string
}

export interface AccessedPlaylist extends PlaylistSummary {
  last_accessed_at: string
}

export interface QuotaStatus {
  used: number
  limit: number
}

export async function getPlaylistItems(playlistId: string): Promise<VideoItem[]> {
  const { data } = await client.get<{ items: VideoItem[] }>('/playlist', {
    params: { playlist_id: playlistId },
  })
  return data.items
}

export async function getPlaylist(playlistId: string): Promise<PlaylistSummary> {
  const { data } = await client.get<PlaylistSummary>(`/playlists/${playlistId}`)
  return data
}

export async function getUserPlaylists(): Promise<PlaylistSummary[]> {
  const { data } = await client.get<{ playlists: PlaylistSummary[] }>('/playlists')
  return data.playlists
}

export async function createPlaylist(
  title: string,
  description: string,
  privacy: 'public' | 'unlisted' | 'private' = 'private',
): Promise<PlaylistSummary> {
  const { data } = await client.post<PlaylistSummary>('/playlists', {
    title,
    description,
    privacy,
  })
  return data
}

export async function addVideoToPlaylist(playlistId: string, videoId: string): Promise<void> {
  await client.post(`/playlists/${playlistId}/videos`, { video_id: videoId })
}

export async function removePlaylistItem(playlistId: string, playlistItemId: string): Promise<void> {
  await client.delete(`/playlists/${playlistId}/items/${playlistItemId}`)
}

export async function getQuotaStatus(): Promise<QuotaStatus> {
  const { data } = await client.get<QuotaStatus>('/quota')
  return data
}

export async function getAccessedPlaylists(): Promise<AccessedPlaylist[]> {
  const { data } = await client.get<{ playlists: AccessedPlaylist[] }>('/playlists/accessed')
  return data.playlists
}

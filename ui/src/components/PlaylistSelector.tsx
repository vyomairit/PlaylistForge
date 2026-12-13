import { useEffect, useState } from 'react'
import axios from 'axios'
import { getUserPlaylists, getPlaylistItems, getPlaylist, getAccessedPlaylists, type PlaylistSummary } from '../api/youtube'
import useStore from '../store/useStore'

function errorMessage(error: unknown, fallback: string): string {
  if (axios.isAxiosError(error)) {
    const detail = error.response?.data?.detail
    if (typeof detail === 'string') return detail
  }
  return fallback
}

function extractPlaylistId(input: string): string {
  try {
    const url = new URL(input)
    const id = url.searchParams.get('list')
    if (id) return id
  } catch {
    // not a URL — treat as raw ID
  }
  return input.trim()
}

export default function PlaylistSelector() {
  const { myPlaylists, setMyPlaylists, sourcePlaylist, setSourcePlaylist, setSourceVideos, loadingVideos, setLoadingVideos, accessedPlaylists, setAccessedPlaylists } = useStore()
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [urlInput, setUrlInput] = useState('')
  const [urlError, setUrlError] = useState<string | null>(null)

  useEffect(() => {
    if (myPlaylists.length > 0) return
    setLoading(true)
    getUserPlaylists()
      .then(setMyPlaylists)
      .catch((error: unknown) => setError(errorMessage(error, 'Failed to load playlists')))
      .finally(() => setLoading(false))
  }, [myPlaylists.length, setMyPlaylists])

  useEffect(() => {
    getAccessedPlaylists().then(setAccessedPlaylists).catch(() => {})
  }, [setAccessedPlaylists])

  async function loadPlaylist(playlist: PlaylistSummary) {
    if (sourcePlaylist?.id === playlist.id) return
    setSourcePlaylist(playlist)
    setLoadingVideos(true)
    try {
      const videos = await getPlaylistItems(playlist.id)
      setSourceVideos(videos)
      getAccessedPlaylists().then(setAccessedPlaylists).catch(() => {})
    } catch (error: unknown) {
      setError(errorMessage(error, 'Failed to load videos'))
    } finally {
      setLoadingVideos(false)
    }
  }

  async function handleUrlLoad() {
    const id = extractPlaylistId(urlInput)
    if (!id) return
    setUrlError(null)
    setLoadingVideos(true)
    try {
      const [playlist, videos] = await Promise.all([
        getPlaylist(id),
        getPlaylistItems(id),
      ])
      setSourcePlaylist(playlist)
      setSourceVideos(videos)
      setUrlInput('')
      getAccessedPlaylists().then(setAccessedPlaylists).catch(() => {})
    } catch {
      setUrlError('Could not load playlist — check the URL or ID.')
    } finally {
      setLoadingVideos(false)
    }
  }

  return (
    <div className="w-64 shrink-0 space-y-4">
      <div>
        <p className="eyebrow mb-2 px-1">
          Open by URL / ID
        </p>
        <div className="flex gap-1">
          <input
            type="text"
            value={urlInput}
            onChange={(e) => setUrlInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleUrlLoad()}
            placeholder="Paste playlist URL or ID"
            className="input flex-1 min-w-0 !w-auto px-3 py-1.5 text-xs"
          />
          <button
            onClick={handleUrlLoad}
            disabled={!urlInput.trim() || loadingVideos}
            className="btn btn-primary !h-8 !px-3 !text-xs"
          >
            Load
          </button>
        </div>
        {urlError && <p className="text-xs text-danger mt-1">{urlError}</p>}
      </div>

      <div>
        <p className="eyebrow mb-2 px-1">
          Your Playlists
        </p>

        {loading && <p className="text-sm text-ink-3 px-1">Loading…</p>}
        {error && <p className="text-sm text-danger px-1">{error}</p>}

        <ul className="space-y-1">
          {myPlaylists.map((p) => (
            <li key={p.id}>
              <button
                onClick={() => loadPlaylist(p)}
                className={`
                  w-full flex items-center gap-2 px-2 py-2 rounded-[10px] text-left transition-colors
                  ${sourcePlaylist?.id === p.id
                    ? 'bg-accent/25 text-ink ring-1 ring-accent'
                    : 'text-ink-2 hover:bg-ink/5 hover:text-ink'
                  }
                `}
              >
                {p.thumbnail_url && (
                  <img src={p.thumbnail_url} alt="" className="h-8 w-12 object-cover rounded-md shrink-0" />
                )}
                <span className="text-sm line-clamp-2 leading-tight flex-1">{p.title}</span>
                <span className="text-xs text-ink-3 font-mono shrink-0">{p.item_count}</span>
              </button>
            </li>
          ))}
        </ul>

        {loadingVideos && (
          <p className="text-xs text-ink-3 mt-3 px-1 animate-pulse">Loading videos…</p>
        )}
      </div>

      {accessedPlaylists.length > 0 && (
        <div>
          <p className="eyebrow mb-2 px-1">
            Recently Accessed
          </p>
          <ul className="space-y-1">
            {accessedPlaylists.map((p) => (
              <li key={p.id}>
                <button
                  onClick={() => loadPlaylist(p)}
                  className={`
                    w-full flex items-center gap-2 px-2 py-2 rounded-[10px] text-left transition-colors
                    ${sourcePlaylist?.id === p.id
                      ? 'bg-accent/25 text-ink ring-1 ring-accent'
                      : 'text-ink-2 hover:bg-ink/5 hover:text-ink'
                    }
                  `}
                >
                  {p.thumbnail_url && (
                    <img src={p.thumbnail_url} alt="" className="h-8 w-12 object-cover rounded-md shrink-0" />
                  )}
                  <div className="flex-1 min-w-0">
                    <span className="text-sm line-clamp-1 leading-tight block">{p.title}</span>
                    <span className="text-xs text-ink-3 font-mono">
                      {new Date(p.last_accessed_at).toLocaleDateString()}
                    </span>
                  </div>
                  <span className="text-xs text-ink-3 font-mono shrink-0">{p.item_count}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}

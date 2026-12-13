import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import Navbar from '../components/Navbar'
import PlaylistSelector from '../components/PlaylistSelector'
import VideoCard from '../components/VideoCard'
import ConfirmDialog from '../components/ConfirmDialog'
import AddVideosBar from '../components/AddVideosBar'
import VideoSearch from '../components/VideoSearch'
import { matchesQuery } from '../lib/youtube'
import useStore from '../store/useStore'
import useJobs from '../store/useJobs'
import { enqueueDelete } from '../jobs/runner'
import { getPlaylistItems, type VideoItem } from '../api/youtube'

const QUOTA_PER_DELETE = 50
const PREVIEW_COUNT = 4

export default function Dashboard() {
  const {
    sourcePlaylist,
    sourceVideos,
    selectedVideoIds,
    loadingVideos,
    clearSelection,
    setSelectedVideoIds,
    setSourceVideos,
    myPlaylists,
    setMyPlaylists,
  } = useStore()
  const pendingItemIds = useJobs((s) => s.pendingItemIds)
  const navigate = useNavigate()

  // Entries awaiting confirmation: the selection, or a single card's trash button.
  const [pendingDelete, setPendingDelete] = useState<VideoItem[] | null>(null)
  const toDelete = pendingDelete ?? []

  // The query belongs to one playlist, so switching playlists starts with an empty search.
  const [search, setSearch] = useState({ playlistId: '', query: '' })
  const query = search.playlistId === sourcePlaylist?.id ? search.query : ''
  const setQuery = (q: string) => setSearch({ playlistId: sourcePlaylist?.id ?? '', query: q })

  const shownVideos = useMemo(
    () => sourceVideos.filter((v) => matchesQuery(query, v.title, v.channel_title)),
    [sourceVideos, query],
  )
  const shownIds = new Set(shownVideos.map((v) => v.video_id))
  const hiddenSelected = [...selectedVideoIds].filter((id) => !shownIds.has(id)).length
  const selectableShown = shownVideos.filter((v) => !pendingItemIds.has(v.playlist_item_id))
  const allShownSelected = selectableShown.every((v) => selectedVideoIds.has(v.video_id))

  // Only playlists the user owns can be edited; YouTube rejects changes elsewhere.
  const canEdit = !!sourcePlaylist && myPlaylists.some((p) => p.id === sourcePlaylist.id)

  function confirmDeleteSelection() {
    // A video can sit in a playlist more than once; selecting it removes every copy.
    // Entries already queued for removal are left out.
    setPendingDelete(
      sourceVideos.filter((v) => selectedVideoIds.has(v.video_id) && !pendingItemIds.has(v.playlist_item_id)),
    )
  }

  function handleDelete() {
    if (!sourcePlaylist || toDelete.length === 0) return
    enqueueDelete({ id: sourcePlaylist.id, title: sourcePlaylist.title }, toDelete)
    // Bulk delete consumed the selection; a single-card delete leaves it alone.
    if (toDelete.length > 1 || selectedVideoIds.has(toDelete[0].video_id)) clearSelection()
    setPendingDelete(null)
  }

  async function reloadAfterAdd(added: number) {
    if (!sourcePlaylist) return
    const playlistId = sourcePlaylist.id
    try {
      const items = await getPlaylistItems(playlistId)
      // Skip if the user switched playlists while we were loading.
      if (useStore.getState().sourcePlaylist?.id === playlistId) setSourceVideos(items)
    } finally {
      const state = useStore.getState()
      setMyPlaylists(state.myPlaylists.map((p) => (p.id === playlistId ? { ...p, item_count: p.item_count + added } : p)))
    }
  }

  return (
    <div className="h-screen bg-bg flex flex-col">
      <Navbar />

      <div className="flex flex-1 overflow-hidden">
        <aside className="w-74 shrink-0 border-r border-line bg-surface overflow-y-auto p-4">
          <PlaylistSelector />
        </aside>

        <main className="flex-1 flex flex-col overflow-hidden">
          {!sourcePlaylist ? (
            <div className="relative flex flex-col items-center justify-center h-full text-center gap-3 overflow-hidden">
              <div className="dot-grid absolute inset-0 pointer-events-none" />
              <p className="eyebrow relative">Library</p>
              <p className="relative text-3xl font-semibold tracking-tight text-ink">Pick a playlist to <span className="serif text-gradient">begin</span></p>
              <p className="relative text-ink-3 text-sm">Select a playlist on the left to browse its videos.</p>
            </div>
          ) : (
            <>
              <div className="flex items-start justify-between gap-6 px-6 py-4 border-b border-line bg-bg/80 backdrop-blur shrink-0">
                <div className="min-w-0 flex-1">
                  <h1 className="text-xl font-semibold tracking-tight text-ink">{sourcePlaylist.title}</h1>
                  <p className="font-mono text-xs text-ink-3 mt-0.5">
                    {sourceVideos.length} videos
                    {!canEdit && ' · read-only (not your playlist)'}
                  </p>
                  <div className="mt-3">
                    <VideoSearch
                      query={query}
                      onChange={setQuery}
                      shown={shownVideos.length}
                      total={sourceVideos.length}
                      hiddenSelected={hiddenSelected}
                      allShownSelected={allShownSelected}
                      onSelectShown={() =>
                        setSelectedVideoIds([...selectedVideoIds, ...selectableShown.map((v) => v.video_id)])
                      }
                    />
                  </div>
                  {canEdit && (
                    <AddVideosBar
                      key={sourcePlaylist.id}
                      playlistId={sourcePlaylist.id}
                      existingVideoIds={new Set(sourceVideos.map((v) => v.video_id))}
                      onAdded={reloadAfterAdd}
                    />
                  )}
                </div>

                {selectedVideoIds.size > 0 && (
                  <div className="flex items-center gap-3 shrink-0">
                    <button
                      onClick={clearSelection}
                      className="btn btn-ghost"
                    >
                      Clear selection
                    </button>
                    {canEdit && (
                      <button
                        onClick={confirmDeleteSelection}
                        className="btn btn-danger-ghost"
                      >
                        Delete {selectedVideoIds.size}
                      </button>
                    )}
                    <button
                      onClick={() => navigate('/editor')}
                      className="btn btn-primary"
                    >
                      Edit {selectedVideoIds.size} selected →
                    </button>

                  </div>
                )}
              </div>

              {/* Bottom padding keeps the last row scrollable clear of the jobs dock. */}
              <div className="flex-1 overflow-y-auto p-6 pb-40">
                {loadingVideos ? (
                  <p className="text-xs text-ink-3 mt-3 px-1 animate-pulse">Loading videos…</p>
                ) : sourceVideos.length === 0 ? (
                  <p className="text-sm text-ink-3">This playlist is empty.</p>
                ) : shownVideos.length === 0 ? (
                  <div className="mt-16 text-center">
                    <p className="text-sm text-ink-2">No videos match “{query}”.</p>
                    <button onClick={() => setQuery('')} className="mt-2 text-sm font-medium text-accent-deep hover:underline">
                      Clear search
                    </button>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
                    {shownVideos.map((v) => (
                      <VideoCard
                        key={v.playlist_item_id || v.video_id}
                        video={v}
                        onDelete={canEdit ? (video) => setPendingDelete([video]) : undefined}
                      />
                    ))}
                  </div>
                )}
              </div>
            </>
          )}
        </main>
      </div>

      <ConfirmDialog
        open={pendingDelete !== null && pendingDelete.length > 0}
        title={`Remove ${toDelete.length} video${toDelete.length !== 1 ? 's' : ''}?`}
        confirmLabel={`Remove ${toDelete.length}`}
        onConfirm={handleDelete}
        onCancel={() => setPendingDelete(null)}
      >
        <p>
          They will be removed from <span className="font-semibold text-ink">{sourcePlaylist?.title}</span> on
          YouTube. This can't be undone.
        </p>
        <ul className="mt-3 space-y-1.5">
          {toDelete.slice(0, PREVIEW_COUNT).map((v) => (
            <li key={v.playlist_item_id || v.video_id} className="flex items-center gap-2">
              <img src={v.thumbnail_url} alt="" className="h-7 w-12 object-cover rounded shrink-0" />
              <span className="truncate text-ink">{v.title}</span>
            </li>
          ))}
        </ul>
        {toDelete.length > PREVIEW_COUNT && (
          <p className="mt-1.5 text-ink-3">and {toDelete.length - PREVIEW_COUNT} more…</p>
        )}
        <p className="mt-3 font-mono text-[11px] text-ink-3">
          Uses {(toDelete.length * QUOTA_PER_DELETE).toLocaleString()} quota units ({QUOTA_PER_DELETE} per video).
          Runs in the background; you can keep working.
        </p>
      </ConfirmDialog>
    </div>
  )
}

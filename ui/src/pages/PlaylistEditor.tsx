import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import Navbar from '../components/Navbar'
import ConfirmDialog from '../components/ConfirmDialog'
import useStore from '../store/useStore'
import { createPlaylist, addVideoToPlaylist, getUserPlaylists, getPlaylistItems, removePlaylistItem } from '../api/youtube'

type Privacy = 'public' | 'unlisted' | 'private'
type Phase = 'adding' | 'removing'

interface Result {
  added: number
  skipped: number
  removed: number
  removeError: string | null
  sourceTitle: string
}

export default function PlaylistEditor() {
  const navigate = useNavigate()
  const { sourcePlaylist, sourceVideos, selectedVideoIds, myPlaylists, setMyPlaylists, setSourceVideos, clearSelection } = useStore()

  const selected = sourceVideos.filter((v) => selectedVideoIds.has(v.video_id))
  // Moving needs delete rights on the playlist the videos came from.
  const canMove = !!sourcePlaylist && myPlaylists.some((p) => p.id === sourcePlaylist.id)
  // Adding a playlist's videos to itself does nothing (and with "move" would delete them).
  const targetOptions = myPlaylists.filter((p) => p.id !== sourcePlaylist?.id)

  const [mode, setMode] = useState<'new' | 'existing'>('new')
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [privacy, setPrivacy] = useState<Privacy>('private')
  const [targetPlaylistId, setTargetPlaylistId] = useState('')

  const [removeFromSource, setRemoveFromSource] = useState(false)
  const moving = canMove && removeFromSource
  const [confirmMove, setConfirmMove] = useState(false)

  const [saving, setSaving] = useState(false)
  const [phase, setPhase] = useState<Phase>('adding')
  const [progress, setProgress] = useState({ done: 0, total: 0 })
  const [result, setResult] = useState<Result | null>(null)
  const [error, setError] = useState<string | null>(null)

  const targetName =
    mode === 'new' ? `“${title.trim() || 'new playlist'}”` : `“${myPlaylists.find((p) => p.id === targetPlaylistId)?.title ?? 'playlist'}”`

  function handleSubmit() {
    if (mode === 'new' && !title.trim()) {
      setError('Playlist title required.')
      return
    }
    if (moving) setConfirmMove(true)
    else handleSave()
  }

  async function handleSave() {
    if (selected.length === 0) return
    setConfirmMove(false)
    setSaving(true)
    setError(null)
    setPhase('adding')
    setProgress({ done: 0, total: selected.length })

    // Videos confirmed to be in the target, whether just added or already there.
    const inTarget = new Set<string>()
    let added = 0
    let skipped = 0

    try {
      let playlistId = targetPlaylistId

      if (mode === 'new') {
        if (!title.trim()) {
          setError('Playlist title required.')
          setSaving(false)
          return
        }
        const created = await createPlaylist(title.trim(), description.trim(), privacy)
        playlistId = created.id
        const refreshed = await getUserPlaylists()
        setMyPlaylists(refreshed)
      }

      const existingIds = new Set<string>()
      if (mode === 'existing') {
        const existing = await getPlaylistItems(playlistId)
        existing.forEach((v) => existingIds.add(v.video_id))
      }

      for (let i = 0; i < selected.length; i++) {
        const videoId = selected[i].video_id
        if (existingIds.has(videoId)) {
          if (!inTarget.has(videoId)) skipped++
        } else {
          await addVideoToPlaylist(playlistId, videoId)
          existingIds.add(videoId)
          added++
        }
        inTarget.add(videoId)
        setProgress({ done: i + 1, total: selected.length })
      }
    } catch {
      // Never remove anything from the source unless every add succeeded.
      setError(
        `Something went wrong while adding (${added} added before the error). Check quota and try again.` +
          (moving ? ' Nothing was removed from the current playlist.' : ''),
      )
      setSaving(false)
      return
    }

    let removed = 0
    let removeError: string | null = null
    if (moving && sourcePlaylist) {
      const sourceId = sourcePlaylist.id
      const toRemove = selected.filter((v) => inTarget.has(v.video_id))
      const removedItemIds = new Set<string>()
      setPhase('removing')
      setProgress({ done: 0, total: toRemove.length })
      try {
        for (const v of toRemove) {
          await removePlaylistItem(sourceId, v.playlist_item_id)
          removedItemIds.add(v.playlist_item_id)
          removed++
          setProgress({ done: removed, total: toRemove.length })
        }
      } catch {
        removeError = `Removed ${removed} of ${toRemove.length} from the current playlist before an error. The rest are still in both playlists.`
      }
      if (removed > 0) {
        const state = useStore.getState()
        setSourceVideos(state.sourceVideos.filter((v) => !removedItemIds.has(v.playlist_item_id)))
        setMyPlaylists(
          state.myPlaylists.map((p) => (p.id === sourceId ? { ...p, item_count: Math.max(0, p.item_count - removed) } : p)),
        )
      }
      clearSelection()
    }

    setResult({ added, skipped, removed, removeError, sourceTitle: sourcePlaylist?.title ?? '' })
    setSaving(false)
  }

  if (result) {
    const { added: addedCount, skipped: skippedCount } = result
    return (
      <div className="min-h-screen bg-bg flex flex-col">
        <Navbar />
        <div className="flex flex-1 items-center justify-center flex-col gap-4">
          <div className="card p-8 text-center max-w-sm w-full">
            <div className="mx-auto mb-4 h-12 w-12 rounded-full grid place-items-center bg-accent/25 ring-1 ring-accent text-accent-deep text-xl shadow-[0_0_24px_-6px_rgb(141_185_240/0.9)]">✓</div>
            <p className="text-2xl font-semibold tracking-tight text-ink mb-1">Done!</p>
            <p className="text-sm text-ink-3 mb-6">
              {addedCount} video{addedCount !== 1 ? 's' : ''} added.
              {skippedCount > 0 &&
                ` ${skippedCount} already in the playlist, skipped.`}
              {result.removed > 0 && ` ${result.removed} removed from “${result.sourceTitle}”.`}
            </p>
            {result.removeError && <p className="text-sm text-danger -mt-4 mb-6">{result.removeError}</p>}
            <button
              onClick={() => navigate('/')}
              className="btn btn-primary w-full"
            >
              Back to Dashboard
            </button>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-bg flex flex-col">
      <Navbar />

      <div className="flex flex-1 overflow-hidden">
        <aside className="w-72 shrink-0 border-r border-line bg-surface overflow-y-auto p-4">
          <p className="eyebrow mb-3">
            Selected ({selected.length})
          </p>
          {selected.length === 0 ? (
            <p className="text-sm text-ink-3">No videos selected.</p>
          ) : (
            <ul className="space-y-2">
              {selected.map((v) => (
                <li key={v.video_id} className="flex gap-2 items-start">
                  <img src={v.thumbnail_url} alt="" className="h-10 w-16 object-cover rounded-md shrink-0" />
                  <p className="text-xs text-ink-2 leading-tight line-clamp-3">{v.title}</p>
                </li>
              ))}
            </ul>
          )}
        </aside>

        <main className="flex-1 overflow-y-auto p-8">
          <div className="max-w-lg mx-auto">
            <button
              onClick={() => navigate('/')}
              className="text-sm text-ink-3 hover:text-accent-deep transition-colors mb-6 flex items-center gap-1"
            >
              ← Back
            </button>

            <h1 className="text-4xl font-semibold tracking-[-0.04em] text-ink mb-8">{moving ? 'Move to Playlist' : 'Add to Playlist'}</h1>

            <div className="flex gap-2 mb-6">
              {(['new', 'existing'] as const).map((m) => (
                <button
                  key={m}
                  onClick={() => setMode(m)}
                  className={`h-9 px-4 text-sm font-medium rounded-full border transition-all ${
                    mode === m
                      ? 'bg-accent/25 text-ink border-accent shadow-[0_0_0_4px_rgb(141_185_240/0.25)]'
                      : 'bg-card/70 text-ink-2 border-line hover:border-ink/35 hover:text-ink'
                  }`}
                >
                  {m === 'new' ? 'New playlist' : 'Existing playlist'}
                </button>
              ))}
            </div>

            {mode === 'new' ? (
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-ink-2 mb-1">Title</label>
                  <input
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="My Playlist"
                    className="input px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-ink-2 mb-1">Description</label>
                  <textarea
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    rows={3}
                    className="input px-3 py-2 text-sm resize-none"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-ink-2 mb-1">Privacy</label>
                  <select
                    value={privacy}
                    onChange={(e) => setPrivacy(e.target.value as Privacy)}
                    className="input px-3 py-2 text-sm"
                  >
                    <option value="private">Private</option>
                    <option value="unlisted">Unlisted</option>
                    <option value="public">Public</option>
                  </select>
                </div>
              </div>
            ) : (
              <div>
                <label className="block text-sm font-medium text-ink-2 mb-1">Playlist</label>
                <select
                  value={targetPlaylistId}
                  onChange={(e) => setTargetPlaylistId(e.target.value)}
                  className="input px-3 py-2 text-sm"
                >
                  <option value="">— choose —</option>
                  {targetOptions.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.title} ({p.item_count})
                    </option>
                  ))}
                </select>
              </div>
            )}

            {canMove && (
              <label className="mt-6 flex items-start gap-3 rounded-xl border border-line bg-card/70 p-3.5 cursor-pointer transition-colors hover:border-accent has-[:checked]:border-danger/40 has-[:checked]:bg-danger/5">
                <input
                  type="checkbox"
                  checked={removeFromSource}
                  onChange={(e) => setRemoveFromSource(e.target.checked)}
                  disabled={saving}
                  className="mt-0.5 h-4 w-4 shrink-0 accent-[var(--color-danger)]"
                />
                <span className="text-sm">
                  <span className="font-medium text-ink">
                    Remove from “{sourcePlaylist?.title}” after adding
                  </span>
                  <span className="block text-xs text-ink-3 mt-0.5">
                    Moves the videos instead of copying. Only videos that end up in the target are removed.
                    Uses 50 more quota units per video.
                  </span>
                </span>
              </label>
            )}

            {error && <p className="text-sm text-danger mt-4">{error}</p>}

            {saving && (
              <div className="mt-4">
                <p className="text-sm text-ink-3 mb-1">
                  {phase === 'adding' ? 'Adding' : `Removing from “${sourcePlaylist?.title}”`} {progress.done} / {progress.total}…
                </p>
                <div className="w-full h-1.5 bg-line rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all ${phase === 'adding' ? 'bg-accent shadow-[0_0_10px_rgb(141_185_240/0.8)]' : 'bg-danger'}`}
                    style={{ width: `${(progress.done / Math.max(progress.total, 1)) * 100}%` }}
                  />
                </div>
              </div>
            )}

            <button
              onClick={handleSubmit}
              disabled={saving || selected.length === 0 || (mode === 'existing' && !targetPlaylistId)}
              className="btn btn-primary btn-lg mt-8 w-full"
            >
              {saving ? 'Saving…' : `${moving ? 'Move' : 'Add'} ${selected.length} video${selected.length !== 1 ? 's' : ''}`}
            </button>
          </div>
        </main>
      </div>

      <ConfirmDialog
        open={confirmMove}
        title={`Move ${selected.length} video${selected.length !== 1 ? 's' : ''}?`}
        confirmLabel="Move"
        onConfirm={handleSave}
        onCancel={() => setConfirmMove(false)}
      >
        <p>
          They will be added to <span className="font-semibold text-ink">{targetName}</span>, then removed from{' '}
          <span className="font-semibold text-ink">“{sourcePlaylist?.title}”</span> on YouTube. The removal can't be undone.
        </p>
        <p className="mt-3 font-mono text-[11px] text-ink-3">
          Up to {(selected.length * 100).toLocaleString()} quota units (50 to add + 50 to remove, per video)
        </p>
      </ConfirmDialog>
    </div>
  )
}
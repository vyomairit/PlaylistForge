import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import Navbar from '../components/Navbar'
import ConfirmDialog from '../components/ConfirmDialog'
import useStore from '../store/useStore'
import { enqueueTransfer } from '../jobs/runner'

type Privacy = 'public' | 'unlisted' | 'private'

export default function PlaylistEditor() {
  const navigate = useNavigate()
  const { sourcePlaylist, sourceVideos, selectedVideoIds, myPlaylists, clearSelection } = useStore()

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
  const [error, setError] = useState<string | null>(null)

  const targetTitle =
    mode === 'new' ? title.trim() || 'new playlist' : myPlaylists.find((p) => p.id === targetPlaylistId)?.title ?? 'playlist'

  function handleSubmit() {
    if (mode === 'new' && !title.trim()) {
      setError('Playlist title required.')
      return
    }
    if (moving) setConfirmMove(true)
    else startJob()
  }

  /** Hand the work to the background queue and go back to browsing. */
  function startJob() {
    if (selected.length === 0) return
    enqueueTransfer({
      move: moving,
      source: sourcePlaylist ? { id: sourcePlaylist.id, title: sourcePlaylist.title } : null,
      target:
        mode === 'new'
          ? { kind: 'new', title: title.trim(), description: description.trim(), privacy }
          : { kind: 'existing', id: targetPlaylistId, title: targetTitle },
      videos: selected,
    })
    clearSelection()
    navigate('/')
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

            <button
              onClick={handleSubmit}
              disabled={selected.length === 0 || (mode === 'existing' && !targetPlaylistId)}
              className="btn btn-primary btn-lg mt-8 w-full"
            >
              {`${moving ? 'Move' : 'Add'} ${selected.length} video${selected.length !== 1 ? 's' : ''}`}
            </button>
            <p className="mt-2 text-center text-xs text-ink-3">
              Runs in the background. Progress shows in the corner; failures go to notifications.
            </p>
          </div>
        </main>
      </div>

      <ConfirmDialog
        open={confirmMove}
        title={`Move ${selected.length} video${selected.length !== 1 ? 's' : ''}?`}
        confirmLabel="Move"
        onConfirm={startJob}
        onCancel={() => setConfirmMove(false)}
      >
        <p>
          They will be added to <span className="font-semibold text-ink">“{targetTitle}”</span>, then removed from{' '}
          <span className="font-semibold text-ink">“{sourcePlaylist?.title}”</span> on YouTube. The removal can't be undone.
        </p>
        <p className="mt-3 font-mono text-[11px] text-ink-3">
          Up to {(selected.length * 100).toLocaleString()} quota units (50 to add + 50 to remove, per video)
        </p>
      </ConfirmDialog>
    </div>
  )
}
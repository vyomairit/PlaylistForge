import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import Navbar from '../components/Navbar'
import useStore from '../store/useStore'
import { createPlaylist, addVideoToPlaylist, getUserPlaylists, getPlaylistItems } from '../api/youtube'

type Privacy = 'public' | 'unlisted' | 'private'

export default function PlaylistEditor() {
  const navigate = useNavigate()
  const { sourceVideos, selectedVideoIds, myPlaylists, setMyPlaylists } = useStore()

  const selected = sourceVideos.filter((v) => selectedVideoIds.has(v.video_id))

  const [mode, setMode] = useState<'new' | 'existing'>('new')
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [privacy, setPrivacy] = useState<Privacy>('private')
  const [targetPlaylistId, setTargetPlaylistId] = useState('')

  const [saving, setSaving] = useState(false)
  const [progress, setProgress] = useState(0)
  const [done, setDone] = useState(false)
  const [addedCount, setAddedCount] = useState(0)
  const [skippedCount, setSkippedCount] = useState(0)
  const [error, setError] = useState<string | null>(null)

  async function handleSave() {
    if (selected.length === 0) return
    setSaving(true)
    setError(null)
    setProgress(0)
    setAddedCount(0)
    setSkippedCount(0)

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

      let added = 0
      let skipped = 0
      for (let i = 0; i < selected.length; i++) {
        const videoId = selected[i].video_id
        if (existingIds.has(videoId)) {
          skipped++
        } else {
          await addVideoToPlaylist(playlistId, videoId)
          existingIds.add(videoId)
          added++
        }
        setProgress(i + 1)
      }
      setAddedCount(added)
      setSkippedCount(skipped)

      setDone(true)
    } catch {
      setError('Something went wrong. Check quota and try again.')
    } finally {
      setSaving(false)
    }
  }

  if (done) {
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
            </p>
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

            <h1 className="text-4xl font-semibold tracking-[-0.04em] text-ink mb-8">Add to Playlist</h1>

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
                  {myPlaylists.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.title} ({p.item_count})
                    </option>
                  ))}
                </select>
              </div>
            )}

            {error && <p className="text-sm text-danger mt-4">{error}</p>}

            {saving && (
              <div className="mt-4">
                <p className="text-sm text-ink-3 mb-1">
                  Processing {progress} / {selected.length}…
                </p>
                <div className="w-full h-1.5 bg-line rounded-full overflow-hidden">
                  <div
                    className="h-full bg-accent rounded-full shadow-[0_0_10px_rgb(141_185_240/0.8)] transition-all"
                    style={{ width: `${(progress / selected.length) * 100}%` }}
                  />
                </div>
              </div>
            )}

            <button
              onClick={handleSave}
              disabled={saving || selected.length === 0 || (mode === 'existing' && !targetPlaylistId)}
              className="btn btn-primary btn-lg mt-8 w-full"
            >
              {saving ? 'Saving…' : `Add ${selected.length} video${selected.length !== 1 ? 's' : ''}`}
            </button>
          </div>
        </main>
      </div>
    </div>
  )
}
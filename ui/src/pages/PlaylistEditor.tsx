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

      // One-time cache of the video IDs already in the target playlist,
      // fetched once before the loop. A new playlist starts empty.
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
      <div className="min-h-screen bg-gray-50 flex flex-col">
        <Navbar />
        <div className="flex flex-1 items-center justify-center flex-col gap-4">
          <div className="bg-white border border-gray-200 rounded-xl p-8 text-center max-w-sm w-full">
            <p className="text-2xl mb-2">✓</p>
            <p className="text-lg font-semibold text-gray-900 mb-1">Done!</p>
            <p className="text-sm text-gray-500 mb-6">
              {addedCount} video{addedCount !== 1 ? 's' : ''} added.
              {skippedCount > 0 &&
                ` ${skippedCount} already in the playlist, skipped.`}
            </p>
            <button
              onClick={() => navigate('/')}
              className="w-full px-4 py-2 bg-blue-600 text-white text-sm font-medium rounded-lg hover:bg-blue-700 transition-colors"
            >
              Back to Dashboard
            </button>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      <Navbar />

      <div className="flex flex-1 overflow-hidden">
        <aside className="w-72 shrink-0 border-r border-gray-200 bg-white overflow-y-auto p-4">
          <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-3">
            Selected ({selected.length})
          </p>
          {selected.length === 0 ? (
            <p className="text-sm text-gray-400">No videos selected.</p>
          ) : (
            <ul className="space-y-2">
              {selected.map((v) => (
                <li key={v.video_id} className="flex gap-2 items-start">
                  <img src={v.thumbnail_url} alt="" className="h-10 w-16 object-cover rounded shrink-0" />
                  <p className="text-xs text-gray-700 leading-tight line-clamp-3">{v.title}</p>
                </li>
              ))}
            </ul>
          )}
        </aside>

        <main className="flex-1 overflow-y-auto p-8">
          <div className="max-w-lg mx-auto">
            <button
              onClick={() => navigate('/')}
              className="text-sm text-gray-500 hover:text-gray-800 mb-6 flex items-center gap-1"
            >
              ← Back
            </button>

            <h1 className="text-xl font-semibold text-gray-900 mb-6">Add to Playlist</h1>

            <div className="flex gap-2 mb-6">
              {(['new', 'existing'] as const).map((m) => (
                <button
                  key={m}
                  onClick={() => setMode(m)}
                  className={`px-4 py-2 text-sm font-medium rounded-lg border transition-colors ${
                    mode === m
                      ? 'bg-blue-600 text-white border-blue-600'
                      : 'bg-white text-gray-600 border-gray-300 hover:border-gray-400'
                  }`}
                >
                  {m === 'new' ? 'New playlist' : 'Existing playlist'}
                </button>
              ))}
            </div>

            {mode === 'new' ? (
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Title</label>
                  <input
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="My Playlist"
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Description</label>
                  <textarea
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    rows={3}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Privacy</label>
                  <select
                    value={privacy}
                    onChange={(e) => setPrivacy(e.target.value as Privacy)}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="private">Private</option>
                    <option value="unlisted">Unlisted</option>
                    <option value="public">Public</option>
                  </select>
                </div>
              </div>
            ) : (
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Playlist</label>
                <select
                  value={targetPlaylistId}
                  onChange={(e) => setTargetPlaylistId(e.target.value)}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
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

            {error && <p className="text-sm text-red-500 mt-4">{error}</p>}

            {saving && (
              <div className="mt-4">
                <p className="text-sm text-gray-500 mb-1">
                  Processing {progress} / {selected.length}…
                </p>
                <div className="w-full h-1.5 bg-gray-200 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-blue-500 rounded-full transition-all"
                    style={{ width: `${(progress / selected.length) * 100}%` }}
                  />
                </div>
              </div>
            )}

            <button
              onClick={handleSave}
              disabled={saving || selected.length === 0 || (mode === 'existing' && !targetPlaylistId)}
              className="mt-6 w-full px-4 py-2.5 bg-blue-600 text-white text-sm font-medium rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              {saving ? 'Saving…' : `Add ${selected.length} video${selected.length !== 1 ? 's' : ''}`}
            </button>
          </div>
        </main>
      </div>
    </div>
  )
}

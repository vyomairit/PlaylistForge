import { useState } from 'react'
import axios from 'axios'
import { addVideoToPlaylist } from '../api/youtube'
import useJobs from '../store/useJobs'
import { describeError } from '../jobs/runner'
import { parseVideoInputs } from '../lib/youtube'

interface Props {
  playlistId: string
  existingVideoIds: Set<string>
  /** Called once after at least one video was added, so the parent can reload the list. */
  onAdded: (count: number) => Promise<void> | void
}

type Status = { tone: 'ok' | 'error'; text: string } | null

function addErrorMessage(error: unknown): string {
  if (axios.isAxiosError(error)) {
    const status = error.response?.status
    if (status === 404) return 'video not found'
    if (status === 403) return 'YouTube refused the change'
    const detail = error.response?.data?.detail
    if (typeof detail === 'string') return detail
  }
  return 'request failed'
}

export default function AddVideosBar({ playlistId, existingVideoIds, onAdded }: Props) {
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null)
  const [status, setStatus] = useState<Status>(null)

  async function handleAdd() {
    const { ids, invalid } = parseVideoInputs(text)
    if (ids.length === 0) {
      setStatus({ tone: 'error', text: invalid.length ? 'That doesn’t look like a YouTube video link or ID.' : 'Paste a video link or ID.' })
      return
    }

    const fresh = ids.filter((id) => !existingVideoIds.has(id))
    const alreadyThere = ids.length - fresh.length
    setBusy(true)
    setStatus(null)
    setProgress({ done: 0, total: fresh.length })

    let added = 0
    let failure: string | null = null
    for (const id of fresh) {
      try {
        await addVideoToPlaylist(playlistId, id)
        added++
        setProgress({ done: added, total: fresh.length })
      } catch (error: unknown) {
        failure = `Stopped at ${id}: ${addErrorMessage(error)}.`
        // Keep a record in notifications so it isn't lost when this message changes.
        useJobs.getState().notify({
          tone: added ? 'warning' : 'error',
          title: `Added ${added} of ${fresh.length} pasted video${fresh.length === 1 ? '' : 's'}`,
          body: `Stopped at ${id}; ${fresh.length - added - 1} not attempted. Paste them again to retry.`,
          failed: [{ videoId: id, title: id, thumbnailUrl: `https://i.ytimg.com/vi/${id}/mqdefault.jpg`, action: 'add', reason: describeError(error).reason }],
        })
        break
      }
    }

    if (added > 0) await onAdded(added)

    const parts: string[] = []
    if (added) parts.push(`Added ${added}`)
    if (alreadyThere) parts.push(`${alreadyThere} already in playlist`)
    if (invalid.length) parts.push(`${invalid.length} not a video link`)
    if (failure) parts.push(failure)
    setStatus({ tone: failure || added === 0 ? 'error' : 'ok', text: parts.join(' · ') })
    if (!failure) setText('')
    setProgress(null)
    setBusy(false)
  }

  return (
    <div className="mt-3">
      <div className="flex items-center gap-2 max-w-xl">
        <input
          type="text"
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && !busy && handleAdd()}
          disabled={busy}
          placeholder="Add videos: paste YouTube links or IDs (space or comma separated)"
          className="input flex-1 min-w-0 !w-auto h-9 px-3 text-sm"
          aria-label="Video links or IDs to add"
        />
        <button onClick={handleAdd} disabled={busy || !text.trim()} className="btn btn-primary !h-9 shrink-0">
          {progress ? `Adding ${progress.done} / ${progress.total}…` : '+ Add'}
        </button>
      </div>
      <p className={`mt-1.5 text-xs ${status?.tone === 'error' ? 'text-danger' : status ? 'text-ok' : 'text-ink-3'}`}>
        {status?.text ?? 'Uses 50 quota units per video. Videos already in the playlist are skipped.'}
      </p>
    </div>
  )
}

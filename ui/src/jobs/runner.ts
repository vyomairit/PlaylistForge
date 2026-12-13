import axios from 'axios'
import {
  addVideoToPlaylist,
  createPlaylist,
  getPlaylistItems,
  getUserPlaylists,
  removePlaylistItem,
  type VideoItem,
} from '../api/youtube'
import useJobs, { type FailedVideo, type JobKind } from '../store/useJobs'
import useStore from '../store/useStore'

/**
 * Background jobs for long playlist edits. They run one at a time (so they don't race
 * each other for quota or edit the same playlist concurrently), outside any page, so the
 * user can keep browsing while they run. They live in this tab: closing it stops them.
 */

const MAX_CONSECUTIVE_FAILURES = 3
const GENERIC_DETAILS = new Set(['YouTube request failed', 'Internal Server Error'])

type Privacy = 'public' | 'unlisted' | 'private'
interface PlaylistRef {
  id: string
  title: string
}
export type TransferTarget =
  | { kind: 'new'; title: string; description: string; privacy: Privacy }
  | ({ kind: 'existing' } & PlaylistRef)

const queue: Array<() => Promise<void>> = []
let pumping = false

async function pump() {
  if (pumping) return
  pumping = true
  while (queue.length) {
    const run = queue.shift()!
    try {
      await run()
    } catch (error) {
      console.error('Job crashed', error)
    }
  }
  pumping = false
}

function startJob(kind: JobKind, label: string, total: number, run: (jobId: string) => Promise<void>) {
  const { addJob, removeJob } = useJobs.getState()
  const job = addJob({ kind, label, total })
  queue.push(async () => {
    try {
      await run(job.id)
    } finally {
      removeJob(job.id)
    }
  })
  void pump()
}

/** Whether a failure is about this one video, or means every later call will fail too. */
export function describeError(error: unknown): { reason: string; fatal: boolean } {
  if (!axios.isAxiosError(error)) return { reason: 'Unexpected error', fatal: true }
  if (!error.response) return { reason: 'Network error: the API could not be reached', fatal: true }
  const status = error.response.status
  const detail = typeof error.response.data?.detail === 'string' ? error.response.data.detail : null
  // The backend's catch-all messages say nothing about this video; prefer our own wording.
  const specific = detail && !GENERIC_DETAILS.has(detail) ? detail : null
  if (status === 401) return { reason: 'Session expired: sign in again', fatal: true }
  if (status >= 500) return { reason: specific ?? 'Server error (the daily quota may be used up)', fatal: true }
  if (status === 404) return { reason: specific ?? 'Not found: the video may be deleted or private', fatal: false }
  if (status === 403) return { reason: specific ?? 'YouTube refused: not allowed, or quota exceeded', fatal: false }
  return { reason: specific ?? `Request failed (HTTP ${status})`, fatal: false }
}

/** Tracks failures in a loop and decides when to give up on the rest. */
function failureTracker() {
  const failed: FailedVideo[] = []
  let streak = 0
  let abortReason: string | null = null
  return {
    failed,
    get aborted() {
      return abortReason
    },
    ok() {
      streak = 0
    },
    fail(video: VideoItem, action: FailedVideo['action'], error: unknown) {
      const { reason, fatal } = describeError(error)
      failed.push({ videoId: video.video_id, title: video.title, thumbnailUrl: video.thumbnail_url, action, reason })
      streak++
      if (fatal) abortReason = reason
      else if (streak >= MAX_CONSECUTIVE_FAILURES) abortReason = `Stopped after ${streak} failures in a row (last: ${reason})`
    },
  }
}

const plural = (n: number, word = 'video') => `${n} ${word}${n === 1 ? '' : 's'}`

function adjustCount(playlistId: string, delta: number) {
  if (!delta) return
  const s = useStore.getState()
  s.setMyPlaylists(
    s.myPlaylists.map((p) => (p.id === playlistId ? { ...p, item_count: Math.max(0, p.item_count + delta) } : p)),
  )
}

/** Drop removed entries from the open playlist (if it's still open) and from the selection. */
function applyRemoved(playlistId: string, itemId: string) {
  const s = useStore.getState()
  adjustCount(playlistId, -1)
  if (s.sourcePlaylist?.id !== playlistId) return
  const remaining = s.sourceVideos.filter((v) => v.playlist_item_id !== itemId)
  s.setSourceVideos(remaining)
  const present = new Set(remaining.map((v) => v.video_id))
  const selection = [...s.selectedVideoIds].filter((id) => present.has(id))
  if (selection.length !== s.selectedVideoIds.size) s.setSelectedVideoIds(selection)
}

/** Remove playlist entries one by one; shared by delete jobs and the second half of a move. */
async function removeItems(
  jobId: string,
  playlistId: string,
  items: VideoItem[],
  offset: number,
  tracker: ReturnType<typeof failureTracker>,
) {
  const { updateJob, setPending } = useJobs.getState()
  let removed = 0
  for (let i = 0; i < items.length && !tracker.aborted; i++) {
    const v = items[i]
    try {
      await removePlaylistItem(playlistId, v.playlist_item_id)
      removed++
      tracker.ok()
      applyRemoved(playlistId, v.playlist_item_id)
    } catch (error) {
      tracker.fail(v, 'remove', error)
    }
    setPending([v.playlist_item_id], false)
    updateJob(jobId, { done: offset + i + 1 })
  }
  setPending(items.map((v) => v.playlist_item_id), false)
  return removed
}

export function enqueueDelete(playlist: PlaylistRef, items: VideoItem[]) {
  if (items.length === 0) return
  const n = items.length
  useJobs.getState().setPending(items.map((v) => v.playlist_item_id), true)

  startJob('delete', `Removing ${plural(n)} from “${playlist.title}”`, n, async (jobId) => {
    useJobs.getState().updateJob(jobId, { phase: 'removing' })
    const tracker = failureTracker()
    const removed = await removeItems(jobId, playlist.id, items, 0, tracker)
    const failedCount = tracker.failed.length
    const skipped = n - removed - failedCount
    const notify = useJobs.getState().notify

    if (tracker.aborted) {
      notify({
        tone: 'error',
        title: `Stopped removing from “${playlist.title}”`,
        body: `${removed} removed, ${failedCount} failed, ${skipped} not attempted. ${tracker.aborted}.`,
        failed: tracker.failed,
      })
    } else if (failedCount) {
      notify({
        tone: 'warning',
        title: `Removed ${removed} of ${plural(n)} from “${playlist.title}”`,
        body: `${plural(failedCount)} couldn't be removed and ${failedCount === 1 ? 'is' : 'are'} still in the playlist.`,
        failed: tracker.failed,
      })
    } else {
      notify({ tone: 'success', title: `Removed ${plural(removed)} from “${playlist.title}”`, failed: [] })
    }
  })
}

/** Copy videos into a playlist, or move them (copy, then remove from the source). */
export function enqueueTransfer(opts: { move: boolean; source: PlaylistRef | null; target: TransferTarget; videos: VideoItem[] }) {
  const { move, source, target, videos } = opts
  if (videos.length === 0) return
  const n = videos.length
  const verb = move ? 'Moving' : 'Copying'
  const past = move ? 'Moved' : 'Copied'
  const targetTitle = target.title

  startJob(move ? 'move' : 'copy', `${verb} ${plural(n)} to “${targetTitle}”`, move ? n * 2 : n, async (jobId) => {
    const { updateJob, notify, setPending } = useJobs.getState()

    // 1. Resolve the target and what it already holds.
    let targetId: string
    const existing = new Set<string>()
    try {
      if (target.kind === 'new') {
        updateJob(jobId, { phase: 'creating' })
        targetId = (await createPlaylist(target.title, target.description, target.privacy)).id
        getUserPlaylists()
          .then((p) => useStore.getState().setMyPlaylists(p))
          .catch(() => {})
      } else {
        targetId = target.id
        ;(await getPlaylistItems(targetId)).forEach((v) => existing.add(v.video_id))
      }
    } catch (error) {
      notify({
        tone: 'error',
        title: `${verb} to “${targetTitle}” failed`,
        body: `${target.kind === 'new' ? "Couldn't create the playlist" : "Couldn't read the target playlist"}: ${describeError(error).reason}. Nothing was changed.`,
        failed: [],
      })
      return
    }

    // 2. Add each video, skipping ones already there.
    updateJob(jobId, { phase: 'adding' })
    const tracker = failureTracker()
    const inTarget = new Set<string>()
    let added = 0
    let skipped = 0
    for (let i = 0; i < n && !tracker.aborted; i++) {
      const v = videos[i]
      if (existing.has(v.video_id)) {
        if (!inTarget.has(v.video_id)) skipped++
        inTarget.add(v.video_id)
      } else {
        try {
          await addVideoToPlaylist(targetId, v.video_id)
          existing.add(v.video_id)
          inTarget.add(v.video_id)
          added++
          tracker.ok()
        } catch (error) {
          tracker.fail(v, 'add', error)
        }
      }
      updateJob(jobId, { done: i + 1 })
    }
    adjustCount(targetId, added)
    const addFailures = tracker.failed.length
    const addAborted = tracker.aborted

    // 3. Move only: remove from the source what is now safely in the target.
    let removed = 0
    let toRemove: VideoItem[] = []
    if (move && source && !addAborted) {
      toRemove = videos.filter((v) => inTarget.has(v.video_id))
      setPending(toRemove.map((v) => v.playlist_item_id), true)
      updateJob(jobId, { phase: 'removing', total: n + toRemove.length, done: n })
      removed = await removeItems(jobId, source.id, toRemove, n, tracker)
    }

    // 4. Report.
    const removeFailures = tracker.failed.length - addFailures
    const landed = added + skipped
    const parts = [`${added} added`, skipped ? `${skipped} already there` : '', move && source ? `${removed} removed from “${source.title}”` : '']
      .filter(Boolean)
      .join(', ')

    if (tracker.aborted) {
      const notAttempted = addAborted ? n - landed - addFailures : toRemove.length - removed - removeFailures
      notify({
        tone: 'error',
        title: `${verb} to “${targetTitle}” stopped`,
        body:
          `${parts}. ${notAttempted} not attempted. ${tracker.aborted}.` +
          (move && addAborted ? ` Nothing was removed from “${source?.title}”.` : ''),
        failed: tracker.failed,
      })
    } else if (tracker.failed.length) {
      const notes = [
        addFailures ? `${plural(addFailures)} couldn't be added${move ? ` and stayed in “${source?.title}”` : ''}.` : '',
        removeFailures ? `${plural(removeFailures)} couldn't be removed and ${removeFailures === 1 ? 'is' : 'are'} now in both playlists.` : '',
      ]
      notify({
        tone: 'warning',
        title: `${past} ${landed} of ${plural(n)} to “${targetTitle}”`,
        body: `${parts}. ${notes.filter(Boolean).join(' ')}`,
        failed: tracker.failed,
      })
    } else {
      notify({ tone: 'success', title: `${past} ${plural(n)} to “${targetTitle}”`, body: `${parts}.`, failed: [] })
    }
  })
}

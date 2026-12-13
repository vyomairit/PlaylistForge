import { useEffect } from 'react'
import useJobs, { type Job } from '../store/useJobs'
import NotificationItem from './NotificationItem'

const TOAST_MS = 7000

const phaseLabel: Record<Job['phase'], string> = {
  queued: 'Waiting for the current job',
  creating: 'Creating playlist…',
  adding: 'Adding videos…',
  removing: 'Removing videos…',
}

/** Bottom-right stack: progress for running/queued jobs, then toasts for finished ones. */
export default function JobsDock() {
  const jobs = useJobs((s) => s.jobs)
  const toasts = useJobs((s) => s.toasts)
  const notifications = useJobs((s) => s.notifications)
  const active = jobs.length > 0

  // Jobs run in this tab; warn before the user closes it mid-job.
  useEffect(() => {
    if (!active) return
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (!useJobs.getState().leaving) e.preventDefault()
    }
    window.addEventListener('beforeunload', onBeforeUnload)
    return () => window.removeEventListener('beforeunload', onBeforeUnload)
  }, [active])

  const toastItems = toasts.map((id) => notifications.find((n) => n.id === id)).filter((n) => n !== undefined)
  if (!active && toastItems.length === 0) return null

  return (
    <div className="fixed bottom-4 right-4 z-40 flex w-[360px] flex-col gap-2" aria-live="polite">
      {jobs.map((job) => (
        <JobCard key={job.id} job={job} />
      ))}
      {toastItems.slice(-3).map((n) => (
        <Toast key={n.id} id={n.id}>
          <NotificationItem notification={n} onDismiss={() => useJobs.getState().dismissToast(n.id)} />
        </Toast>
      ))}
    </div>
  )
}

function JobCard({ job }: { job: Job }) {
  const pct = job.total ? Math.round((job.done / job.total) * 100) : 0
  const removing = job.phase === 'removing'
  return (
    <div className="card !rounded-2xl p-3.5 animate-[tip-in_0.2s_var(--ease-out-soft)]">
      <div className="flex items-center gap-2">
        <span
          className={`h-2 w-2 rounded-full ${job.phase === 'queued' ? 'bg-ink-3' : 'live-dot animate-pulse'}`}
        />
        <p className="flex-1 truncate text-sm font-semibold text-ink" title={job.label}>
          {job.label}
        </p>
        <span className="font-mono text-[11px] text-ink-3">{pct}%</span>
      </div>
      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-line">
        <div
          className={`h-full rounded-full transition-all duration-300 ${removing ? 'bg-danger' : 'bg-accent shadow-[0_0_8px_rgb(141_185_240/0.8)]'}`}
          style={{ width: `${pct}%` }}
        />
      </div>
      <p className="mt-1.5 flex justify-between text-[11px] text-ink-3">
        <span>{phaseLabel[job.phase]}</span>
        <span className="font-mono">
          {job.done} / {job.total}
        </span>
      </p>
    </div>
  )
}

function Toast({ id, children }: { id: string; children: React.ReactNode }) {
  useEffect(() => {
    const t = window.setTimeout(() => useJobs.getState().dismissToast(id), TOAST_MS)
    return () => window.clearTimeout(t)
  }, [id])

  return (
    <div className="card !rounded-2xl p-3.5 animate-[tip-in_0.2s_var(--ease-out-soft)]">
      {children}
      <button
        onClick={() => {
          useJobs.getState().dismissToast(id)
          useJobs.getState().setCenterOpen(true)
        }}
        className="mt-2 ml-10 text-xs font-medium text-ink-3 hover:text-ink"
      >
        Open notifications →
      </button>
    </div>
  )
}

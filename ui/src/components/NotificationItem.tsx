import { useState } from 'react'
import type { AppNotification, Tone } from '../store/useJobs'

const toneStyles: Record<Tone, { dot: string; icon: string; ring: string }> = {
  success: { dot: 'bg-ok', icon: '✓', ring: 'ring-ok/30 bg-ok/10 text-ok' },
  warning: { dot: 'bg-warn', icon: '!', ring: 'ring-warn/40 bg-warn/15 text-[#a8701a]' },
  error: { dot: 'bg-danger', icon: '✕', ring: 'ring-danger/30 bg-danger/10 text-danger' },
}

function timeAgo(ts: number): string {
  const s = Math.round((Date.now() - ts) / 1000)
  if (s < 60) return 'just now'
  const m = Math.round(s / 60)
  if (m < 60) return `${m} min ago`
  const h = Math.round(m / 60)
  if (h < 24) return `${h} h ago`
  return new Date(ts).toLocaleDateString()
}

interface Props {
  notification: AppNotification
  onDismiss?: () => void
  /** Start with the failed-video list open. */
  expanded?: boolean
}

export default function NotificationItem({ notification: n, onDismiss, expanded = false }: Props) {
  const [open, setOpen] = useState(expanded)
  const tone = toneStyles[n.tone]

  return (
    <div className="flex gap-3">
      <div className={`h-7 w-7 shrink-0 rounded-full grid place-items-center ring-1 text-xs font-bold ${tone.ring}`}>
        {tone.icon}
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-start gap-2">
          <p className="flex-1 text-sm font-semibold leading-snug text-ink">{n.title}</p>
          {onDismiss && (
            <button
              onClick={onDismiss}
              aria-label="Dismiss notification"
              className="-mr-1 -mt-0.5 h-6 w-6 shrink-0 rounded-full grid place-items-center text-ink-3 hover:bg-ink/5 hover:text-ink"
            >
              ×
            </button>
          )}
        </div>
        {n.body && <p className="mt-0.5 text-xs leading-relaxed text-ink-2">{n.body}</p>}
        <div className="mt-1 flex items-center gap-3">
          <span className="font-mono text-[10.5px] text-ink-3">{timeAgo(n.createdAt)}</span>
          {n.failed.length > 0 && (
            <button onClick={() => setOpen((v) => !v)} className="text-xs font-medium text-accent-deep hover:underline">
              {open ? 'Hide' : 'Show'} {n.failed.length} failed
            </button>
          )}
        </div>
        {open && n.failed.length > 0 && (
          <ul className="mt-2 max-h-56 space-y-1.5 overflow-y-auto pr-1">
            {n.failed.map((f, i) => (
              <li key={`${f.videoId}-${f.action}-${i}`} className="flex gap-2 rounded-lg bg-surface p-1.5">
                {f.thumbnailUrl ? (
                  <img src={f.thumbnailUrl} alt="" className="h-8 w-14 shrink-0 rounded object-cover" />
                ) : (
                  <div className="h-8 w-14 shrink-0 rounded bg-line" />
                )}
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-medium text-ink" title={f.title}>
                    {f.title}
                  </p>
                  <p className="text-[11px] leading-snug text-ink-3">
                    <span className={`font-mono uppercase ${f.action === 'add' ? 'text-accent-deep' : 'text-danger'}`}>
                      {f.action}
                    </span>{' '}
                    · {f.reason}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}

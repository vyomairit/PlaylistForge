import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import type { VideoItem } from '../api/youtube'
import { formatDuration } from '../lib/youtube'
import useStore from '../store/useStore'
import useJobs from '../store/useJobs'

interface Props {
  video: VideoItem
  /** Shown as a trash button on hover; omit when the user can't edit the playlist. */
  onDelete?: (video: VideoItem) => void
}

const HOVER_DELAY_MS = 350
const TIP_WIDTH = 300
const TIP_GAP = 8

function durationLabel(seconds: number | null | undefined): string | null {
  if (seconds == null) return null
  return seconds === 0 ? 'LIVE' : formatDuration(seconds)
}

export default function VideoCard({ video, onDelete }: Props) {
  const { selectedVideoIds, toggleVideoSelection } = useStore()
  const selected = selectedVideoIds.has(video.video_id)
  // Queued for (or in the middle of) removal by a background job.
  const pending = useJobs((s) => s.pendingItemIds.has(video.playlist_item_id))
  const duration = durationLabel(video.duration_seconds)

  const [anchor, setAnchor] = useState<DOMRect | null>(null)
  const timer = useRef<number | undefined>(undefined)

  // The tooltip is fixed-positioned, so it would drift if the grid scrolls under it.
  useEffect(() => {
    if (!anchor) return
    const hide = () => setAnchor(null)
    window.addEventListener('scroll', hide, true)
    window.addEventListener('resize', hide)
    return () => {
      window.removeEventListener('scroll', hide, true)
      window.removeEventListener('resize', hide)
    }
  }, [anchor])

  useEffect(() => () => window.clearTimeout(timer.current), [])

  return (
    <div
      onClick={() => !pending && toggleVideoSelection(video.video_id)}
      aria-disabled={pending}
      onMouseEnter={(e) => {
        const el = e.currentTarget
        timer.current = window.setTimeout(() => setAnchor(el.getBoundingClientRect()), HOVER_DELAY_MS)
      }}
      onMouseLeave={() => {
        window.clearTimeout(timer.current)
        setAnchor(null)
      }}
      className={`
        relative group rounded-[14px] border bg-card overflow-hidden transition-all duration-300 select-none
        ${pending ? 'opacity-50 grayscale cursor-progress' : 'cursor-pointer hover:-translate-y-0.5'}
        ${selected
          ? 'border-accent ring-4 ring-accent/30 shadow-[0_18px_40px_-14px_rgb(61_111_184/0.55)]'
          : 'border-line hover:border-peach hover:shadow-[0_18px_50px_-22px_rgb(240_159_128/0.9)]'
        }
      `}
    >
      <div className="relative overflow-hidden">
        <img
          src={video.thumbnail_url}
          alt={video.title}
          className="w-full aspect-video object-cover transition-transform duration-700 ease-out-soft group-hover:scale-105"
        />
        <div
          className={`
            absolute top-2 right-2 h-5 w-5 rounded-md border flex-none backdrop-blur-sm flex items-center justify-center
            ${selected ? 'bg-accent border-accent' : 'bg-white/75 border-ink/25'}
          `}
        >
          {selected && (
            <svg className="h-3 w-3 text-ink" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
            </svg>
          )}
        </div>

        {pending && (
          <span className="absolute inset-x-0 bottom-0 bg-danger/90 py-1 text-center text-[11px] font-semibold text-white">
            Removing…
          </span>
        )}

        {onDelete && !pending && (
          <button
            type="button"
            aria-label={`Remove "${video.title}" from playlist`}
            title="Remove from playlist"
            onClick={(e) => {
              e.stopPropagation()
              setAnchor(null)
              onDelete(video)
            }}
            className="absolute top-2 left-2 h-7 w-7 rounded-full grid place-items-center bg-white/85 text-danger border border-danger/30 backdrop-blur-sm opacity-0 scale-90 transition-all group-hover:opacity-100 group-hover:scale-100 focus-visible:opacity-100 hover:bg-danger hover:text-white"
          >
            <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6M9 7V4a1 1 0 011-1h4a1 1 0 011 1v3M4 7h16" />
            </svg>
          </button>
        )}

        {duration && (
          <span
            className={`absolute bottom-2 right-2 px-1.5 py-0.5 rounded-md font-mono text-[11px] font-medium backdrop-blur-sm ${
              duration === 'LIVE' ? 'bg-danger text-white' : 'bg-ink/80 text-white'
            }`}
          >
            {duration}
          </span>
        )}
      </div>

      <div className="p-3">
        <p className="text-sm font-medium text-ink line-clamp-2 leading-snug">
          {video.title}
        </p>
        <p className="text-xs text-ink-3 mt-1 truncate">{video.channel_title}</p>
      </div>

      {anchor && createPortal(<VideoTooltip video={video} duration={duration} anchor={anchor} />, document.body)}
    </div>
  )
}

function VideoTooltip({ video, duration, anchor }: { video: VideoItem; duration: string | null; anchor: DOMRect }) {
  const left = Math.min(
    Math.max(anchor.left + anchor.width / 2 - TIP_WIDTH / 2, TIP_GAP),
    window.innerWidth - TIP_WIDTH - TIP_GAP,
  )
  // Prefer below the card; flip above when the card sits in the lower part of the screen.
  const below = anchor.bottom + 160 < window.innerHeight
  const position = below
    ? { top: anchor.bottom + TIP_GAP }
    : { bottom: window.innerHeight - anchor.top + TIP_GAP }

  return (
    <div
      role="tooltip"
      style={{ left, width: TIP_WIDTH, ...position }}
      className="fixed z-50 pointer-events-none rounded-xl border border-line bg-card/95 backdrop-blur-md p-3 shadow-[0_20px_50px_-15px_rgb(29_27_58/0.35)] animate-[tip-in_0.18s_var(--ease-out-soft)]"
    >
      <p className="text-sm font-semibold leading-snug text-ink break-words">{video.title}</p>
      <div className="mt-2 flex items-center gap-2 text-xs text-ink-2">
        <span className="truncate">{video.channel_title || 'Unknown channel'}</span>
        {duration && (
          <>
            <span className="text-ink-3">·</span>
            <span className={`font-mono shrink-0 ${duration === 'LIVE' ? 'text-danger' : 'text-accent-deep'}`}>{duration}</span>
          </>
        )}
      </div>
    </div>
  )
}

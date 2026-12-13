import type { VideoItem } from '../api/youtube'
import useStore from '../store/useStore'

interface Props {
  video: VideoItem
}

export default function VideoCard({ video }: Props) {
  const { selectedVideoIds, toggleVideoSelection } = useStore()
  const selected = selectedVideoIds.has(video.video_id)

  return (
    <div
      onClick={() => toggleVideoSelection(video.video_id)}
      className={`
        group cursor-pointer rounded-[14px] border bg-card overflow-hidden transition-all duration-300 select-none hover:-translate-y-0.5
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
      </div>

      <div className="p-3">
        <p className="text-sm font-medium text-ink line-clamp-2 leading-snug">
          {video.title}
        </p>
        <p className="text-xs text-ink-3 mt-1 truncate">{video.channel_title}</p>
      </div>
    </div>
  )
}

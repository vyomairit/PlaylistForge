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
        cursor-pointer rounded-lg border overflow-hidden transition-all select-none
        ${selected
          ? 'border-blue-500 ring-2 ring-blue-500 ring-offset-1'
          : 'border-gray-200 hover:border-gray-300'
        }
      `}
    >
      <div className="relative">
        <img
          src={video.thumbnail_url}
          alt={video.title}
          className="w-full aspect-video object-cover"
        />
        <div
          className={`
            absolute top-2 right-2 h-5 w-5 rounded border-2 flex items-center justify-center
            ${selected ? 'bg-blue-500 border-blue-500' : 'bg-white/80 border-gray-400'}
          `}
        >
          {selected && (
            <svg className="h-3 w-3 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
            </svg>
          )}
        </div>
      </div>

      <div className="p-3">
        <p className="text-sm font-medium text-gray-900 line-clamp-2 leading-snug">
          {video.title}
        </p>
        <p className="text-xs text-gray-500 mt-1 truncate">{video.channel_title}</p>
      </div>
    </div>
  )
}

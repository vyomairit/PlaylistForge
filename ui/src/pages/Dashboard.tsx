import { useNavigate } from 'react-router-dom'
import Navbar from '../components/Navbar'
import PlaylistSelector from '../components/PlaylistSelector'
import VideoCard from '../components/VideoCard'
import useStore from '../store/useStore'

export default function Dashboard() {
  const { sourcePlaylist, sourceVideos, selectedVideoIds, loadingVideos, clearSelection } = useStore()
  const navigate = useNavigate()

  return (
    <div className="h-screen bg-gray-50 flex flex-col">
      <Navbar />

      <div className="flex flex-1 overflow-hidden">
        <aside className="w-74 shrink-0 border-r border-gray-200 bg-white overflow-y-auto p-4">
          <PlaylistSelector />
        </aside>

        <main className="flex-1 flex flex-col overflow-hidden">
          {!sourcePlaylist ? (
            <div className="flex flex-col items-center justify-center h-full text-center gap-3">
              <p className="text-gray-400 text-sm">Select a playlist on the left to browse its videos.</p>
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200 bg-gray-50 shrink-0">
                <div>
                  <h1 className="text-lg font-semibold text-gray-900">{sourcePlaylist.title}</h1>
                  <p className="text-sm text-gray-500">{sourceVideos.length} videos</p>
                </div>

                {selectedVideoIds.size > 0 && (
                  <div className="flex items-center gap-3">
                    <button
                      onClick={clearSelection}
                      className="px-4 py-2 bg-gray-600 text-white text-sm font-medium rounded-lg hover:bg-gray-700 transition-colors"
                    >
                      Clear selection
                    </button>
                    <button
                      onClick={() => navigate('/editor')}
                      className="px-4 py-2 bg-blue-600 text-white text-sm font-medium rounded-lg hover:bg-blue-700 transition-colors"
                    >
                      Edit {selectedVideoIds.size} selected →
                    </button>

                  </div>
                )}
              </div>

              <div className="flex-1 overflow-y-auto p-6">
                {loadingVideos ? (
                  <p className="text-xs text-gray-500 mt-3 px-1 animate-pulse">Loading videos…</p>
                ) : sourceVideos.length === 0 ? (
                  <p className="text-sm text-gray-400">This playlist is empty.</p>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
                    {sourceVideos.map((v) => (
                      <VideoCard key={v.video_id} video={v} />
                    ))}
                  </div>
                )}
              </div>
            </>
          )}
        </main>
      </div>
    </div>
  )
}

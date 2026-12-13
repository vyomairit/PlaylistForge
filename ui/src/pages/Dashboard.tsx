import { useNavigate } from 'react-router-dom'
import Navbar from '../components/Navbar'
import PlaylistSelector from '../components/PlaylistSelector'
import VideoCard from '../components/VideoCard'
import useStore from '../store/useStore'

export default function Dashboard() {
  const { sourcePlaylist, sourceVideos, selectedVideoIds, loadingVideos, clearSelection } = useStore()
  const navigate = useNavigate()

  return (
    <div className="h-screen bg-bg flex flex-col">
      <Navbar />

      <div className="flex flex-1 overflow-hidden">
        <aside className="w-74 shrink-0 border-r border-line bg-surface overflow-y-auto p-4">
          <PlaylistSelector />
        </aside>

        <main className="flex-1 flex flex-col overflow-hidden">
          {!sourcePlaylist ? (
            <div className="relative flex flex-col items-center justify-center h-full text-center gap-3 overflow-hidden">
              <div className="dot-grid absolute inset-0 pointer-events-none" />
              <p className="eyebrow relative">Library</p>
              <p className="relative text-3xl font-semibold tracking-tight text-ink">Pick a playlist to <span className="serif text-gradient">begin</span></p>
              <p className="relative text-ink-3 text-sm">Select a playlist on the left to browse its videos.</p>
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between px-6 py-4 border-b border-line bg-bg/80 backdrop-blur shrink-0">
                <div>
                  <h1 className="text-xl font-semibold tracking-tight text-ink">{sourcePlaylist.title}</h1>
                  <p className="font-mono text-xs text-ink-3 mt-0.5">{sourceVideos.length} videos</p>
                </div>

                {selectedVideoIds.size > 0 && (
                  <div className="flex items-center gap-3">
                    <button
                      onClick={clearSelection}
                      className="btn btn-ghost"
                    >
                      Clear selection
                    </button>
                    <button
                      onClick={() => navigate('/editor')}
                      className="btn btn-primary"
                    >
                      Edit {selectedVideoIds.size} selected →
                    </button>

                  </div>
                )}
              </div>

              <div className="flex-1 overflow-y-auto p-6">
                {loadingVideos ? (
                  <p className="text-xs text-ink-3 mt-3 px-1 animate-pulse">Loading videos…</p>
                ) : sourceVideos.length === 0 ? (
                  <p className="text-sm text-ink-3">This playlist is empty.</p>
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

import { create } from 'zustand'
import type { VideoItem, PlaylistSummary, AccessedPlaylist } from '../api/youtube'

interface User {
  email: string
  name: string
  picture?: string
  [key: string]: unknown
}

interface StoreState {
  user: User | null
  accounts: User[]
  loadingVideos: boolean
  setUser: (user: User | null) => void
  setAccounts: (accounts: User[]) => void
  setLoadingVideos: (loading: boolean) => void


  sourcePlaylist: PlaylistSummary | null
  sourceVideos: VideoItem[]
  selectedVideoIds: Set<string>
  setSourcePlaylist: (p: PlaylistSummary) => void
  setSourceVideos: (v: VideoItem[]) => void
  toggleVideoSelection: (id: string) => void
  setSelectedVideoIds: (ids: Iterable<string>) => void
  clearSelection: () => void

  myPlaylists: PlaylistSummary[]
  setMyPlaylists: (p: PlaylistSummary[]) => void

  accessedPlaylists: AccessedPlaylist[]
  setAccessedPlaylists: (p: AccessedPlaylist[]) => void
}

const useStore = create<StoreState>((set) => ({
  user: null,
  accounts: [],
  loadingVideos: false,
  setUser: (user) => set({ user }),
  setLoadingVideos: (loading: boolean) => set({ loadingVideos: loading }),
  setAccounts: (accounts) => set({ accounts }),

  sourcePlaylist: null,
  sourceVideos: [],
  selectedVideoIds: new Set(),
  setSourcePlaylist: (p) => set({ sourcePlaylist: p, selectedVideoIds: new Set() }),
  setSourceVideos: (v) =>
    set({
      sourceVideos: [...v].sort((a, b) =>
        a.title.localeCompare(b.title, undefined, { sensitivity: 'base', numeric: true }),
      ),
    }),
  toggleVideoSelection: (id) =>
    set((state) => {
      const s = new Set(state.selectedVideoIds)
      s.has(id) ? s.delete(id) : s.add(id)
      return { selectedVideoIds: s }
    }),
  setSelectedVideoIds: (ids) => set({ selectedVideoIds: new Set(ids) }),
  clearSelection: () => set({ selectedVideoIds: new Set() }),

  myPlaylists: [],
  setMyPlaylists: (p) => set({ myPlaylists: p }),

  accessedPlaylists: [],
  setAccessedPlaylists: (p) => set({ accessedPlaylists: p }),
}))

export default useStore

import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'

export type JobKind = 'delete' | 'copy' | 'move'
export type JobPhase = 'queued' | 'creating' | 'adding' | 'removing'

export interface Job {
  id: string
  kind: JobKind
  label: string
  phase: JobPhase
  done: number
  total: number
}

export interface FailedVideo {
  videoId: string
  title: string
  thumbnailUrl?: string
  action: 'add' | 'remove'
  reason: string
}

export type Tone = 'success' | 'warning' | 'error'

export interface AppNotification {
  id: string
  createdAt: number
  read: boolean
  tone: Tone
  title: string
  body?: string
  failed: FailedVideo[]
}

const MAX_NOTIFICATIONS = 50
const ACTIVE_JOBS_KEY = 'playlistforge-active-jobs'
const NOTIFICATIONS_KEY = 'playlistforge-notifications'

interface JobsState {
  jobs: Job[]
  /** Saved in localStorage so failures survive a reload. */
  notifications: AppNotification[]
  /** Notification ids to flash as toasts in this session. */
  toasts: string[]
  /** playlist_item_ids waiting for or undergoing removal; cards dim these. */
  pendingItemIds: Set<string>
  centerOpen: boolean
  /** Set while signing out, so leaving the page doesn't trigger the "jobs running" prompt. */
  leaving: boolean

  addJob: (job: Omit<Job, 'id' | 'phase' | 'done'>) => Job
  updateJob: (id: string, patch: Partial<Omit<Job, 'id'>>) => void
  removeJob: (id: string) => void
  setPending: (ids: string[], pending: boolean) => void

  notify: (n: Omit<AppNotification, 'id' | 'createdAt' | 'read'>) => void
  dismissToast: (id: string) => void
  dismissNotification: (id: string) => void
  clearNotifications: () => void
  markAllRead: () => void
  setCenterOpen: (open: boolean) => void
  /** Forget everything this browser stored for the user (notifications, job snapshot). */
  forgetForLogout: () => void
}

const newId = () => crypto.randomUUID()

const useJobs = create<JobsState>()(
  persist(
    (set) => ({
      jobs: [],
      notifications: [],
      toasts: [],
      pendingItemIds: new Set(),
      centerOpen: false,
      leaving: false,

      addJob: (job) => {
        const full: Job = { ...job, id: newId(), phase: 'queued', done: 0 }
        set((s) => ({ jobs: [...s.jobs, full] }))
        return full
      },
      updateJob: (id, patch) => set((s) => ({ jobs: s.jobs.map((j) => (j.id === id ? { ...j, ...patch } : j)) })),
      removeJob: (id) => set((s) => ({ jobs: s.jobs.filter((j) => j.id !== id) })),
      setPending: (ids, pending) =>
        set((s) => {
          const next = new Set(s.pendingItemIds)
          ids.forEach((id) => (pending ? next.add(id) : next.delete(id)))
          return { pendingItemIds: next }
        }),

      notify: (n) => {
        const full: AppNotification = { ...n, id: newId(), createdAt: Date.now(), read: false }
        set((s) => ({
          notifications: [full, ...s.notifications].slice(0, MAX_NOTIFICATIONS),
          toasts: [...s.toasts, full.id],
        }))
      },
      dismissToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t !== id) })),
      dismissNotification: (id) =>
        set((s) => ({
          notifications: s.notifications.filter((n) => n.id !== id),
          toasts: s.toasts.filter((t) => t !== id),
        })),
      clearNotifications: () => set({ notifications: [], toasts: [] }),
      markAllRead: () => set((s) => ({ notifications: s.notifications.map((n) => (n.read ? n : { ...n, read: true })) })),
      setCenterOpen: (open) => set({ centerOpen: open }),
      forgetForLogout: () => {
        set({ notifications: [], toasts: [], leaving: true })
        localStorage.removeItem(NOTIFICATIONS_KEY)
        localStorage.removeItem(ACTIVE_JOBS_KEY)
      },
    }),
    {
      name: NOTIFICATIONS_KEY,
      storage: createJSONStorage(() => localStorage),
      partialize: (s) => ({ notifications: s.notifications }),
    },
  ),
)

/**
 * Jobs run in this tab only. Keep a snapshot of unfinished ones so that, if the tab
 * closes mid-job, the next visit can say what was left undone.
 */
function recoverInterruptedJobs() {
  let leftover: Job[] = []
  try {
    leftover = JSON.parse(localStorage.getItem(ACTIVE_JOBS_KEY) ?? '[]')
  } catch {
    // corrupt snapshot: ignore
  }
  for (const job of leftover) {
    useJobs.getState().notify({
      tone: 'error',
      title: `Interrupted: ${job.label}`,
      body:
        job.phase === 'queued'
          ? 'The page closed before this job started. Nothing was changed.'
          : `The page closed after ${job.done} of ${job.total} steps. The rest weren't processed; check the playlists before retrying.`,
      failed: [],
    })
  }
  useJobs.subscribe((s, prev) => {
    if (s.jobs === prev.jobs || s.leaving) return
    if (s.jobs.length) localStorage.setItem(ACTIVE_JOBS_KEY, JSON.stringify(s.jobs))
    else localStorage.removeItem(ACTIVE_JOBS_KEY)
  })
  localStorage.removeItem(ACTIVE_JOBS_KEY)
}

if (useJobs.persist.hasHydrated()) recoverInterruptedJobs()
else useJobs.persist.onFinishHydration(recoverInterruptedJobs)

export default useJobs

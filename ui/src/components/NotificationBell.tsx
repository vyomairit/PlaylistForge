import { useEffect, useRef } from 'react'
import useJobs from '../store/useJobs'
import NotificationItem from './NotificationItem'

export default function NotificationBell() {
  const notifications = useJobs((s) => s.notifications)
  const open = useJobs((s) => s.centerOpen)
  const { setCenterOpen, markAllRead, clearNotifications, dismissNotification } = useJobs.getState()
  const ref = useRef<HTMLDivElement>(null)
  const unread = notifications.filter((n) => !n.read).length

  // Closing the panel, however it happens, counts as having read what was in it.
  function close() {
    useJobs.getState().markAllRead()
    useJobs.getState().setCenterOpen(false)
  }

  useEffect(() => {
    if (!open) return
    function close() {
      useJobs.getState().markAllRead()
      useJobs.getState().setCenterOpen(false)
    }
    function onDown(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) close()
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') close()
    }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  function toggle() {
    if (open) close()
    else setCenterOpen(true)
  }

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={toggle}
        aria-label={`Notifications${unread ? `, ${unread} unread` : ''}`}
        aria-expanded={open}
        className="relative h-8 w-8 rounded-full grid place-items-center text-ink-2 hover:bg-ink/5 hover:text-ink transition-colors"
      >
        <svg className="h-[18px] w-[18px]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
        </svg>
        {unread > 0 && (
          <span className="absolute -top-0.5 -right-0.5 min-w-4 h-4 px-1 rounded-full bg-peach-deep text-white text-[10px] font-bold grid place-items-center">
            {unread > 9 ? '9+' : unread}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 top-full mt-2 w-[380px] max-h-[70vh] flex flex-col card !rounded-2xl z-50 overflow-hidden">
          <div className="flex items-center justify-between px-4 py-3 border-b border-line">
            <p className="text-sm font-semibold text-ink">Notifications</p>
            {notifications.length > 0 && (
              <div className="flex gap-3 text-xs">
                <button onClick={markAllRead} className="text-ink-3 hover:text-ink">
                  Mark all read
                </button>
                <button onClick={clearNotifications} className="text-ink-3 hover:text-danger">
                  Clear all
                </button>
              </div>
            )}
          </div>
          <div className="overflow-y-auto">
            {notifications.length === 0 ? (
              <p className="px-4 py-8 text-center text-sm text-ink-3">No notifications yet.</p>
            ) : (
              <ul className="divide-y divide-line">
                {notifications.map((n) => (
                  <li key={n.id} className={`px-4 py-3 ${n.read ? '' : 'bg-accent/10'}`}>
                    <NotificationItem notification={n} onDismiss={() => dismissNotification(n.id)} />
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

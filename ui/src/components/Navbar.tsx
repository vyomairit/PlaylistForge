import { logout } from '../api/auth'
import useStore from '../store/useStore'
import logo from '../assets/playlistforge.png'
import QuotaIndicator from './QuotaIndicator'
import AccountSwitcher from './AccountSwitcher'

export default function Navbar() {
  const { user } = useStore()

  async function handleLogout() {
    await logout()
    window.location.href = '/login'
  }

  return (
    <nav className="sticky top-0 z-40 h-14 glass-nav flex items-center px-4 gap-4">
      <img src={logo} alt="PlaylistForge" className="h-8 w-8 rounded-lg bg-ink ring-1 ring-ink/10 shadow-[0_6px_18px_-6px_rgb(61_111_184/0.5)]" />
      <span className="font-semibold text-ink text-[15px] tracking-tight">PlaylistForge</span>

      <div className="flex-1" />

      <QuotaIndicator />

      {user && <AccountSwitcher />}

      {user && (
        <div className="flex items-center gap-3">
          {user.picture && (
            <img
              src={user.picture}
              alt={user.name}
              referrerPolicy="no-referrer"
              className="h-8 w-8 rounded-full ring-1 ring-line"
            />
          )}
          <span className="text-sm text-ink-2 hidden sm:block">{user.name}</span>
          <button
            onClick={handleLogout}
            className="btn btn-ghost !h-8 !px-3 !text-[13px] hover:!text-danger hover:!border-danger/50"
          >
            Sign out
          </button>
        </div>
      )}
    </nav>
  )
}

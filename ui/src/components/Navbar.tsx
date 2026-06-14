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
    <nav className="h-14 bg-white border-b border-gray-200 flex items-center px-4 gap-4">
      <img src={logo} alt="PlaylistForge" className="h-8 w-8 rounded" />
      <span className="font-semibold text-gray-900 text-sm tracking-tight">PlaylistForge</span>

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
              className="h-8 w-8 rounded-full"
            />
          )}
          <span className="text-sm text-gray-700 hidden sm:block">{user.name}</span>
          <button
            onClick={handleLogout}
            className="text-sm text-gray-500 hover:text-red-500 transition-colors"
          >
            Sign out
          </button>
        </div>
      )}
    </nav>
  )
}

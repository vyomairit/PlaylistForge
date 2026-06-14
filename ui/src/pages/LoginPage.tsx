import { login } from '../api/auth'
import icon from '../assets/playlistforge.png'

export default function LoginPage() {
  return (
    <div className="min-h-screen bg-white flex flex-col">
      <header className="px-8 py-5 border-b border-gray-100 flex items-center gap-2.5">
        <div className="w-7 h-7 bg-black rounded-md flex items-center justify-center text-sm">
          <img src={icon} alt="PlaylistForge" className="w-6 h-6 object-contain" />
        </div>
        <span className="font-bold text-sm text-black tracking-tight">PlaylistForge</span>
      </header>

      <main className="flex-1 flex flex-col items-center justify-center px-8 gap-0">
        <p className="text-xs font-semibold text-gray-400 uppercase tracking-widest mb-4">
          Welcome
        </p>
        <h1 className="text-4xl font-extrabold text-black tracking-tight text-center mb-3">
          Forge your playlists
        </h1>
        <p className="text-gray-500 text-sm text-center max-w-xs leading-relaxed mb-10">
          Sign in with Google to manage and create YouTube playlists.
        </p>

        <button
          onClick={login}
          className="inline-flex items-center gap-3 bg-black text-white rounded-full px-7 py-3.5 text-sm font-semibold shadow-sm hover:bg-gray-800 transition-colors cursor-pointer"
        >
          <GoogleIcon />
          Sign in with Google
        </button>

        <p className="text-gray-300 text-xs mt-6">
          YouTube access required for playlist management
        </p>
      </main>

      <footer className="px-8 py-4 border-t border-gray-100 text-center">
        <span className="text-gray-300 text-xs">© 2026 PlaylistForge</span>
      </footer>
    </div>
  )
}

function GoogleIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 18 18" xmlns="http://www.w3.org/2000/svg">
      <path fill="#4285F4" d="M17.64 9.2c0-.637-.057-1.251-.164-1.84H9v3.481h4.844c-.209 1.125-.843 2.078-1.796 2.717v2.258h2.908c1.702-1.566 2.684-3.875 2.684-6.615z" />
      <path fill="#34A853" d="M9 18c2.43 0 4.467-.806 5.956-2.184l-2.908-2.258c-.806.54-1.837.86-3.048.86-2.344 0-4.328-1.584-5.036-3.711H.957v2.332A8.997 8.997 0 0 0 9 18z" />
      <path fill="#FBBC05" d="M3.964 10.707A5.41 5.41 0 0 1 3.682 9c0-.593.102-1.17.282-1.707V4.961H.957A8.996 8.996 0 0 0 0 9c0 1.452.348 2.827.957 4.039l3.007-2.332z" />
      <path fill="#EA4335" d="M9 3.58c1.321 0 2.508.454 3.44 1.345l2.582-2.58C13.463.891 11.426 0 9 0A8.997 8.997 0 0 0 .957 4.961L3.964 6.293C4.672 4.166 6.656 3.58 9 3.58z" />
    </svg>
  )
}

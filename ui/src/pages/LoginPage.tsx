import { login } from '../api/auth'
import icon from '../assets/playlistforge.png'

export default function LoginPage() {
  return (
    <div className="relative min-h-screen bg-bg flex flex-col overflow-hidden">
      <div className="dot-grid absolute inset-0 pointer-events-none" />
      <div className="hero-glow absolute -right-52 -top-64 h-[820px] w-[820px] rounded-full pointer-events-none" />

      <header className="relative z-10 px-8 py-5 flex items-center gap-2.5">
        <div className="w-8 h-8 bg-ink rounded-lg ring-1 ring-ink/10 flex items-center justify-center shadow-[0_6px_18px_-6px_rgb(61_111_184/0.5)]">
          <img src={icon} alt="PlaylistForge" className="w-6 h-6 object-contain" />
        </div>
        <span className="font-semibold text-[15px] text-ink tracking-tight">PlaylistForge</span>
      </header>

      <main className="relative z-10 flex-1 flex flex-col items-center justify-center px-8">
        <div className="inline-flex items-center gap-2 h-8 px-3 rounded-full border border-line bg-card/70 backdrop-blur mb-8">
          <span className="live-dot h-1.5 w-1.5 rounded-full" />
          <span className="eyebrow !text-ink-2">YouTube playlist studio</span>
        </div>
        <h1 className="text-[clamp(46px,7.4vw,96px)] font-semibold leading-[0.98] tracking-[-0.045em] text-ink text-center mb-6">
          Forge your <span className="serif text-gradient">playlists</span>
        </h1>
        <p className="text-ink-2 text-[clamp(16px,1.6vw,19px)] text-center max-w-md leading-relaxed mb-10">
          Sign in with Google to manage and create YouTube playlists.
        </p>

        <button onClick={login} className="btn btn-primary btn-lg gap-3">
          <span className="grid place-items-center h-6 w-6 rounded-full bg-white ring-1 ring-ink/10">
            <GoogleIcon />
          </span>
          Sign in with Google
        </button>

        <p className="text-ink-3 text-xs mt-6">
          YouTube access required for playlist management
        </p>
      </main>

      <footer className="relative z-10 px-8 py-4 border-t border-line text-center">
        <span className="font-mono text-ink-3 text-[11px] tracking-wider">© 2026 PlaylistForge</span>
      </footer>
    </div>
  )
}

function GoogleIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 18 18" xmlns="http://www.w3.org/2000/svg">
      <path fill="#4285F4" d="M17.64 9.2c0-.637-.057-1.251-.164-1.84H9v3.481h4.844c-.209 1.125-.843 2.078-1.796 2.717v2.258h2.908c1.702-1.566 2.684-3.875 2.684-6.615z" />
      <path fill="#34A853" d="M9 18c2.43 0 4.467-.806 5.956-2.184l-2.908-2.258c-.806.54-1.837.86-3.048.86-2.344 0-4.328-1.584-5.036-3.711H.957v2.332A8.997 8.997 0 0 0 9 18z" />
      <path fill="#FBBC05" d="M3.964 10.707A5.41 5.41 0 0 1 3.682 9c0-.593.102-1.17.282-1.707V4.961H.957A8.996 8.996 0 0 0 0 9c0 1.452.348 2.827.957 4.039l3.007-2.332z" />
      <path fill="#EA4335" d="M9 3.58c1.321 0 2.508.454 3.44 1.345l2.582-2.58C13.463.891 11.426 0 9 0A8.997 8.997 0 0 0 .957 4.961L3.964 6.293C4.672 4.166 6.656 3.58 9 3.58z" />
    </svg>
  )
}

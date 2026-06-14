import { useState, useRef, useEffect } from 'react'
import useStore from '../store/useStore'

export default function AccountSwitcher() {
  const { user, accounts, setUser } = useStore()
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  if (accounts.length <= 1) return null

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen((v) => !v)}
        className="flex items-center gap-1 text-sm text-gray-600 hover:text-gray-900 transition-colors"
        aria-expanded={open}
      >
        <span className="hidden sm:block truncate max-w-32">{user?.email}</span>
        <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
        </svg>
      </button>

      {open && (
        <div className="absolute right-0 top-full mt-1 w-56 bg-white border border-gray-200 rounded-lg shadow-lg z-50 py-1">
          {accounts.map((account: { email: string; name: string; picture?: string }) => (
            <button
              key={account.email}
              onClick={() => {
                setUser(account)
                setOpen(false)
              }}
              className={`
                w-full flex items-center gap-3 px-3 py-2 text-sm text-left hover:bg-gray-50 transition-colors
                ${account.email === user?.email ? 'text-blue-600' : 'text-gray-700'}
              `}
            >
              {account.picture && (
                <img src={account.picture} alt="" referrerPolicy="no-referrer" className="h-6 w-6 rounded-full shrink-0" />
              )}
              <div className="min-w-0">
                <p className="font-medium truncate">{account.name}</p>
                <p className="text-xs text-gray-400 truncate">{account.email}</p>
              </div>
              {account.email === user?.email && (
                <svg className="h-4 w-4 shrink-0 ml-auto" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                </svg>
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

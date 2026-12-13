import { useEffect, useRef } from 'react'

interface Props {
  query: string
  onChange: (q: string) => void
  shown: number
  total: number
  /** Selected videos the current search hides. */
  hiddenSelected: number
  onSelectShown: () => void
  allShownSelected: boolean
}

export default function VideoSearch({ query, onChange, shown, total, hiddenSelected, onSelectShown, allShownSelected }: Props) {
  const inputRef = useRef<HTMLInputElement>(null)

  // "/" jumps to search, like on YouTube and GitHub.
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const t = e.target as HTMLElement
      if (e.key !== '/' || t.closest('input, textarea, select, [contenteditable="true"]')) return
      e.preventDefault()
      inputRef.current?.focus()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [])

  const active = query.trim().length > 0

  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
      <div className="relative w-full max-w-sm">
        <svg className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-4.35-4.35M11 18a7 7 0 100-14 7 7 0 000 14z" />
        </svg>
        <input
          ref={inputRef}
          type="search"
          value={query}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              onChange('')
              e.currentTarget.blur()
            }
          }}
          placeholder="Search title or channel"
          aria-label="Search videos in this playlist"
          className="input h-9 pl-9 pr-14 text-sm [&::-webkit-search-cancel-button]:hidden"
        />
        {active ? (
          <button
            onClick={() => onChange('')}
            aria-label="Clear search"
            className="absolute right-2 top-1/2 -translate-y-1/2 h-6 w-6 rounded-full grid place-items-center text-ink-3 hover:bg-ink/5 hover:text-ink"
          >
            ×
          </button>
        ) : (
          <kbd className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 rounded border border-line bg-surface px-1.5 font-mono text-[10px] text-ink-3">
            /
          </kbd>
        )}
      </div>

      {active && (
        <div className="flex items-center gap-3 text-xs">
          <span className="font-mono text-ink-3">
            {shown} of {total} shown
          </span>
          {shown > 0 && !allShownSelected && (
            <button onClick={onSelectShown} className="font-medium text-accent-deep hover:underline">
              Select all {shown}
            </button>
          )}
          {hiddenSelected > 0 && (
            <span className="text-peach-deep">
              {hiddenSelected} selected video{hiddenSelected === 1 ? ' is' : 's are'} hidden by the search
            </span>
          )}
        </div>
      )}
    </div>
  )
}

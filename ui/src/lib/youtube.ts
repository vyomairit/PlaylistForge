/** 253 -> "4:13", 3723 -> "1:02:03". */
export function formatDuration(totalSeconds: number): string {
  const h = Math.floor(totalSeconds / 3600)
  const m = Math.floor((totalSeconds % 3600) / 60)
  const s = totalSeconds % 60
  const ss = String(s).padStart(2, '0')
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`
}

const VIDEO_ID = /^[A-Za-z0-9_-]{11}$/

/** Pull a video id out of a watch / youtu.be / shorts / embed URL, or accept a bare id. */
export function extractVideoId(input: string): string | null {
  const text = input.trim()
  if (VIDEO_ID.test(text)) return text
  try {
    const url = new URL(text.includes('://') ? text : `https://${text}`)
    const v = url.searchParams.get('v')
    if (v && VIDEO_ID.test(v)) return v
    const host = url.hostname.replace(/^www\.|^m\./, '')
    const segments = url.pathname.split('/').filter(Boolean)
    if (host === 'youtu.be' && segments[0] && VIDEO_ID.test(segments[0])) return segments[0]
    if (host.endsWith('youtube.com') && ['shorts', 'embed', 'live', 'v'].includes(segments[0]) && VIDEO_ID.test(segments[1] ?? '')) {
      return segments[1]
    }
  } catch {
    // not a URL
  }
  return null
}

/** Split pasted text (newlines, spaces, commas) into ids; report entries that aren't videos. */
export function parseVideoInputs(text: string): { ids: string[]; invalid: string[] } {
  const ids: string[] = []
  const invalid: string[] = []
  for (const token of text.split(/[\s,]+/).filter(Boolean)) {
    const id = extractVideoId(token)
    if (id) {
      if (!ids.includes(id)) ids.push(id)
    } else {
      invalid.push(token)
    }
  }
  return { ids, invalid }
}

const normalize = (text: string) =>
  text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()

/** Every word of the query must appear in the title or channel name; accents and case are ignored. */
export function matchesQuery(query: string, ...fields: string[]): boolean {
  const terms = normalize(query).split(/\s+/).filter(Boolean)
  if (terms.length === 0) return true
  const haystack = normalize(fields.join(' '))
  return terms.every((t) => haystack.includes(t))
}

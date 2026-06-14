const TOKEN_KEY = 'pf_token'

export function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY)
}

export function setToken(token: string): void {
  localStorage.setItem(TOKEN_KEY, token)
}

export function clearToken(): void {
  localStorage.removeItem(TOKEN_KEY)
}

// After the OAuth callback the backend redirects to "/#token=<session_id>".
// Pull it out of the URL fragment, persist it, and strip it from the address bar.
export function captureTokenFromUrl(): void {
  const match = window.location.hash.match(/token=([^&]+)/)
  if (match) {
    setToken(decodeURIComponent(match[1]))
    history.replaceState(null, '', window.location.pathname + window.location.search)
  }
}

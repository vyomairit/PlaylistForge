import { useEffect, useState } from 'react'
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import LoginPage from './pages/LoginPage'
import Dashboard from './pages/Dashboard'
import PlaylistEditor from './pages/PlaylistEditor'
import JobsDock from './components/JobsDock'
import useStore from './store/useStore'
import { getMe } from './api/auth'
import { captureTokenFromUrl } from './api/token'

export default function App() {
  const [authChecked, setAuthChecked] = useState(false)
  const { user, setUser } = useStore()

  useEffect(() => {
    captureTokenFromUrl()
    getMe()
      .then((data) => setUser(data))
      .catch(() => setUser(null))
      .finally(() => setAuthChecked(true))
  }, [setUser])

  if (!authChecked) return null

  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={user ? <Navigate to="/" replace /> : <LoginPage />} />
        <Route path="/" element={user ? <Dashboard /> : <Navigate to="/login" replace />} />
        <Route path="/editor" element={user ? <PlaylistEditor /> : <Navigate to="/login" replace />} />
        <Route path="*" element={<Navigate to={user ? '/' : '/login'} replace />} />
      </Routes>
      {user && <JobsDock />}
    </BrowserRouter>
  )
}

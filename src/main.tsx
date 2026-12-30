import { createRoot } from 'react-dom/client'
import {
  BrowserRouter,
  Routes,
  Route,
  Link,
  Navigate,
  useLocation,
} from 'react-router-dom'
import { useState, useEffect } from 'react'
import { Aperture, LockKeyhole, LogOut, ArrowLeft } from 'lucide-react'
import { Toaster, toast } from 'sonner'
import { api, type Session } from './services/api'
import { Gallery } from './pages/Gallery'
import { Login } from './pages/Login'
import '@fontsource-variable/dm-sans/index.css'
import '@fontsource-variable/fraunces/index.css'
import './style.css'

function App() {
  const { pathname } = useLocation()
  const [session, setSession] = useState<Session | null>()
  const [error, setError] = useState(false)
  useEffect(() => {
    const clear = () => setSession(null)
    window.addEventListener('session-ended', clear)
    return () => window.removeEventListener('session-ended', clear)
  }, [])
  useEffect(() => {
    if (pathname === '/' || session) return
    const controller = new AbortController()
    setSession(undefined)
    setError(false)
    api<Session>('/admin/me', 'GET', undefined, controller.signal)
      .then((r) => setSession(r.data))
      .catch((e) => {
        if (!controller.signal.aborted && e.status !== 401) setError(true)
      })
    return () => controller.abort()
  }, [pathname])
  useEffect(() => {
    if (!session) return
    const timer = setTimeout(
      () => setSession(null),
      Math.max(0, Date.parse(session.vence) - Date.now()),
    )
    return () => clearTimeout(timer)
  }, [session])
  async function logout() {
    try {
      await api('/admin/logout', 'POST')
      window.location.replace('/')
    } catch (e) {
      toast.error((e as Error).message)
    }
  }
  const waiting = error ? (
    <div className="empty">
      No se pudo comprobar la sesión.{' '}
      <button onClick={() => location.reload()}>Reintentar</button>
    </div>
  ) : (
    <p className="empty">Comprobando sesión…</p>
  )
  return (
    <>
      <header>
        <div className="wrap flex items-center justify-between">
          <Link to="/" className="brand">
            <Aperture size={34} strokeWidth={1.8} />
            Lúmina
          </Link>
          <nav className="flex items-center gap-4">
            {pathname !== '/' && (
              <Link to="/" className="inline-flex items-center gap-2">
                <ArrowLeft size={16} />
                Galería
              </Link>
            )}
            {pathname === '/' ? (
              <Link className="btn outlineBtn" to="/admin">
                <LockKeyhole size={16} />
                Administración
              </Link>
            ) : (
              session && (
                <button className="btn outlineBtn" onClick={logout}>
                  <LogOut size={16} />
                  Salir
                </button>
              )
            )}
          </nav>
        </div>
      </header>
      <Routes>
        <Route path="/" element={<Gallery key="public" admin={false} />} />
        <Route
          path="/login"
          element={
            session === undefined ? (
              waiting
            ) : session ? (
              <Navigate replace to="/admin" />
            ) : (
              <Login onLogin={setSession} />
            )
          }
        />
        <Route
          path="/admin"
          element={
            session === undefined ? (
              waiting
            ) : session ? (
              <Gallery key="private" admin />
            ) : (
              <Navigate replace to="/login" />
            )
          }
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      <Toaster richColors position="bottom-center" />
    </>
  )
}
createRoot(document.getElementById('root')!).render(
  <BrowserRouter>
    <App />
  </BrowserRouter>,
)

import { useState } from 'react'
import { Eye, EyeOff, ArrowRight } from 'lucide-react'
import { api, type Session } from '../services/api'

export function Login({ onLogin }: { onLogin: (session: Session) => void }) {
  const [busy, setBusy] = useState(false)
  const [show, setShow] = useState(false)
  const [error, setError] = useState('')
  return (
    <main className="login">
      <form
        className="panel stack"
        onSubmit={async (e) => {
          e.preventDefault()
          setBusy(true)
          setError('')
          try {
            onLogin(
              (
                await api<Session>(
                  '/login',
                  'POST',
                  Object.fromEntries(new FormData(e.currentTarget)),
                )
              ).data,
            )
          } catch (err) {
            setError((err as Error).message)
          } finally {
            setBusy(false)
          }
        }}
      >
        <div>
          <div className="eyebrow">Administración</div>
          <h1>Iniciar sesión</h1>
        </div>
        <label>
          Usuario
          <input name="usuario" required autoComplete="username" />
        </label>
        <label>
          Contraseña
          <span className="relative block">
            <input
              className="pr-12"
              type={show ? 'text' : 'password'}
              name="password"
              required
              autoComplete="current-password"
            />
            <button
              type="button"
              className="absolute right-3 top-1/2 -translate-y-1/2"
              aria-label={show ? 'Ocultar contraseña' : 'Mostrar contraseña'}
              onClick={() => setShow(!show)}
            >
              {show ? <EyeOff /> : <Eye />}
            </button>
          </span>
        </label>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <button className="btn primary" disabled={busy}>
          {busy ? 'Entrando…' : 'Entrar al panel'}
          <ArrowRight size={18} />
        </button>
      </form>
    </main>
  )
}

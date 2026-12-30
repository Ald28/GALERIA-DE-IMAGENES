import type { RequestHandler } from 'express'
import type { SessionCookie } from '../../config/session.js'
import { AppError } from '../../errors/AppError.js'
import { success } from '../../utils/response.js'
import { credentials } from '../../models/auth/index.js'
import type { AuthService } from '../../services/auth/index.js'

export function authController(auth: AuthService, cookie: SessionCookie) {
  const login: RequestHandler = async (req, res) => {
    const { usuario, password } = credentials.parse(req.body)
    const session = await auth.login(usuario, password)
    if (!session) throw new AppError(401, 'INVALID_CREDENTIALS', 'Credenciales incorrectas')
    cookie.set(res, session.token, session.vence)
    success(res, 'Sesión iniciada', { usuario, vence: session.vence })
  }

  const me: RequestHandler = (_req, res) => {
    const { usuario, vence } = res.locals.session
    success(res, 'Sesión activa', { usuario, vence })
  }

  const logout: RequestHandler = async (_req, res) => {
    await auth.logout(res.locals.session.key)
    cookie.clear(res)
    res.status(204).end()
  }
  return { login, me, logout }
}

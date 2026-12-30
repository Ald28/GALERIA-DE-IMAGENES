import type { RequestHandler } from 'express'
import type { SessionCookie } from '../../config/session.js'
import { AppError } from '../../errors/AppError.js'
import type { AuthService } from '../../services/auth/index.js'

export function checkOrigin(origin: string, docsPort?: number): RequestHandler {
  return (req, _res, next) => {
    const source = req.get('Origin')
    const write = !['GET', 'HEAD', 'OPTIONS'].includes(req.method)
    const fromDocs = docsPort && source === 'http://localhost:' + docsPort &&
      req.get('Host') === 'localhost:' + docsPort
    if (write && !fromDocs && source !== origin && (source !== undefined || req.get('Cookie'))) {
      throw new AppError(403, 'INVALID_ORIGIN', 'Origen de la solicitud no permitido')
    }
    next()
  }
}

export function requireAdmin(auth: AuthService, cookie: SessionCookie): RequestHandler {
  return async (req, res, next) => {
    const token = cookie.read(req)
    const session = token && await auth.authenticate(token)
    if (!session) {
      if (token) cookie.clear(res)
      throw new AppError(401, 'INVALID_SESSION', 'Sesión inválida o caducada')
    }
    res.locals.session = session
    next()
  }
}

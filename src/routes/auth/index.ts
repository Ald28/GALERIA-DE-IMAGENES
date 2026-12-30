import { AppError } from '../../errors/AppError.js'
import type { SessionCookie } from '../../config/session.js'
import { Router } from 'express'
import { rateLimit } from 'express-rate-limit'
import { authController } from '../../controllers/auth/index.js'
import type { AuthService } from '../../services/auth/index.js'

export function authRoutes(auth: AuthService, cookie: SessionCookie) {
  const router = Router()
  const sessions = authController(auth, cookie)
  const loginLimit = rateLimit({
    windowMs: 900000, limit: 10, skipSuccessfulRequests: true,
    handler: (_req, _res, next) => next(new AppError(429, 'LOGIN_RATE_LIMIT', 'Demasiados intentos. Inténtalo más tarde'))
  })

  router.post('/login', loginLimit, sessions.login)
  router.get('/admin/me', sessions.me)
  router.post('/admin/logout', sessions.logout)
  return router
}

import { mountDocs } from './docs/index.js'
import express from 'express'
import cors from 'cors'
import helmet from 'helmet'
import type { Query } from './config/database.js'
import type { Storage } from './config/cloudinary.js'
import { errorHandler } from './middleware/errorHandler.js'
import { notFound } from './middleware/notFound.js'
import { databaseQuery } from './errors/providers.js'
import { success } from './utils/response.js'
import { imageRepository } from './repositories/images/index.js'
import { sessionRepository } from './repositories/auth/index.js'
import { authService } from './services/auth/index.js'
import { imageService } from './services/images/index.js'
import { sessionCookie } from './config/session.js'
import { checkOrigin, requireAdmin } from './middleware/auth/index.js'
import { authRoutes } from './routes/auth/index.js'
import { imageRoutes } from './routes/images/index.js'

interface Dependencies extends Storage {
  query: Query
  origin: string
  docsPort?: number
}

export function createApp(deps: Dependencies) {
  const app = express()
  const cookie = sessionCookie(deps.origin)
  const query = databaseQuery(deps.query)
  const auth = authService(sessionRepository(query))
  const images = imageService(imageRepository(query), deps)

  if (process.env.RENDER === 'true') app.set('trust proxy', 1)
  app.use(helmet(), cors({ origin: deps.origin, credentials: true }), checkOrigin(deps.origin, deps.docsPort), express.json({ limit: '20kb' }))
  app.use((_req, res, next) => {
    res.set('Cache-Control', 'no-store')
    next()
  })
  if (deps.docsPort) mountDocs(app)
  app.get('/api/health', async (_req, res) => {
    await images.check()
    success(res, 'API disponible', { ok: true })
  })
  app.use('/api/admin', requireAdmin(auth, cookie))
  app.use('/api', authRoutes(auth, cookie), imageRoutes(images))
  app.use(notFound)
  app.use(errorHandler)
  return app
}


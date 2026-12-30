import type { Express } from 'express'
import swaggerUi from 'swagger-ui-express'
import { swaggerSpec } from './swagger.js'

export function mountDocs(app: Express) {
  const options = {
    customSiteTitle: 'Galería | API',
    swaggerOptions: {
      validatorUrl: null, withCredentials: true,
      defaultModelsExpandDepth: -1, displayRequestDuration: true
    }
  }
  app.use('/api/docs', swaggerUi.serveFiles(swaggerSpec, options), swaggerUi.setup(swaggerSpec, options))
}

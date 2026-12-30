import { env } from './config/env.js'
import { query } from './config/database.js'
import { storage } from './config/cloudinary.js'
import { createApp } from './app.js'
import { seedAdmin } from './seeder/admin.js'
import { databaseQuery } from './errors/providers.js'

const created = await seedAdmin(databaseQuery(query), env.ADMIN_USER, env.ADMIN_HASH)
if (created) console.log('Administrador creado')

const docsEnabled = process.env.NODE_ENV !== 'production' && process.env.RENDER !== 'true'
const app = createApp({
  query,
  ...storage,
  origin: env.FRONTEND_URL,
  docsPort: docsEnabled ? env.PORT : undefined
})
const port = env.PORT
app.listen(port, () => {
  console.log('API en puerto', port)
  if (docsEnabled)
    console.log('Swagger UI http://localhost:' + port + '/api/docs/')
})

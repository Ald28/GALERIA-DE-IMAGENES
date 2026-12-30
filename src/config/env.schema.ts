import { z } from 'zod'

const required = z.string({ error: 'Es obligatorio' }).trim().min(1, 'No puede estar vacío')

const schema = z.object({
  PORT: required.regex(/^\d+$/, 'Usa un puerto numérico').transform(Number)
    .pipe(z.number().int().min(1).max(65535)).default(3000),
  FRONTEND_URL: required.refine(value => {
    if (!URL.canParse(value)) return false
    const url = new URL(value)
    return ['http:', 'https:'].includes(url.protocol) && !!url.hostname &&
      !url.username && !url.password && url.pathname === '/' && !url.search && !url.hash
  }, 'Usa el origen HTTP o HTTPS del frontend sin rutas').transform(value => new URL(value).origin),
  DATABASE_URL: required.refine(value => {
    if (!URL.canParse(value)) return false
    const url = new URL(value)
    return ['postgres:', 'postgresql:'].includes(url.protocol) && !!url.hostname &&
      /^\/[^/]+$/.test(url.pathname)
  }, 'Usa una URL de PostgreSQL con servidor y base de datos'),
  ADMIN_USER: required,
  ADMIN_HASH: z.preprocess(value => value === '' ? undefined : value, required.regex(/^\$2[aby]\$(0[4-9]|[12]\d|3[01])\$[./A-Za-z0-9]{53}$/,
    'Genera un hash bcrypt con pnpm admin:hash').optional()),
  CLOUDINARY_CLOUD_NAME: required,
  CLOUDINARY_API_KEY: required,
  CLOUDINARY_API_SECRET: required
})

export function parseEnv(input: NodeJS.ProcessEnv) {
  const result = schema.safeParse(input)
  if (!result.success) {
    const messages = result.error.issues.map(issue => {
      const field = String(issue.path[0])
      const message = field === 'PORT' ? 'Usa un entero de 1 a 65535' : issue.message
      return '- ' + field + ' — ' + message
    })
    throw new Error(['Configuración inválida. Revisa las variables de entorno.', ...new Set(messages)].join('\n'))
  }
  return result.data
}

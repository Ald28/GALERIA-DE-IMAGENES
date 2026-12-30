import { batchLimit } from '../models/images/index.js'

const text = { type: 'string' }
const integer = { type: 'integer', minimum: 0 }
const id = { ...integer, minimum: 1 }
const bool = { type: 'boolean' }
const date = { type: 'string', format: 'date' }
const timestamp = { type: 'string', format: 'date-time' }
const file = { type: 'string', format: 'binary' }
const ref = (name: string) => ({ $ref: '#/components/schemas/' + name })
const array = (items: object) => ({ type: 'array', items })
const obj = (properties: Record<string, object>, required = Object.keys(properties)) =>
  ({ type: 'object', properties, required })
const editable = {
  titulo: { ...text, minLength: 1, maxLength: 150 },
  descripcion: { ...text, maxLength: 2000 },
  visible: bool, orden: integer
}
const photo = { id, titulo: text, descripcion: text, orden: integer, miniatura: text, ampliada: text }
const schemas = {
  Foto: obj(photo),
  FotoAdmin: obj({ ...photo, visible: bool, eliminando: bool, created_at: timestamp, updated_at: timestamp }),
  Sesion: obj({ usuario: text, vence: timestamp }),
  Posicion: obj({ id, orden: integer }),
  Error: obj({ success: { ...bool, enum: [false] }, message: text, code: text, fields: array(text) },
    ['success', 'message', 'code'])
}

const errorLabels: Record<number, string> = {
  400: 'Datos inválidos', 401: 'Credenciales o sesión inválidas', 403: 'Origen no permitido',
  404: 'Imagen no disponible', 409: 'Posición ocupada', 413: 'Límite de subida superado',
  415: 'Formato no admitido', 429: 'Demasiados intentos', 500: 'Error interno',
  502: 'Error de Cloudinary', 503: 'Base de datos no disponible'
}
const json = (schema: object) => ({ 'application/json': { schema } })
const body = (schema: object, multipart = false) => ({
  required: true, content: multipart ? { 'multipart/form-data': { schema } } : json(schema)
})
function responses(data: object | null, errors: number[], status = 200, list = false) {
  const page: Record<string, object> = list ? { paginacion: obj({ pagina: id, limite: id, total: integer, totalPaginas: integer }) } : {}
  const ok = data ? {
    description: 'Operación completada',
    content: json(obj({ success: { ...bool, enum: [true] }, message: text, data, ...page }))
  } : { description: 'Operación completada sin cuerpo' }
  return {
    [status]: ok,
    ...Object.fromEntries([...errors, 500, 503].map(code =>
      [code, { description: errorLabels[code], content: json(ref('Error')) }]))
  }
}

const query = (name: string, schema: object, description: string) => ({ in: 'query', name, schema, description })
const filters = [
  query('pagina', { ...id, default: 1 }, 'Página solicitada'),
  query('limite', { ...id, maximum: 100, default: 24 }, 'Fotos por página'),
  query('buscar', { ...text, maxLength: 150 }, 'Texto en título o descripción'),
  query('desde', date, 'Creación desde esta fecha UTC, inclusive'),
  query('hasta', date, 'Creación hasta esta fecha UTC, inclusive')
]
const auth = { tags: ['Sesión'] }
const admin = { tags: ['Administración'], security: [{ cookieSesion: [] }] }
const uploadErrors = [400, 401, 403, 409, 413, 415, 502]
const formats = 'JPEG, PNG o WebP estático. Máximo 10 MiB y 25 MP por foto.'

export const swaggerSpec = {
  openapi: '3.0.3',
  info: {
    title: 'Galería de imágenes', version: '1.0.0',
    description: 'Ejecuta POST /login con **Try it out** y después GET /admin/me. La cookie dura 8 horas y el navegador la envía automáticamente. No necesitas Authorize. Las operaciones modifican la base y los archivos configurados.'
  },
  servers: [{ url: '/api' }],
  tags: ['Sesión', 'Galería pública', 'Administración', 'Estado'].map(name => ({ name })),
  components: {
    schemas,
    securitySchemes: { cookieSesion: { type: 'apiKey', in: 'cookie', name: 'galeria', description: 'Se establece al iniciar sesión.' } }
  },
  paths: {
    '/login': {
      post: {
        ...auth, summary: 'Iniciar sesión',
        description: 'Sustituye la contraseña de ejemplo. Evita compartir capturas del cuerpo o del comando curl.',
        requestBody: body(obj({ usuario: { ...text, example: 'admin' }, password: { ...text, format: 'password', example: 'TU_CONTRASEÑA' } })),
        responses: responses(ref('Sesion'), [400, 401, 403, 429])
      }
    },
    '/admin/me': {
      get: {
        ...auth, security: admin.security, summary: 'Comprobar sesión', responses: responses(ref('Sesion'), [401])
      }
    },
    '/admin/logout': {
      post: {
        ...auth, security: admin.security, summary: 'Cerrar sesión', responses: responses(null, [401, 403], 204)
      }
    },
    '/imagenes': {
      get: {
        tags: ['Galería pública'], summary: 'Buscar fotos publicadas', parameters: filters,
        responses: responses(array(ref('Foto')), [400], 200, true)
      }
    },
    '/admin/imagenes': {
      get: {
        ...admin, summary: 'Consultar todas las imágenes',
        parameters: [...filters, query('estado', { ...text, enum: ['todas', 'publicadas', 'ocultas', 'eliminando'] }, 'Estado de publicación')],
        responses: responses(array(ref('FotoAdmin')), [400, 401], 200, true)
      },
      post: {
        ...admin, summary: 'Subir una foto', description: formats + ' Omite orden para añadirla al final.',
        requestBody: body(obj({ imagen: file, ...editable }, ['imagen', 'titulo']), true),
        responses: responses(ref('FotoAdmin'), uploadErrors, 201)
      }
    },
    '/admin/imagenes/lote': {
      post: {
        ...admin, summary: 'Subir varias fotos', description: formats + ' Sin metadatos se generan títulos y las fotos quedan ocultas.',
        requestBody: body(obj({
          imagenes: { ...array(file), minItems: 1, maxItems: batchLimit },
          metadatos: { ...text, description: 'Datos opcionales. Incluye un objeto por foto. Ejemplo: [{"titulo":"Mar"},{"titulo":"Sol","visible":true}]' }
        }, ['imagenes']), true),
        responses: responses(array(ref('FotoAdmin')), uploadErrors, 201)
      }
    },
    '/admin/imagenes/orden': {
      patch: {
        ...admin, summary: 'Reordenar fotos', description: 'Incluye todas las posiciones afectadas.',
        requestBody: body(obj({ imagenes: { ...array(ref('Posicion')), minItems: 1, example: [{ id: 2, orden: 0 }, { id: 1, orden: 1 }] } })),
        responses: responses(array(ref('Posicion')), [400, 401, 403, 404, 409])
      }
    },
    '/admin/imagenes/{id}': {
      parameters: [{ in: 'path', name: 'id', required: true, schema: id }],
      patch: {
        ...admin, summary: 'Editar, publicar u ocultar una foto',
        requestBody: body({ type: 'object', properties: editable, minProperties: 1, example: { visible: true } }),
        responses: responses(ref('FotoAdmin'), [400, 401, 403, 404, 409])
      },
      delete: {
        ...admin, summary: 'Eliminar definitivamente una foto', description: 'Borra la foto de Cloudinary y de PostgreSQL.',
        responses: responses(null, [400, 401, 403, 404, 502], 204)
      }
    },
    '/health': {
      get: {
        tags: ['Estado'], summary: 'Verificar la API y PostgreSQL', responses: responses(obj({ ok: bool }), [])
      }
    }
  }
}

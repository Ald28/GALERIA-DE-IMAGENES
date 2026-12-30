import { arrayMove } from '@dnd-kit/sortable'

export type Photo = {
  id: number
  titulo: string
  descripcion: string
  miniatura: string
  ampliada: string
  orden: number
  visible?: boolean
  eliminando?: boolean
}
export type Page = {
  pagina: number
  total: number
  totalPaginas: number
  limite: number
}
export type Session = { usuario: string; vence: string }
export const images = '/admin/imagenes'
const base: string = import.meta.env.VITE_API_URL

export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message)
  }
}

export async function api<T = unknown>(
  path: string,
  method = 'GET',
  data?: unknown,
  signal?: AbortSignal,
) {
  const multipart = data instanceof FormData
  const response = await fetch(base + path, {
    method,
    credentials: 'include',
    signal,
    headers:
      data && !multipart ? { 'Content-Type': 'application/json' } : undefined,
    body: multipart ? data : JSON.stringify(data),
  }).catch((error) => {
    if (signal?.aborted) throw error
    throw new ApiError('No se pudo conectar con la API.', 0)
  })
  const body =
    response.status === 204 ? {} : await response.json().catch(() => null)
  if (!response.ok || !body) {
    if (response.status === 401 && path.startsWith('/admin/'))
      window.dispatchEvent(new Event('session-ended'))
    throw new ApiError(
      body?.code === 'VALIDATION_ERROR' && body.fields?.length
        ? 'Revisa los campos: ' + body.fields.join(', ')
        : body?.message || 'La API no está disponible.',
      response.status,
    )
  }
  return body as { data: T; paginacion: Page }
}

export function positions(photos: Photo[], from: number, to: number) {
  return arrayMove(photos, from, to)
    .map(({ id }, i) => ({ id, orden: photos[i].orden }))
    .filter((item, i) => item.id !== photos[i].id)
}

export function uploadBody(
  files: File[],
  metadata: { titulo: string; descripcion: string; visible: boolean }[],
) {
  const body = new FormData()
  if (files.length === 1) {
    body.append('imagen', files[0])
    for (const [key, value] of Object.entries(metadata[0]))
      body.append(key, String(value))
  } else {
    files.forEach((file) => body.append('imagenes', file))
    body.append('metadatos', JSON.stringify(metadata))
  }
  return body
}

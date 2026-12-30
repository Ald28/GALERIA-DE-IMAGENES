import { AppError } from '../../errors/AppError.js'
import sharp from 'sharp'
import type { Asset, Storage } from '../../config/cloudinary.js'
import type { AdminQuery, PublicQuery, ImageInput, ImageRow, Position } from '../../models/images/index.js'
import type { imageRepository } from '../../repositories/images/index.js'

export function imageService(repo: ReturnType<typeof imageRepository>, storage: Storage) {
  function photo(row: ImageRow) {
    const { id, titulo, descripcion, orden, public_id } = row
    return { id, titulo, descripcion, orden,
      miniatura: storage.url(public_id, 400), ampliada: storage.url(public_id, 1600) }
  }
  function adminPhoto(row: ImageRow) {
    return {
      ...photo(row), visible: row.visible, eliminando: row.eliminando,
      created_at: row.created_at, updated_at: row.updated_at
    }
  }

  async function upload(input: Buffer) {
    let buffer: Buffer
    try {
      const image = sharp(input, { limitInputPixels: 25000000 })
      const meta = await image.metadata()
      if (!['jpeg','png','webp'].includes(meta.format) || (meta.pages ?? 1) > 1) throw Error()
      buffer = await image.rotate().webp({ quality: 92 }).toBuffer()
    } catch {
      throw new AppError(415, 'INVALID_IMAGE', 'Usa JPEG, PNG o WebP estático válido de hasta 25 MP')
    }
    return storage.upload(buffer).catch((error: unknown) => {
      if (error && typeof error === 'object' && 'http_code' in error && error.http_code === 403) {
        throw new AppError(502, 'CLOUDINARY_UPLOAD_FORBIDDEN',
          'Cloudinary rechazó la subida. Revisa los permisos de la clave API para la carpeta galeria.')
      }
      throw new AppError(502, 'UPLOAD_FAILED', 'No se pudo subir la imagen a Cloudinary')
    })
  }

  async function cleanup(asset: Asset) {
    try {
      await storage.destroy(asset.public_id)
    } catch {
      console.error('Revisar archivo', asset.public_id)
    }
  }

  async function create(data: ImageInput, input: Buffer) {
    const asset = await upload(input)
    let row: ImageRow
    try {
      row = await repo.insert(data, asset)
    } catch (error) {
      await cleanup(asset)
      throw error
    }
    return adminPhoto(row)
  }

  async function list<T>(query: AdminQuery, present: (row: ImageRow) => T) {
    const { rows, total } = await repo.list(query)
    const { pagina, limite } = query
    return {
      data: rows.map(present),
      paginacion: { pagina, limite, total, totalPaginas: Math.ceil(total / limite) }
    }
  }

  return {
    check: repo.check,
    published: (query: PublicQuery) => list({ ...query, estado: 'publicadas' }, photo),
    all: (query: AdminQuery) => list(query, adminPhoto),
    create,
    async createBatch(inputs: { data: ImageInput, input: Buffer }[]) {
      const items: { data: ImageInput, asset: Asset }[] = []
      let rows: ImageRow[]
      try {
        // Procesar una foto a la vez limita la memoria usada por Sharp.
        for (const { data, input } of inputs) {
          items.push({ data, asset: await upload(input) })
        }
        rows = await repo.insertBatch(items)
      } catch (error) {
        await Promise.all(items.map(item => cleanup(item.asset)))
        if (error instanceof AppError && items.length < inputs.length)
          throw new AppError(error.status, error.code, error.message, ['imagenes.' + items.length])
        throw error
      }
      return rows.map(adminPhoto)
    },
    async reorder(positions: Position[]) {
      const saved = await repo.reorder(positions)
      if (!saved.length) throw new AppError(404, 'IMAGE_NOT_FOUND', 'Una o más imágenes no están disponibles')
      return saved
    },
    async update(id: number, data: Partial<ImageInput>) {
      const row = await repo.update(id, data)
      return row && adminPhoto(row)
    },
    async remove(id: number) {
      const publicId = await repo.markDeleting(id)
      if (!publicId) return false
      await storage.destroy(publicId).catch(() => {
        throw new AppError(502, 'DELETE_FAILED', 'La foto quedó oculta. Reintenta eliminarla')
      })
      await repo.remove(id)
      return true
    }
  }
}
export type ImageService = ReturnType<typeof imageService>

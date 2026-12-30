import type { RequestHandler } from 'express'
import { adminQuery, batchForm, fields, form, idOf, publicQuery, reorderForm } from '../../models/images/index.js'
import type { ImageService } from '../../services/images/index.js'
import { AppError } from '../../errors/AppError.js'
import { pageSuccess, success } from '../../utils/response.js'

export function imageController(images: ImageService) {
  const published: RequestHandler = async (req, res) =>
    pageSuccess(res, 'Galería cargada', await images.published(publicQuery.parse(req.query)))
  const all: RequestHandler = async (req, res) =>
    pageSuccess(res, 'Imágenes cargadas', await images.all(adminQuery.parse(req.query)))

  const create: RequestHandler = async (req, res) => {
    if (!req.file) throw new AppError(400, 'IMAGE_REQUIRED', 'Selecciona una imagen')
    const photo = await images.create(form.parse(req.body), req.file.buffer)
    success(res, 'Imagen subida', photo, 201)
  }

  const createBatch: RequestHandler = async (req, res) => {
    const files = req.files
    if (!Array.isArray(files) || !files.length)
      throw new AppError(400, 'IMAGE_REQUIRED', 'Selecciona al menos una imagen')
    const { metadatos } = batchForm.parse(req.body)
    if (metadatos && metadatos.length !== files.length)
      throw new AppError(400, 'INVALID_UPLOAD', 'Incluye un objeto de metadatos por cada imagen')
    const inputs = files.map((file, index) => ({
      data: metadatos?.[index] ?? { titulo: 'Imagen ' + (index + 1) },
      input: file.buffer
    }))
    success(res, 'Imágenes subidas', await images.createBatch(inputs), 201)
  }

  const reorder: RequestHandler = async (req, res) => {
    const { imagenes } = reorderForm.parse(req.body)
    success(res, 'Orden actualizado', await images.reorder(imagenes))
  }

  const update: RequestHandler = async (req, res) => {
    const data = fields.partial().parse(req.body)
    if (!Object.keys(data).length) throw new AppError(400, 'EMPTY_UPDATE', 'Indica al menos un cambio')
    const photo = await images.update(idOf(req.params.id), data)
    if (!photo) throw new AppError(404, 'IMAGE_NOT_FOUND', 'Imagen no disponible')
    success(res, 'Imagen actualizada', photo)
  }

  const remove: RequestHandler = async (req, res) => {
    const deleted = await images.remove(idOf(req.params.id))
    if (!deleted) throw new AppError(404, 'IMAGE_NOT_FOUND', 'Imagen no encontrada')
    res.status(204).end()
  }
  return { published, all, create, createBatch, reorder, update, remove }
}

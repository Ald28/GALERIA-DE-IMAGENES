import { Router } from 'express'
import { uploadImage, uploadImages } from '../../middleware/images/index.js'
import { imageController } from '../../controllers/images/index.js'
import type { ImageService } from '../../services/images/index.js'

export function imageRoutes(images: ImageService) {
  const router = Router()
  const photos = imageController(images)

  router.get('/imagenes', photos.published)
  router.get('/admin/imagenes', photos.all)
  router.post('/admin/imagenes', uploadImage, photos.create)
  router.post('/admin/imagenes/lote', uploadImages, photos.createBatch)
  router.patch('/admin/imagenes/orden', photos.reorder)
  router.patch('/admin/imagenes/:id', photos.update)
  router.delete('/admin/imagenes/:id', photos.remove)
  return router
}

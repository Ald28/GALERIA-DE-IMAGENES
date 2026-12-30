import type { RequestHandler } from 'express'
import multer from 'multer'
import { AppError } from '../../errors/AppError.js'
import { batchLimit } from '../../models/images/index.js'

function upload(multiple: boolean): RequestHandler {
  const parser = multer({
    limits: {
      files: multiple ? batchLimit : 1, fields: multiple ? 1 : 4,
      fileSize: 10 * 1024 ** 2, fieldSize: multiple ? 60000 : 10000
    }
  })
  const parse = multiple ? parser.array('imagenes', batchLimit) : parser.single('imagen')
  return (req, res, next) => {
    if (!req.is('multipart/form-data'))
      return next(new AppError(415, 'MULTIPART_REQUIRED', 'Envía las fotos como multipart/form-data'))
    parse(req, res, error => {
      if (multiple && error instanceof multer.MulterError && error.code === 'LIMIT_FILE_COUNT')
        return next(new AppError(413, 'TOO_MANY_IMAGES', 'Máximo ' + batchLimit + ' imágenes por lote'))
      if (error && !(error instanceof multer.MulterError))
        return next(new AppError(400, 'INVALID_UPLOAD', 'El formulario de subida está incompleto o dañado'))
      next(error)
    })
  }
}

export const uploadImage = upload(false)
export const uploadImages = upload(true)

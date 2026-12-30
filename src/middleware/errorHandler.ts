import type { ErrorRequestHandler } from 'express'
import { MulterError } from 'multer'
import { ZodError } from 'zod'
import { AppError } from '../errors/AppError.js'
import { failure } from '../utils/response.js'

function normalize(error: unknown): AppError {
  if (error instanceof AppError) return error
  if (error instanceof ZodError) {
    const fields = [...new Set(error.issues.map(issue => issue.path.join('.') || 'body'))]
    return new AppError(400, 'VALIDATION_ERROR', 'Revisa los campos de la solicitud', fields)
  }
  if (error instanceof MulterError) {
    if (error.code === 'LIMIT_FILE_SIZE')
      return new AppError(413, 'IMAGE_TOO_LARGE', 'La imagen supera el límite de 10 MiB')
    if (error.code === 'LIMIT_FIELD_VALUE')
      return new AppError(413, 'FIELD_TOO_LARGE', 'Un campo supera el tamaño permitido')
    return new AppError(400, 'INVALID_UPLOAD', 'Revisa los campos del formulario y la cantidad de archivos')
  }
  if (error instanceof Error && 'type' in error && error.type === 'entity.parse.failed')
    return new AppError(400, 'INVALID_JSON', 'El cuerpo de la solicitud contiene JSON inválido')
  if (error instanceof Error && 'status' in error) {
    switch (error.status) {
      case 400: return new AppError(400, 'BAD_REQUEST', 'Solicitud inválida')
      case 413: return new AppError(413, 'PAYLOAD_TOO_LARGE', 'La solicitud supera el tamaño permitido')
      case 415: return new AppError(415, 'UNSUPPORTED_ENCODING', 'Codificación no admitida')
    }
  }
  return new AppError(500, 'INTERNAL_ERROR', 'No se pudo completar la operación')
}

export const errorHandler: ErrorRequestHandler = (err, req, res, next) => {
  if (res.headersSent) return next(err)
  const error = normalize(err)
  if (error.status >= 500) console.error(req.method, req.route?.path, error.code)
  failure(res, error)
}

import type { Response } from 'express'
import type { AppError } from '../errors/AppError.js'

export function success<T>(res: Response, message: string, data: T, status = 200) {
  return res.status(status).json({ success: true, message, data })
}

export function pageSuccess<T>(res: Response, message: string, result: {
  data: T[]
  paginacion: { pagina: number, limite: number, total: number, totalPaginas: number }
}) {
  return res.json({ success: true, message, ...result })
}

export function failure(res: Response, error: AppError) {
  const { status, message, code, fields } = error
  return res.status(status).json({ success: false, message, code, fields })
}

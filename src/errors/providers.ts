import type { Query } from '../config/database.js'
import { AppError } from './AppError.js'

export function databaseQuery(query: Query): Query {
  return async (sql, params) => {
    try {
      return await query(sql, params)
    } catch (error) {
      const code = error instanceof Error && 'code' in error ? error.code : undefined
      if (code === '23505' && error instanceof Error && 'constraint' in error &&
          error.constraint === 'imagenes_orden_unico')
        throw new AppError(409, 'ORDER_CONFLICT', 'Una posición ya está ocupada. Incluye todas las fotos que cambian de lugar')
      if (code === '23505') throw new AppError(409, 'CONFLICT', 'Ya existe un registro con esos datos')
      if (typeof code === 'string' && /^(08|53|57P0|ECONN|ETIMEDOUT|ENOTFOUND)/.test(code))
        throw new AppError(503, 'DATABASE_UNAVAILABLE', 'Base de datos no disponible. Inténtalo más tarde')
      throw new AppError(500, 'DATABASE_ERROR', 'No se pudo completar la operación en la base de datos')
    }
  }
}

import { Pool, type QueryResultRow } from 'pg'
import { env } from './env.js'

const pool = new Pool({ connectionString: env.DATABASE_URL, connectionTimeoutMillis: 8000 })
pool.on('error', () => console.error('Conexión perdida'))

export async function query<T extends QueryResultRow>(sql: string, params?: unknown[]): Promise<T[]> {
  return (await pool.query<T>(sql, params)).rows
}

export type Query = typeof query

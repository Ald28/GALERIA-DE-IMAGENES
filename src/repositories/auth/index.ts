import type { Query } from '../../config/database.js'

export function sessionRepository(db: Query) {
  return {
    async admin() {
      const [row] = await db<{ usuario: string, password_hash: string }>(
        'SELECT usuario, password_hash FROM administradores WHERE id = 1')
      return row
    },
    async create(hash: string) {
      await db('DELETE FROM sesiones WHERE vence <= now()')
      const [session] = await db<{ vence: Date }>(
        "INSERT INTO sesiones VALUES ($1, now()+interval '8 hours') RETURNING vence", [hash])
      return session.vence
    },
    async active(hash: string) {
      const [session] = await db<{ vence: Date, usuario: string }>(
        'SELECT vence, usuario FROM sesiones JOIN administradores ON administradores.id=1 WHERE token_hash=$1 AND vence>now()', [hash])
      return session
    },
    remove: (hash: string) => db('DELETE FROM sesiones WHERE token_hash=$1', [hash])
  }
}

import bcrypt from 'bcryptjs'
import { randomBytes, createHash } from 'node:crypto'
import type { sessionRepository } from '../../repositories/auth/index.js'

const digest = (token: string) => createHash('sha256').update(token).digest('hex')

export function authService(sessions: ReturnType<typeof sessionRepository>) {
  return {
    async login(usuario: string, password: string) {
      const admin = await sessions.admin()
      if (!admin || !(await bcrypt.compare(password, admin.password_hash)) || usuario !== admin.usuario) return null
      const token = randomBytes(32).toString('hex')
      return { token, vence: await sessions.create(digest(token)) }
    },
    async authenticate(token: string) {
      const key = digest(token)
      const session = await sessions.active(key)
      return session ? { key, usuario: session.usuario, vence: session.vence } : null
    },
    logout: sessions.remove
  }
}
export type AuthService = ReturnType<typeof authService>

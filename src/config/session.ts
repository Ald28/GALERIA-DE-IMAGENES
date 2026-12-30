import type { CookieOptions, Request, Response } from 'express'

export function sessionCookie(origin: string) {
  const secure = origin.startsWith('https://')
  const name = secure ? '__Host-galeria' : 'galeria'
  const options: CookieOptions = {
    httpOnly: true, secure, path: '/', sameSite: secure ? 'none' : 'lax'
  }
  return {
    read(req: Request) {
      const cookies = req.get('cookie')?.split(';').map(value => value.trim()) ?? []
      const value = cookies.find(entry => entry.startsWith(name + '='))?.slice(name.length + 1)
      return value && /^[a-f0-9]{64}$/.test(value) ? value : undefined
    },
    set(res: Response, token: string, vence: Date) {
      res.cookie(name, token, { ...options, expires: vence })
    },
    clear(res: Response) {
      res.clearCookie(name, options)
    }
  }
}

export type SessionCookie = ReturnType<typeof sessionCookie>

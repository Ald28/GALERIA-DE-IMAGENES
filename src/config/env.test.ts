import { describe, expect, it } from 'vitest'
import { parseEnv } from './env'

describe('configuración de la API', () => {
  it.each(['http://localhost:3000/api', 'https://galeria.example/api', '/api'])(
    'normaliza la barra final de %s',
    (url) => {
      expect(parseEnv({ VITE_API_URL: url + '/' }).VITE_API_URL).toBe(url)
    },
  )
  it.each([
    undefined,
    '',
    'ftp://example.org/api',
    'https://example.org',
    'https://user:pass@host/api',
    '/api?key=123',
  ])('rechaza direcciones inválidas', (value) => {
    expect(() => parseEnv({ VITE_API_URL: value })).toThrow(/VITE_API_URL/)
  })
})

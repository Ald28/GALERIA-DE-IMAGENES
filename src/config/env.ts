import { z } from 'zod'

const schema = z.object({
  VITE_API_URL: z
    .string()
    .trim()
    .transform((value) => value.replace(/\/$/, ''))
    .refine((value) => {
      if (value === '/api') return true
      if (!/^https?:\/\//i.test(value) || !URL.canParse(value)) return false
      const url = new URL(value)
      return (
        !url.username &&
        !url.password &&
        url.pathname === '/api' &&
        !value.includes('?') &&
        !value.includes('#')
      )
    }),
})

export function parseEnv(input: unknown) {
  const result = schema.safeParse(input)
  if (!result.success) {
    throw new Error(
      'Revisa VITE_API_URL. Usa una URL HTTP o HTTPS terminada en /api, o /api si usas un proxy.',
    )
  }
  return result.data
}

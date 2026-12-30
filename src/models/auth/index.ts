import { z } from 'zod'

export const credentials = z.object({
  usuario: z.string(),
  password: z.string().refine(v => Buffer.byteLength(v) <= 72)
})

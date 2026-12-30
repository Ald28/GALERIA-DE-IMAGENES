import { z } from 'zod'

const number = z.number().int().min(0).max(2147483647)
const params = z.object({ id: z.string().regex(/^\d+$/).transform(Number).pipe(number.positive()) })
export const idOf = (id: unknown) => params.parse({ id }).id
export const fields = z.strictObject({
  titulo: z.string().trim().min(1).max(150),
  descripcion: z.string().trim().max(2000).optional(),
  orden: number.optional(),
  visible: z.boolean().optional()
})
export const form = fields.extend({
  orden: z.string().regex(/^\d+$/).transform(Number).pipe(number).optional(),
  visible: z.enum(['true', 'false']).transform(v => v === 'true').optional()
})

export const batchLimit = 5
export const batchForm = z.strictObject({
  metadatos: z.string().transform((text, ctx) => {
    try {
      return JSON.parse(text) as unknown
    } catch {
      ctx.addIssue({ code: 'custom', message: 'JSON inválido' })
      return z.NEVER
    }
  }).pipe(z.array(fields.omit({ orden: true })).min(1).max(batchLimit)).optional()
})

const positive = z.string().regex(/^[1-9]\d*$/).transform(Number).pipe(number.positive())
const date = z.iso.date().refine(value => !value.startsWith('0000'))
const listing = z.strictObject({
  pagina: positive.default(1),
  limite: positive.pipe(z.number().max(100)).default(24),
  buscar: z.string().trim().max(150).refine(value => !value.includes('\0')).default(''),
  desde: date.optional(),
  hasta: date.optional()
})
const validRange = ({ desde, hasta }: z.infer<typeof listing>) => !desde || !hasta || desde <= hasta
export const publicQuery = listing.refine(validRange, { path: ['hasta'] })
export const adminQuery = listing.extend({
  estado: z.enum(['todas', 'publicadas', 'ocultas', 'eliminando']).default('todas')
}).refine(validRange, { path: ['hasta'] })

export type PublicQuery = z.infer<typeof publicQuery>
export type AdminQuery = z.infer<typeof adminQuery>

const position = z.strictObject({ id: number.positive(), orden: number })
export const reorderForm = z.strictObject({
  imagenes: z.array(position).min(1).refine(items =>
    new Set(items.map(item => item.id)).size === items.length &&
    new Set(items.map(item => item.orden)).size === items.length
  )
})
export type Position = z.infer<typeof position>

export type ImageInput = z.infer<typeof fields>
export interface ImageRow extends Required<ImageInput> {
  id: number
  public_id: string
  url: string
  eliminando: boolean
  created_at: Date
  updated_at: Date
}

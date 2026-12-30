import { describe, it, expect } from 'vitest'
import { positions, uploadBody } from './api'

describe('panel de fotos', () => {
  const photos = [3, 8, 10].map((orden, i) => ({
    id: i + 1,
    orden,
    titulo: 'Mar',
    descripcion: '',
    miniatura: '',
    ampliada: '',
  }))
  const metadata = { titulo: 'Mar', descripcion: 'Olas', visible: false }
  const file = new File(['demo'], 'demo.png', { type: 'image/png' })
  it('mantiene las posiciones de las fotos excluidas por el filtro', () => {
    expect(positions(photos, 2, 0)).toEqual([
      { id: 3, orden: 3 },
      { id: 1, orden: 8 },
      { id: 2, orden: 10 },
    ])
    expect(positions(photos, 1, 1)).toEqual([])
  })
  it('envía una sola foto con campos de formulario', () => {
    const result = uploadBody([file], [metadata])
    expect(result.get('imagen')).toBe(file)
    expect(result.get('visible')).toBe('false')
  })
  it('conserva el orden y la visibilidad del lote', () => {
    const meta = [metadata, { ...metadata, titulo: 'Sol', visible: true }]
    const result = uploadBody([file, file], meta)
    expect(result.getAll('imagenes')).toHaveLength(2)
    expect(JSON.parse(String(result.get('metadatos')))).toEqual(meta)
  })
})

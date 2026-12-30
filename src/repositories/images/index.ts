import type { Query } from '../../config/database.js'
import type { Asset } from '../../config/cloudinary.js'
import type { AdminQuery, ImageInput, ImageRow, Position } from '../../models/images/index.js'

const visibility = {
  todas: 'TRUE',
  publicadas: 'visible AND NOT eliminando',
  ocultas: 'NOT visible AND NOT eliminando',
  eliminando: 'eliminando'
}

export function imageRepository(db: Query) {
  return {
    check: () => db('SELECT 1 FROM imagenes LIMIT 1'),
    async list({ pagina, limite, buscar, desde, hasta, estado }: AdminQuery) {
      // Contar y leer la página en la misma consulta, incluso si el desplazamiento supera el total.
      const rows = await db<ImageRow & { total: number }>(`
        WITH filtradas AS NOT MATERIALIZED (
          SELECT * FROM imagenes
          WHERE ${visibility[estado]}
            AND ($1::text = '' OR strpos(lower(titulo), lower($1)) > 0
                              OR strpos(lower(descripcion), lower($1)) > 0)
            AND ($2::date IS NULL OR created_at >= ($2::date::timestamp AT TIME ZONE 'UTC'))
            AND ($3::date IS NULL OR created_at < (($3::date + 1)::timestamp AT TIME ZONE 'UTC'))
        ), pagina AS (
          SELECT * FROM filtradas ORDER BY orden, id LIMIT $4 OFFSET $5
        )
        SELECT p.*, conteo.total
        FROM (SELECT count(*)::int AS total FROM filtradas) conteo
        LEFT JOIN pagina p ON TRUE
        ORDER BY p.orden, p.id`, [buscar, desde ?? null, hasta ?? null, limite, (pagina - 1) * limite])
      return { rows: rows.filter(row => row.id !== null), total: rows[0].total }
    },
    async insert(data: ImageInput, asset: Asset) {
      const [row] = await db<ImageRow>(`INSERT INTO imagenes(titulo,descripcion,url,public_id,orden,visible)
        VALUES ($1,$2,$3,$4,COALESCE($5::integer,(SELECT COALESCE(MAX(orden),-1)+1 FROM imagenes)),$6)
        RETURNING *`, [data.titulo, data.descripcion ?? '', asset.secure_url, asset.public_id,
      data.orden ?? null, data.visible ?? false])
      return row
    },
    insertBatch(items: { data: ImageInput, asset: Asset }[]) {
      const rows = items.map(({ data, asset }, index) => ({
        titulo: data.titulo, descripcion: data.descripcion ?? '', visible: data.visible ?? false,
        url: asset.secure_url, public_id: asset.public_id, posicion: index + 1
      }))
      return db<ImageRow>(`
        WITH base AS (SELECT COALESCE(MAX(orden), -1) AS ultimo FROM imagenes),
        nuevas AS (
          INSERT INTO imagenes (titulo, descripcion, url, public_id, orden, visible)
          SELECT titulo, descripcion, url, public_id, ultimo + posicion, visible
          FROM jsonb_to_recordset($1::jsonb) AS lote(
            titulo text, descripcion text, visible boolean, url text, public_id text, posicion integer
          ) CROSS JOIN base ORDER BY posicion
          RETURNING *
        )
        SELECT * FROM nuevas ORDER BY orden`, [JSON.stringify(rows)])
    },
    // Una sola sentencia: bloquear en orden de id y escribir solo si existe el lote completo.
    reorder: (positions: Position[]) => db<Position>(`
      WITH cambios AS (
        SELECT * FROM jsonb_to_recordset($1::jsonb) AS c(id integer, orden integer)
      ), disponibles AS (
        SELECT i.id FROM imagenes i JOIN cambios c ON i.id = c.id
        WHERE NOT i.eliminando ORDER BY i.id FOR UPDATE OF i
      ), guardadas AS (
        UPDATE imagenes i SET orden = c.orden FROM cambios c
        WHERE i.id = c.id AND (SELECT count(*) FROM disponibles) = (SELECT count(*) FROM cambios)
        RETURNING i.id, i.orden
      )
      SELECT id, orden FROM guardadas ORDER BY orden`, [JSON.stringify(positions)]),
    async update(id: number, data: Partial<ImageInput>) {
      const [row] = await db<ImageRow>(`UPDATE imagenes SET titulo=COALESCE($2,titulo),
        descripcion=COALESCE($3,descripcion), orden=COALESCE($4,orden), visible=COALESCE($5,visible)
        WHERE id=$1 AND NOT eliminando RETURNING *`,
        [id, data.titulo ?? null, data.descripcion ?? null, data.orden ?? null, data.visible ?? null])
      return row
    },
    async markDeleting(id: number) {
      const [row] = await db<{ public_id: string }>(
        'UPDATE imagenes SET eliminando=true,visible=false WHERE id=$1 RETURNING public_id', [id])
      return row?.public_id
    },
    remove: (id: number) => db('DELETE FROM imagenes WHERE id=$1', [id])
  }
}

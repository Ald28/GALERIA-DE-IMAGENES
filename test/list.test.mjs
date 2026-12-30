import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { PGlite } from '@electric-sql/pglite'
import request from 'supertest'
import { createApp } from '../dist/app.js'
import { migrate } from './migrations.mjs'

test('paginación, búsqueda literal, fechas UTC y visibilidad', async t => {
  const pg = new PGlite()
  t.after(() => pg.close())
  await migrate(pg)
  await pg.exec("INSERT INTO administradores(usuario,password_hash) VALUES ('admin','fixture')")
  await pg.exec(`
    SET TIME ZONE 'America/Lima';
    INSERT INTO imagenes (titulo,descripcion,url,public_id,orden,visible,eliminando,created_at)
    VALUES ('Mar','Olas','a','a',4,true,false,'2026-01-03 00:00:00+00'),
           ('Sol','Mar azul','b','b',1,true,false,'2026-01-02 23:59:59.999+00'),
           ('Mar oculto','','c','c',2,false,false,'2026-01-02 12:00+00'),
           ('Mar pendiente','','d','d',3,false,true,'2026-01-02 12:00+00'),
           ('100%_','Cielo','e','e',0,true,false,'2026-01-02 00:00+00')
  `)
  const token = 'a'.repeat(64)
  await pg.query("INSERT INTO sesiones VALUES ($1,now()+interval '1 hour')",[createHash('sha256').update(token).digest('hex')])
  const api = request(createApp({
    origin:'http://localhost:5173', url:id=>id,
    query:async (sql,args)=>(await pg.query(sql,args)).rows
  }))
  const gallery = query => api.get('/api/imagenes').query(query)
  const admin = query => api.get('/api/admin/imagenes').set('Cookie','galeria='+token).query(query)
  const ids = async req => (await req.expect(200)).body.data.map(row => row.id)
  const first = (await gallery({}).expect(200)).body
  assert.deepEqual(first.paginacion,{pagina:1,limite:24,total:3,totalPaginas:1})
  assert.deepEqual(first.data.map(row=>row.id),[5,2,1])
  assert.deepEqual(await ids(gallery({limite:2,pagina:2})),[1])
  const empty = (await gallery({limite:2,pagina:3}).expect(200)).body
  assert.deepEqual(empty.data,[])
  assert.deepEqual(empty.paginacion,{pagina:3,limite:2,total:3,totalPaginas:2})
  assert.deepEqual(await ids(gallery({buscar:' MAR '})),[2,1])
  assert.deepEqual(await ids(gallery({buscar:'%_'})),[5])
  assert.deepEqual(await ids(gallery({desde:'2026-01-02',hasta:'2026-01-02'})),[5,2])
  const none = (await gallery({buscar:'oculto'}).expect(200)).body
  assert.equal(none.paginacion.total,0)
  assert.equal(none.paginacion.totalPaginas,0)
  assert.deepEqual(await ids(admin({estado:'ocultas',buscar:'mar',desde:'2026-01-02',limite:1})),[3])
  assert.deepEqual(await ids(admin({estado:'eliminando'})),[4])
  assert.deepEqual(await ids(admin({estado:'publicadas'})),[5,2,1])
  assert.deepEqual(await ids(admin({})),[5,2,3,4,1])
  for (const query of [{pagina:0},{limite:101},{limite:1.2},{buscar:'x'.repeat(151)},
    {estado:'ocultas'},{desde:'2026-02-30'},{desde:'2026-02-03',hasta:'2026-01-01'}])
    await gallery(query).expect(400)
  await admin({estado:'otro'}).expect(400)
  await api.get('/api/admin/imagenes?estado=ocultas').expect(401)
})

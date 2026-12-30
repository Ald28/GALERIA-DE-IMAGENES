import { createHash } from 'node:crypto'
import test from 'node:test'
import assert from 'node:assert/strict'
import request from 'supertest'
import { PGlite } from '@electric-sql/pglite'
import { migrations } from './migrations.mjs'
import { createApp } from '../dist/app.js'

test('ordenamiento atómico de imágenes visibles y ocultas', async t => {
  const pg = new PGlite()
  t.after(() => pg.close())
  await pg.exec(migrations[0].up)
  await pg.exec(migrations[1].up)
  await pg.exec(`INSERT INTO imagenes (titulo, url, public_id, orden, visible)
    VALUES ('A','a','a',5,true), ('B','b','b',5,true), ('C','c','c',7,false)`)
  await pg.exec(migrations[2].up)
  await pg.exec(migrations[3].up)
  await pg.exec("INSERT INTO administradores(usuario,password_hash) VALUES ('admin','fixture')")
  const origin = 'http://localhost:5173'
  const api = request(createApp({
    origin, query: async (sql, args) => (await pg.query(sql, args)).rows,
    url: (id,w) => id+'/'+w
  }))
  const path = '/api/admin/imagenes'
  const auth = {Origin:origin, Cookie:'galeria='+'b'.repeat(64)}
  await pg.query("INSERT INTO sesiones VALUES ($1, now()+interval '1 hour')",[createHash('sha256').update('b'.repeat(64)).digest('hex')])
  const reorder = imagenes => api.patch(path+'/orden').set(auth).send({imagenes})
  const list = async () => (await api.get(path).set(auth).expect(200)).body.data.map(({id,orden}) => [id,orden])
  assert.deepEqual(await list(), [[1,0],[2,1],[3,2]])
  await api.patch(path+'/orden').send({imagenes:[]}).expect(401)
  const first = {id:1,orden:1}
  const second = {id:2,orden:0}
  const result = await reorder([first,second]).expect(200)
  assert.deepEqual(result.body.data,[second,first])
  assert.deepEqual((await api.get('/api/imagenes')).body.data.map(p=>p.id),[2,1])
  for (const batch of [[],[first,first],[first,{id:2,orden:1}],[first,{id:1,orden:0}],[{id:1,orden:-1}]])
    await reorder(batch).expect(400)
  await reorder([{id:1,orden:9},{id:99,orden:10}]).expect(404)
  const conflict = await reorder([{id:1,orden:2},{id:2,orden:7}]).expect(409)
  assert.equal(conflict.body.code,'ORDER_CONFLICT')
  assert.deepEqual(await list(),[[2,0],[1,1],[3,2]])
  await reorder([{id:3,orden:0},{id:2,orden:2}]).expect(200)
  await pg.exec('UPDATE imagenes SET eliminando=true WHERE id=3')
  await reorder([{id:3,orden:1},{id:1,orden:0}]).expect(404)
  assert.deepEqual(await list(),[[3,0],[1,1],[2,2]])
  await pg.exec(migrations[2].down)
  await pg.exec('UPDATE imagenes SET orden=0')
})

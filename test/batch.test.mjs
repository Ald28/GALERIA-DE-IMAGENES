import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { PGlite } from '@electric-sql/pglite'
import request from 'supertest'
import sharp from 'sharp'
import { createApp } from '../dist/app.js'
import { migrate } from './migrations.mjs'

test('subida múltiple, metadatos, límites y limpieza ante fallos', async t => {
  const pg = new PGlite()
  t.after(() => pg.close())
  await migrate(pg)
  await pg.exec("INSERT INTO administradores(usuario,password_hash) VALUES ('admin','fixture')")
  const origin = 'http://localhost:5173'
  const token = 'a'.repeat(64)
  await pg.query("INSERT INTO sesiones VALUES ($1,now()+interval '1 hour')",[createHash('sha256').update(token).digest('hex')])
  const png = await sharp({create:{width:4,height:4,channels:3,background:'blue'}}).png().toBuffer()
  const assets = new Set()
  let uploads = 0
  let failAt = -1
  let failInsert = false
  const api = request(createApp({
    origin, url:id=>id,
    query: async (sql,args) => {
      if (failInsert && sql.includes('INSERT INTO imagenes')) throw Error('database')
      return (await pg.query(sql,args)).rows
    },
    upload:async () => {
      if (++uploads === failAt) throw Error('cloud')
      const public_id = 'foto'+uploads
      assets.add(public_id)
      return {public_id, secure_url:'https://example.org/'+public_id}
    },
    destroy:async id => { assets.delete(id) }
  }))
  const path = '/api/admin/imagenes/lote'
  const post = () => api.post(path).set({Origin:origin,Cookie:'galeria='+token})
  const attach = (req, data=png) => req.attach('imagenes',data,'foto.png')
  const pair = () => attach(attach(post()))
  await api.post(path).expect(401)
  await post().field('metadatos','[]').expect(400)
  await pair().field('metadatos','{').expect(400)
  await pair().field('metadatos','[{"titulo":"Solo"}]').expect(400)
  await attach(post()).field('metadatos','[{"titulo":" "}]').expect(400)
  const tooMany = post()
  for (let i=0;i<6;i++) attach(tooMany)
  await tooMany.expect(413)
  assert.equal(uploads,0)
  const photos = await pair().field('metadatos',JSON.stringify([
    {titulo:'Mar',visible:true,descripcion:'Azul'}, {titulo:'Sol'}
  ])).expect(201)
  assert.deepEqual(photos.body.data.map(p=>[p.titulo,p.orden,p.visible,p.descripcion]),
    [['Mar',0,true,'Azul'],['Sol',1,false,'']])
  const defaults = await pair().expect(201)
  assert.deepEqual(defaults.body.data.map(p=>[p.orden,p.visible]),[[2,false],[3,false]])
  assert.equal((await api.get('/api/imagenes')).body.paginacion.total,1)
  const saved = [...assets]
  const invalid = await attach(attach(post()),Buffer.from('mal')).expect(415)
  assert.deepEqual(invalid.body.fields,['imagenes.1'])
  assert.deepEqual([...assets],saved)
  failAt = uploads + 2
  await pair().expect(502)
  assert.deepEqual([...assets],saved)
  failInsert = true
  await pair().expect(500)
  assert.deepEqual([...assets],saved)
  assert.deepEqual((await pg.query('SELECT public_id FROM imagenes ORDER BY orden')).rows.map(p=>p.public_id),saved)
})

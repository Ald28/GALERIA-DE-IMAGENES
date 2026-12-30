import test from 'node:test'
import assert from 'node:assert/strict'
import { migrate, migrations } from './migrations.mjs'
import { PGlite } from '@electric-sql/pglite'
import bcrypt from 'bcryptjs'
import request from 'supertest'
import sharp from 'sharp'
import { createApp } from '../dist/app.js'

test('sesión y ciclo de vida de una imagen', async t => {
  const pg = new PGlite()
  t.after(() => pg.close())
  await migrate(pg)
  await pg.query('INSERT INTO administradores(usuario,password_hash) VALUES ($1,$2)', ['admin', bcrypt.hashSync('prueba',4)])
  let deleted
  const api = request(createApp({
    origin:'http://localhost:5173',
    query: async (sql,args) => (await pg.query(sql,args)).rows,
    upload: async () => ({public_id:'foto',secure_url:'https://example.org/foto'}),
    destroy: async id => { deleted = id },
    url: (id,w) => id+'/'+w
  }))
  const path = '/api/admin/imagenes'
  const list = () => api.get('/api/imagenes').expect(200)
  await api.post(path).expect(401)
  await api.post('/api/login').send({usuario:'admin',password:'mal'}).expect(401)
  const login = await api.post('/api/login').send({usuario:'admin',password:'prueba'}).expect(200)
  const auth = { Origin: 'http://localhost:5173', Cookie: login.headers['set-cookie'][0].split(';')[0] }
  const upload = data => api.post(path).set(auth).field('titulo','Mar').attach('imagen',data,'mar.png')
  await upload(Buffer.from('invalido')).expect(415)
  const png = await sharp({create:{width:5,height:5,channels:3,background:'blue'}}).png().toBuffer()
  const photo = await upload(png).expect(201)
  const item = path+'/'+photo.body.data.id
  assert.deepEqual((await list()).body.data,[])
  const created = photo.body.data.created_at
  assert.equal(new Date(created).toISOString(), created)
  assert.equal(photo.body.data.updated_at, created)
  await api.patch(item).set(auth).send({created_at:created}).expect(400)
  const edited = await api.patch(item).set(auth).send({visible:true,orden:3,titulo:'Sol'}).expect(200)
  assert.equal(edited.body.data.created_at, created)
  assert.ok(edited.body.data.updated_at > created)
  const same = await api.patch(item).set(auth).send({titulo:'Sol'}).expect(200)
  assert.equal(same.body.data.updated_at, edited.body.data.updated_at)
  const admin = await api.get(path).set(auth).expect(200)
  assert.deepEqual(admin.body.data, [edited.body.data])
  assert.deepEqual((await list()).body.data,[{id:1,titulo:'Sol',descripcion:'',orden:3,miniatura:'foto/400',ampliada:'foto/1600'}])
  await api.patch(item).set(auth).send({visible:false}).expect(200)
  assert.deepEqual((await list()).body.data,[])
  await api.delete(item).set(auth).expect(204)
  assert.equal(deleted,'foto')
  assert.deepEqual((await api.get(path).set(auth).expect(200)).body.data, [])
  await api.post('/api/admin/logout').set(auth).expect(204)
  await api.get(path).set(auth).expect(401)
})

test('la migración de fechas conserva imágenes anteriores y se puede revertir', async t => {
  const pg = new PGlite()
  t.after(() => pg.close())
  await pg.exec(migrations[0].up)
  await pg.exec("INSERT INTO imagenes(titulo,url,public_id,orden) VALUES ('Mar','url','foto',0)")
  await pg.exec(migrations[1].up)
  const read = async () => (await pg.query('SELECT * FROM imagenes')).rows[0]
  const row = await read()
  assert.ok(row.created_at instanceof Date)
  assert.deepEqual(row.created_at, row.updated_at)
  await pg.exec(migrations[1].down)
  const original = await read()
  assert.equal(original.titulo, 'Mar')
  assert.ok(!('created_at' in original) && !('updated_at' in original))
})

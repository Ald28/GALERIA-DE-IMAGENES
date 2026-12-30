import test from 'node:test'
import assert from 'node:assert/strict'
import { migrate } from './migrations.mjs'
import { PGlite } from '@electric-sql/pglite'
import bcrypt from 'bcryptjs'
import request from 'supertest'
import { seedAdmin } from '../dist/seeder/admin.js'
import { createApp } from '../dist/app.js'

const origin = 'http://localhost:5173'
const credentials = { usuario: 'admin', password: 'prueba' }
const me = '/api/admin/me'
const logout = '/api/admin/logout'

test('la sesión persiste al reiniciar la API y se revoca al salir o caducar', async t => {
  const pg = new PGlite()
  t.after(() => pg.close())
  await migrate(pg)
  const deps = {
    origin,
    query: async (sql,args) => (await pg.query(sql,args)).rows
  }
  assert.equal(await seedAdmin(deps.query,'admin',bcrypt.hashSync(credentials.password,4)), true)
  assert.equal(await seedAdmin(deps.query,'otro',bcrypt.hashSync('otra',4)), false)
  assert.equal(await seedAdmin(deps.query,'admin'), false)
  const browser = request.agent(createApp(deps))
  await browser.get(me).expect(401)
  const login = await browser.post('/api/login').set('Origin',origin).send(credentials)
    .expect('Access-Control-Allow-Origin',origin).expect('Access-Control-Allow-Credentials','true').expect(200)
  const header = login.headers['set-cookie'][0]
  assert.match(header,/HttpOnly/)
  assert.match(header,/SameSite=Lax/)
  assert.match(header,/Expires=/)
  assert.deepEqual(Object.keys(login.body.data).sort(), ['usuario','vence'])
  assert.equal(login.body.data.usuario,'admin')
  const session = await browser.get(me).expect(200)
  assert.deepEqual(session.body.data,login.body.data)
  const cookie = header.split(';')[0]
  const api = request(createApp(deps))
  await api.get(me).set('Cookie',cookie).expect(200)
  await api.post(logout).set('Cookie',cookie).expect(403)
  await api.post(logout).set('Cookie',cookie).set('Origin','https://otro.example').expect(403)
  await api.delete('/api/admin/imagenes/1').set('Cookie',cookie).set('Origin','null').expect(403)
  const result = await browser.post(logout).set('Origin',origin).expect(204)
  assert.match(result.headers['set-cookie'][0],/1970/)
  await api.get(me).set('Cookie',cookie).expect(401)
  await browser.post('/api/login').set('Origin',origin).send(credentials).expect(200)
  await pg.exec("UPDATE sesiones SET vence=now()-interval '1 second'")
  const expired = await browser.get(me).expect(401)
  assert.equal(expired.body.code,'INVALID_SESSION')
  assert.match(expired.headers['set-cookie'][0],/1970/)
})

test('el frontend HTTPS recibe una cookie segura y el login rechaza otros orígenes', async () => {
  const origin = 'https://galeria.example'
  const api = request(createApp({
    origin,
    query: async () => [{usuario:'admin',password_hash:bcrypt.hashSync('prueba',4),vence:new Date(Date.now()+3600000)}]
  }))
  await api.post('/api/login').set('Origin','https://otro.example').send(credentials).expect(403)
  const login = await api.post('/api/login').set('Origin',origin).send(credentials).expect(200)
  const header = login.headers['set-cookie'][0]
  assert.match(header,/^__Host-galeria=/)
  assert.match(header,/; Secure/)
  assert.match(header,/SameSite=None/)
  assert.doesNotMatch(header,/Domain=/)
})

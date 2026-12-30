import test from 'node:test'
import assert from 'node:assert/strict'
import request from 'supertest'
import bcrypt from 'bcryptjs'
import sharp from 'sharp'
import { createApp } from '../dist/app.js'

const path = '/api/admin/imagenes'
const auth = { Origin: 'http://localhost:5173', Cookie: 'galeria=' + 'a'.repeat(64) }
const api = overrides => request(createApp({
  origin: 'http://localhost:5173',
  query: async () => [{ public_id: 'foto', usuario:'admin', password_hash:bcrypt.hashSync('test', 4) }],
  upload: async () => ({ public_id: 'foto', secure_url: 'https://example.org/foto' }),
  destroy: async () => {},
  url: () => 'https://example.org/foto',
  ...overrides
}))

async function check(req, status, code) {
  const { body } = await req.expect(status).expect('Content-Type', /json/)
  assert.equal(body.success, false)
  assert.equal(body.code, code)
  assert.ok(body.message.length)
  assert.doesNotMatch(JSON.stringify(body), /secreto|stack|INSERT INTO/)
  return body
}

test('rutas, autenticación y validación de solicitudes', async () => {
  const client = api()
  await check(client.get('/api/desconocida'), 404, 'ROUTE_NOT_FOUND')
  await check(client.get(path), 401, 'INVALID_SESSION')
  await check(client.post('/api/login').type('json').send('{'), 400, 'INVALID_JSON')
  const result = await check(client.post('/api/login').send({ usuario: 'admin' }), 400, 'VALIDATION_ERROR')
  assert.deepEqual(result.fields, ['password'])
  const invalidId = await check(client.delete(path+'/abc').set(auth), 400, 'VALIDATION_ERROR')
  assert.deepEqual(invalidId.fields, ['id'])
  await check(api({query:async sql => sql.includes('sesiones') ? [{}] : []}).delete(path+'/1').set(auth), 404, 'IMAGE_NOT_FOUND')
  await check(client.patch(path+'/1').set(auth).send({}), 400, 'EMPTY_UPDATE')
  await check(client.post('/api/login').send({ password: 'x'.repeat(22000) }), 413, 'PAYLOAD_TOO_LARGE')
})

test('límite de intentos devuelve JSON', async () => {
  const client = api()
  const login = () => client.post('/api/login').send({ usuario:'admin', password:'mal' })
  for (let i=0; i<10; i++) await check(login(), 401, 'INVALID_CREDENTIALS')
  await check(login(), 429, 'LOGIN_RATE_LIMIT')
})

test('errores de archivos y formularios', async () => {
  const client = api()
  const post = () => client.post(path).set(auth)
  await check(post().send({}), 415, 'MULTIPART_REQUIRED')
  await check(post().field('titulo','Mar'), 400, 'IMAGE_REQUIRED')
  await check(post().attach('otro',Buffer.from('x'),'x.jpg'), 400, 'INVALID_UPLOAD')
  await check(post().attach('imagen',Buffer.alloc(10*1024**2+1),'x.jpg'), 413, 'IMAGE_TOO_LARGE')
})

test('fallos externos y limpieza tras un error de inserción', async () => {
  const fail = async () => { throw new Error('secreto') }
  const png = await sharp({ create: { width: 2, height: 2, channels: 3, background: 'red' } }).png().toBuffer()
  const upload = client => client.post(path).set(auth).field('titulo','Mar').attach('imagen',png,'mar.png')
  await check(upload(api({upload:fail})), 502, 'UPLOAD_FAILED')
  const forbidden = async () => { throw { http_code: 403, message: 'secreto' } }
  await check(upload(api({upload:forbidden})), 502, 'CLOUDINARY_UPLOAD_FORBIDDEN')
  await check(api({destroy:fail}).delete(path+'/1').set(auth), 502, 'DELETE_FAILED')
  let removed
  await check(upload(api({
    query: async sql => sql.includes('INSERT INTO') ? fail() : [{}],
    destroy: async id => { removed = id }
  })), 500, 'DATABASE_ERROR')
  assert.equal(removed, 'foto')
  const query = async () => { throw Object.assign(new Error('secreto'), {code:'ECONNREFUSED'}) }
  await check(api({query}).get('/api/health'), 503, 'DATABASE_UNAVAILABLE')
  await check(api({url: () => { throw Error('secreto') }}).get('/api/imagenes'), 500, 'INTERNAL_ERROR')
})

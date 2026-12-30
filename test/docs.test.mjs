import test from 'node:test'
import assert from 'node:assert/strict'
import request from 'supertest'
import Parser from '@apidevtools/swagger-parser'
import bcrypt from 'bcryptjs'
import { swaggerSpec } from '../dist/docs/swagger.js'
import { createApp } from '../dist/app.js'

const deps = { origin:'http://localhost:5173', docsPort:3000 }
const headers = { Host: 'localhost:3000', Origin:'http://localhost:3000' }

test('Swagger sirve recursos y una especificación válida con las 11 operaciones', async () => {
  const api = request(createApp(deps))
  await api.get('/api/docs/').expect(200,/swagger-ui-bundle/)
  await api.get('/api/docs/swagger-ui-bundle.js').expect(200)
  await api.get('/api/docs/swagger-ui-init.js').expect(200,/admin\/imagenes/)
  await api.get('/api/openapi.json').expect(404)
  const body = structuredClone(swaggerSpec)
  assert.equal(Object.values(body.paths).flatMap(path => Object.keys(path).filter(key => key !== 'parameters')).length,11)
  await Parser.validate(body)
})

test('la sesión desde Swagger funciona únicamente con el origen local previsto', async () => {
  const hash = bcrypt.hashSync('prueba',4)
  const api = request.agent(createApp({...deps,query:async () => [
    {usuario:'admin',password_hash:hash,vence:new Date(Date.now()+60000)}
  ]}))
  await api.post('/api/login').set(headers).send({usuario:'admin',password:'prueba'}).expect(200)
  await api.get('/api/admin/me').set(headers).expect(200)
  await api.post('/api/admin/logout').set({...headers,Origin:'http://localhost:9999'}).expect(403)
  await api.post('/api/admin/logout').set(headers).expect(204)
  const hidden = request(createApp({origin:deps.origin}))
  await hidden.get('/api/docs/').expect(404)
  await hidden.get('/api/openapi.json').expect(404)
  await hidden.post('/api/login').set(headers).send({}).expect(403)
})

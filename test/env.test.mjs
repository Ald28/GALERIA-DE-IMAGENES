import test from 'node:test'
import assert from 'node:assert/strict'
import bcrypt from 'bcryptjs'
import { parseEnv } from '../dist/config/env.schema.js'

const valid = {
  FRONTEND_URL: 'http://localhost:5173/',
  DATABASE_URL: 'postgresql://user:pass@db.example.com/gallery?sslmode=require',
  ADMIN_USER: 'admin',
  ADMIN_HASH: bcrypt.hashSync('test', 4),
  CLOUDINARY_CLOUD_NAME: 'gallery',
  CLOUDINARY_API_KEY: '123',
  CLOUDINARY_API_SECRET: 'test-secret'
}

test('normaliza el origen y usa el puerto configurado o 3000', () => {
  assert.equal(parseEnv(valid).PORT, 3000)
  assert.equal(parseEnv(valid).FRONTEND_URL, 'http://localhost:5173')
  assert.equal(parseEnv({ ...valid, PORT: '10000' }).PORT, 10000)
})

test('rechaza puertos, orígenes y conexiones inválidas', () => {
  for (const PORT of ['0', '65536', '3.5', 'abc', ''])
    assert.throws(() => parseEnv({ ...valid, PORT }), /PORT/)
  for (const FRONTEND_URL of ['file:///demo', 'https://example.org/admin', 'texto'])
    assert.throws(() => parseEnv({ ...valid, FRONTEND_URL }), /FRONTEND_URL/)
  for (const DATABASE_URL of ['https://db/gallery', 'postgres://db', 'texto'])
    assert.throws(() => parseEnv({ ...valid, DATABASE_URL }), /DATABASE_URL/)
})

test('informa todos los errores sin incluir secretos', () => {
  assert.throws(() => parseEnv({
    ...valid, ADMIN_HASH: 'private-password', DATABASE_URL: 'private-url',
    CLOUDINARY_API_KEY: '  ', ADMIN_USER: undefined
  }), error => {
    for (const key of ['ADMIN_HASH', 'DATABASE_URL', 'CLOUDINARY_API_KEY', 'ADMIN_USER'])
      assert.ok(error.message.includes(key))
    assert.doesNotMatch(error.message, /private-password|private-url|test-secret/)
    return true
  })
})

import bcrypt from 'bcryptjs'
import { Writable } from 'node:stream'
import { createInterface } from 'node:readline/promises'
const prompt = createInterface({
  input: process.stdin, terminal: true,
  output: new Writable({ write(_data, _enc, done) { done() } })
})
process.stdout.write('Contraseña del administrador (entrada oculta): ')
const password = await prompt.question('')
prompt.close()
console.log()
if (password.length < 12 || Buffer.byteLength(password) > 72) {
  throw new Error('Usa al menos 12 caracteres y máximo 72 bytes')
}
console.log('ADMIN_HASH=' + await bcrypt.hash(password, 12))

import { readdirSync, readFileSync } from 'node:fs'

export const migrations = readdirSync('migrations').filter(name => name.endsWith('.sql')).sort().map(name => {
  const [up, down] = readFileSync('migrations/' + name, 'utf8').split('-- Down Migration')
  return { up, down }
})

export async function migrate(pg) {
  for (const { up } of migrations) await pg.exec(up)
}

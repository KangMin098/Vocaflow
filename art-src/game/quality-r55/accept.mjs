// art-src/game/quality-r55/accept.mjs
// Read-only comparison. Run from graphics checkout with an optional application root.
import { createHash } from 'node:crypto'
import { readFileSync, existsSync } from 'node:fs'
import { resolve } from 'node:path'
const manifest = JSON.parse(readFileSync(new URL('./dependencies.json', import.meta.url), 'utf8'))
const root = resolve(process.argv[2] || '.')
let failed = 0
for (const [group, entries] of Object.entries(manifest.groups)) {
  let same = 0
  for (const {path, sha256} of entries) {
    const target = resolve(root, path)
    if (!existsSync(target)) {
      console.error('Missing', path)
      continue
    }
    const bytes = readFileSync(target)
    const data = /\.(ts|tsx|css|json|mjs|cjs)$/.test(path) ? bytes.toString('utf8').replaceAll('\r\n','\n') : bytes
    if (createHash('sha256').update(data).digest('hex') === sha256) same++
    else console.error('Different', path)
  }
  failed += entries.length - same
  console.log(group, same, '/', entries.length)
}
if (failed) process.exitCode = 1

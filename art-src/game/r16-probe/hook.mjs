import { registerHooks } from 'node:module'
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath, pathToFileURL } from 'node:url'
const SRC = process.env.SRC
const tryFile = p => [p, p + '.ts', p + '.tsx', p + '/index.ts'].find(f => { try { return fs.statSync(f).isFile() } catch { return false } })
registerHooks({ resolve(s, c, n) {
  let p = null
  if (s.startsWith('@/')) p = tryFile(path.join(SRC, s.slice(2)))
  else if (s.startsWith('.') && c.parentURL?.startsWith('file:')) p = tryFile(path.resolve(path.dirname(fileURLToPath(c.parentURL)), s))
  if (p) return { url: pathToFileURL(p).href, shortCircuit: true, format: p.endsWith('.json') ? 'json' : undefined, importAttributes: p.endsWith('.json') ? { type: 'json' } : {} }
  if (!s.startsWith('node:') && !s.startsWith('file:') && !s.startsWith('.')) { try { return n(s, c) } catch { return { url: 'data:text/javascript,export default {}', shortCircuit: true } } }
  return n(s, c)
} })

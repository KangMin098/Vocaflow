// output/claude-team/flashcard-difficult-recall/harness/build.mjs
import { createRequire } from 'node:module'
import { execFileSync } from 'node:child_process'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import fs from 'node:fs'
const here = path.dirname(fileURLToPath(import.meta.url))
const web = path.resolve(here, '../../../../apps/web')
const { build } = createRequire(path.join(web, 'package.json'))(path.resolve(web, '../../node_modules/.pnpm/esbuild@0.28.1/node_modules/esbuild'))
fs.mkdirSync(path.join(here, 'dist'), { recursive: true })
await build({
  entryPoints: [path.join(here, 'entry.tsx')], bundle: true, outfile: path.join(here, 'dist/app.js'),
  format: 'esm', jsx: 'automatic', define: { 'process.env.NODE_ENV': '"development"' },
  nodePaths: [path.join(web, 'node_modules')],
  alias: { '@/lib/scores/record-score': path.join(here, 'doubles/record-score.ts'), 'next/link': path.join(here, 'doubles/next-link.tsx'), '@': path.join(web, 'src') },
})
const cfg = path.join(here, 'tw.config.cjs')
fs.writeFileSync(cfg, `const base = require(${JSON.stringify(path.join(web, 'tailwind.config.ts'))});\nmodule.exports = { ...(base.default ?? base), content: [${JSON.stringify(path.join(web, 'src/components/flashcard/*.tsx').replaceAll(path.sep, '/'))}, ${JSON.stringify(path.join(web, 'src/components/recommend/*.tsx').replaceAll(path.sep, '/'))}] };\n`)
const tokens = path.resolve(web, '../../packages/design-tokens/src').split(path.sep).join('/')
const css = path.join(here, 'dist/globals.input.css')
fs.writeFileSync(css, fs.readFileSync(path.join(web, 'src/app/globals.css'), 'utf8').replaceAll('@vocaflow/design-tokens/', tokens + '/'))
execFileSync(process.execPath, [path.join(web, 'node_modules/tailwindcss/lib/cli.js'), '-c', cfg, '-i', css, '-o', path.join(here, 'dist/app.css')], { cwd: web, stdio: 'inherit' })
fs.writeFileSync(path.join(here, 'dist/index.html'), '<!doctype html><html lang="ko"><head><meta charset="utf-8"><link rel="stylesheet" href="app.css"></head><body><div id="root"></div><script type="module" src="app.js"></script></body></html>')

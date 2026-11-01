// output/claude-team/dishup-reviewed-evidence/build.mjs
// Bundles the receipt generator (node) and the PC fixture (browser) from real sources; Tailwind from the app config.
import { createRequire } from 'node:module'
import { execFileSync } from 'node:child_process'
import { writeFileSync, mkdirSync, readFileSync } from 'node:fs'
import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const web = resolve(here, '../../../apps/web')
const req = createRequire(resolve(web, 'package.json'))
const esbuild = createRequire(import.meta.url)(resolve(here, '../../../node_modules/.pnpm/esbuild@0.28.1/node_modules/esbuild'))
const empty = resolve(here, 'empty.js')
writeFileSync(empty, 'export {}\n')
const dist = resolve(here, 'dist')
mkdirSync(dist, { recursive: true })
const alias = { '@': resolve(web, 'src'), 'server-only': empty }

await esbuild.build({ entryPoints: [resolve(here, 'gen-receipts.ts')], bundle: true, platform: 'node', format: 'cjs', outfile: resolve(dist, 'gen-receipts.cjs'), alias })
execFileSync(process.execPath, [resolve(dist, 'gen-receipts.cjs'), resolve(here, 'public-input.exact.json'), resolve(here, 'receipts.json')], { stdio: 'inherit' })

await esbuild.build({
  entryPoints: [resolve(here, 'entry.tsx')], bundle: true, platform: 'browser', format: 'esm', jsx: 'automatic', outfile: resolve(dist, 'app.js'),
  alias, plugins: [{ name: 'actions-double', setup(b) { b.onResolve({ filter: /dcp-actions$/ }, () => ({ path: resolve(here, 'actions-double.js') })) } }], nodePaths: [resolve(web, 'node_modules')], define: { 'process.env.NODE_ENV': '"development"' }, banner: { js: 'globalThis.process ??= { env: { NODE_ENV: "development" } };' }, loader: { '.json': 'json' },
})
const tokens = resolve(here, '../../../packages/design-tokens/src').split('\\').join('/')
const css = readFileSync(resolve(web, 'src/app/globals.css'), 'utf8').replaceAll("'@vocaflow/design-tokens/", `'${tokens}/`)
writeFileSync(resolve(dist, 'globals.fixture.css'), css)
execFileSync(process.execPath, [req.resolve('tailwindcss/lib/cli.js'), '-c', resolve(web, 'tailwind.config.ts'), '-i', resolve(dist, 'globals.fixture.css'), '-o', resolve(dist, 'app.css')], { cwd: web, stdio: 'inherit' })
writeFileSync(resolve(dist, 'index.html'), '<!doctype html><html lang="ko"><head><meta charset="utf-8"><link rel="stylesheet" href="app.css"></head><body><div id="root"></div><script type="module" src="app.js"></script></body></html>')

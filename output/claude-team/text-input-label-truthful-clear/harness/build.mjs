// output/claude-team/text-input-label-truthful-clear/harness/build.mjs
// 하네스 번들(esbuild) + Tailwind CSS(실제 globals.css · 토큰). 대역은 alias 로만 끼운다.
import { createRequire } from 'node:module'
import { execFileSync } from 'node:child_process'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import fs from 'node:fs'
const here = path.dirname(fileURLToPath(import.meta.url))
const web = path.resolve(here, '../../../../apps/web')
const src = process.env.HARNESS_SRC ? path.resolve(process.env.HARNESS_SRC) : path.join(web, 'src')
const distName = process.env.HARNESS_DIST ?? 'dist'
const { build } = createRequire(path.join(web, 'package.json'))(path.resolve(web, '../../node_modules/.pnpm/esbuild@0.28.1/node_modules/esbuild'))
fs.mkdirSync(path.join(here, distName), { recursive: true })
await build({
  entryPoints: [path.join(here, 'entry.tsx')], bundle: true, outfile: path.join(here, distName, 'app.js'),
  format: 'esm', jsx: 'automatic', define: { 'process.env.NODE_ENV': '"development"', 'process.env.NEXT_PUBLIC_SUPABASE_URL': '"http://127.0.0.1:9"', 'process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY': '"double"' },
  nodePaths: [path.join(web, 'node_modules')], logLevel: 'warning',
  loader: { '.css': 'empty' },
  alias: {
    '@/lib/supabase/client': path.join(here, 'doubles/supabase-client.ts'),
    'next/link': path.join(here, 'doubles/next-link.tsx'),
    'server-only': path.join(web, 'src/test/server-only-stub.ts'),
    'next/navigation': path.join(here, 'doubles/next-navigation.ts'),
    '@': src,
  },
})
const cfg = path.join(here, 'tw.config.cjs')
const glob = (p) => JSON.stringify(path.join(web, p).replaceAll(path.sep, '/'))
fs.writeFileSync(cfg, `const base = require(${JSON.stringify(path.join(web, 'tailwind.config.ts'))});\nmodule.exports = { ...(base.default ?? base), content: [${JSON.stringify(path.join(src, 'components/**/*.tsx').replaceAll(path.sep, '/'))}, ${JSON.stringify(path.join(src, 'app/(main)/text/new/*.tsx').replaceAll(path.sep, '/'))}] };\n`)
const tokens = path.resolve(web, '../../packages/design-tokens/src').split(path.sep).join('/')
const css = path.join(here, distName, 'globals.input.css')
fs.writeFileSync(css, fs.readFileSync(path.join(web, 'src/app/globals.css'), 'utf8').replaceAll('@vocaflow/design-tokens/', tokens + '/'))
execFileSync(process.execPath, [path.join(web, 'node_modules/tailwindcss/lib/cli.js'), '-c', cfg, '-i', css, '-o', path.join(here, distName, 'app.css')], { cwd: web, stdio: 'inherit' })
fs.writeFileSync(path.join(here, distName, 'index.html'), '<!doctype html><html lang="ko"><head><meta charset="utf-8"><link rel="stylesheet" href="app.css"></head><body><div id="root"></div><script type="module" src="app.js"></script></body></html>')

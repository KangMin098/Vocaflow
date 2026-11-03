// output/claude-team/reader-chapter-key-guard/harness/build.mjs
// node build.mjs [--src <apps/web/src 경로>] [--out <폴더 이름>] — 하네스 번들(esbuild) + Tailwind CSS(앱 설정 그대로).
// --src 로 기준 커밋(ef7f79cec) 소스를 넘기면 같은 하네스로 기준 동작을 재현한다.
import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
const here = dirname(fileURLToPath(import.meta.url))
const root = resolve(here, '../../../..')
const web = resolve(root, 'apps/web')
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d }
const src = resolve(arg('--src', resolve(web, 'src')))
const out = resolve(here, arg('--out', 'dist'))
const req = createRequire(resolve(root, 'node_modules/.pnpm/esbuild@0.28.1/node_modules/esbuild/package.json'))
const esbuild = req('esbuild')
const stub = resolve(here, 'stubs.tsx')
const slash = (p) => p.split(String.fromCharCode(92)).join('/')
const alias = { 'server-only': stub, '@/lib/library/reader-queries': stub, '@/lib/library/chapter-words-queries': stub, '@/lib/supabase/client': stub, 'next/link': stub, 'next/navigation': stub }
mkdirSync(out, { recursive: true })
await esbuild.build({
  entryPoints: [resolve(here, 'entry.tsx')], bundle: true, outfile: resolve(out, 'app.js'), jsx: 'automatic', format: 'iife',
  define: { 'process.env.NODE_ENV': '"development"' }, banner: { js: 'window.process = window.process || { env: {} }; window.__pub = ' + JSON.stringify('file:///' + slash(resolve(web, 'public'))) + ';' }, nodePaths: [resolve(web, 'node_modules')], logLevel: 'warning',
  loader: { '.module.css': 'local-css' },
  plugins: [{ name: 'alias', setup(b) {
    b.onResolve({ filter: /.*/ }, (a) => (alias[a.path] ? { path: alias[a.path] } : a.path.startsWith('@/') ? b.resolve('./' + a.path.slice(2), { resolveDir: src, kind: a.kind }) : undefined))
  } }],
})
const pkg = slash(resolve(root, 'packages/design-tokens/src'))
writeFileSync(resolve(out, 'input.css'), readFileSync(resolve(web, 'src/app/globals.css'), 'utf8').replace(/@import ['"]@vocaflow\/design-tokens\/([^'"]+)['"]/g, (_m, p) => `@import '${pkg}/${p}'`))
const content = [slash(resolve(src, 'components/library')) + '/**/*.tsx', slash(resolve(src, 'components/ui')) + '/**/*.{ts,tsx}', slash(resolve(here, 'entry.tsx'))].join(',')
execFileSync(process.execPath, [resolve(web, 'node_modules/tailwindcss/lib/cli.js'), '-c', resolve(web, 'tailwind.config.ts'), '-i', resolve(out, 'input.css'), '-o', resolve(out, 'tw.css'), '--content', content], { cwd: web, stdio: 'inherit' })
writeFileSync(resolve(out, 'index.html'), readFileSync(resolve(here, 'index.html'), 'utf8'))

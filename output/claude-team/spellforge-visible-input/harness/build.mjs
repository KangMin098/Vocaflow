// output/claude-team/spellforge-visible-input/harness/build.mjs
// node build.mjs — 하네스 번들(esbuild) + Tailwind CSS(앱 설정 그대로)
import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
const here = dirname(fileURLToPath(import.meta.url))
const root = resolve(here, '../../../..')
const web = resolve(root, 'apps/web')
const SKIP_CSS = process.argv[3] === 'nocss'
const req = createRequire(resolve(root, 'node_modules/.pnpm/esbuild@0.28.1/node_modules/esbuild/package.json'))
const esbuild = req('esbuild')
const stub = resolve(here, 'stubs.tsx')
const alias = { 'server-only': stub, '@/lib/scores/record-score': stub, 'next/navigation': stub, 'next/link': stub, '@/lib/supabase/client': stub, '@/lib/analytics/client': stub }
await esbuild.build({
  entryPoints: [resolve(here, 'entry.tsx')], bundle: true, outfile: resolve(here, 'dist/' + (process.argv[2] ?? 'app') + '.js'), jsx: 'automatic', format: 'iife',
  define: { 'process.env.NODE_ENV': '"development"' }, nodePaths: [resolve(web, 'node_modules')], logLevel: 'warning',
  plugins: [{ name: 'alias', setup(b) {
    b.onResolve({ filter: /.*/ }, (a) => (alias[a.path] ? { path: alias[a.path] } : a.path.startsWith('@/') ? b.resolve('./' + a.path.slice(2), { resolveDir: resolve(web, 'src'), kind: a.kind }) : undefined))
  } }],
})
// 워크스페이스 패키지 경로를 절대 경로로(앱의 postcss 해석 대신)
const pkg = resolve(root, 'packages/design-tokens/src').split('\\').join('/')
if (!SKIP_CSS) mkdirSync(resolve(here, 'dist'), { recursive: true })
if (!SKIP_CSS) writeFileSync(resolve(here, 'dist/input.css'), readFileSync(resolve(web, 'src/app/globals.css'), 'utf8').replace(/@import ['"]@vocaflow\/design-tokens\/([^'"]+)['"]/g, (_m, p) => `@import '${pkg}/${p}'`))
if (!SKIP_CSS) execFileSync(process.execPath, [resolve(web, 'node_modules/tailwindcss/lib/cli.js'), '-c', resolve(web, 'tailwind.config.ts'), '-i', resolve(here, 'dist/input.css'), '-o', resolve(here, 'dist/app.css')], { cwd: web, stdio: 'inherit' })

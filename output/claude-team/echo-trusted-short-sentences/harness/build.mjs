// output/claude-team/echo-trusted-short-sentences/harness/build.mjs
// node build.mjs — 하네스 번들(esbuild) + Tailwind CSS(앱 설정 그대로)
import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
const here = dirname(fileURLToPath(import.meta.url))
const root = resolve(here, '../../../..')
const web = resolve(root, 'apps/web')
const req = createRequire(resolve(root, 'node_modules/.pnpm/esbuild@0.28.1/node_modules/esbuild/package.json'))
const esbuild = req('esbuild')
const stub = resolve(here, 'stubs.tsx')
const alias = {
  '@/lib/echo/audio-recorder': stub, '@/lib/echo/piper-tts': stub, '@/lib/workspace/speech-recognition': stub, '@/lib/echo/save-attempt': stub, '@/lib/echo/record-sound': stub, 'next/navigation': stub, 'next/link': stub, '@/lib/supabase/client': stub, '@/lib/analytics/client': stub }
await esbuild.build({
  entryPoints: [resolve(here, 'entry.tsx')], bundle: true, outfile: resolve(here, 'dist/app.js'), jsx: 'automatic', format: 'iife',
  define: { 'process.env.NODE_ENV': '"development"' }, nodePaths: [resolve(web, 'node_modules')], logLevel: 'warning',
  plugins: [{ name: 'alias', setup(b) {
    b.onResolve({ filter: /.*/ }, (a) => (alias[a.path] ? { path: alias[a.path] } : a.path.startsWith('@/') ? b.resolve('./' + a.path.slice(2), { resolveDir: resolve(web, 'src'), kind: a.kind }) : undefined))
  } }],
})
// 워크스페이스 패키지 경로를 절대 경로로(앱의 postcss 해석 대신)
const pkg = resolve(root, 'packages/design-tokens/src').split('\\').join('/')
mkdirSync(resolve(here, 'dist'), { recursive: true })
writeFileSync(resolve(here, 'dist/input.css'), readFileSync(resolve(web, 'src/app/globals.css'), 'utf8').replace(/@import ['"]@vocaflow\/design-tokens\/([^'"]+)['"]/g, (_m, p) => `@import '${pkg}/${p}'`))
execFileSync(process.execPath, [resolve(web, 'node_modules/tailwindcss/lib/cli.js'), '-c', resolve(web, 'tailwind.config.ts'), '-i', resolve(here, 'dist/input.css'), '-o', resolve(here, 'dist/app.css')], { cwd: web, stdio: 'inherit' })

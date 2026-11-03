// T-0490 R2 UI proof build — bundles the worktree's CURRENT source (8f1c2711) without junctions; node_modules from main-serving.
import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
const here = dirname(fileURLToPath(import.meta.url))
const repo = 'D:/workspace/vocaflow-vocab-preview-retry'
const src = resolve(repo, 'apps/web/src')
const nm = 'D:/workspace/Vocaflow-main-serving'
const esbuild = createRequire(resolve(nm, 'node_modules/.pnpm/esbuild@0.28.1/node_modules/esbuild/package.json'))('esbuild')
const out = resolve(here, 'dist'); mkdirSync(out, { recursive: true })
const stub = resolve(here, 'stubs.tsx')
const slash = (p) => p.split(String.fromCharCode(92)).join('/')
const alias = { 'server-only': stub, '@/lib/supabase/client': stub, 'next/link': stub, 'next/navigation': stub, '@/components/game/CourseLauncher': stub }
await esbuild.build({
  entryPoints: [resolve(here, 'entry.tsx')], bundle: true, outfile: resolve(out, 'app.js'), jsx: 'automatic', format: 'iife',
  define: { 'process.env.NODE_ENV': '"development"' }, banner: { js: 'window.process = window.process || { env: {} };' },
  nodePaths: [resolve(nm, 'apps/web/node_modules'), resolve(nm, 'node_modules')], logLevel: 'warning', loader: { '.module.css': 'local-css' },
  plugins: [{ name: 'alias', setup(b) { b.onResolve({ filter: /.*/ }, (a) => (alias[a.path] ? { path: alias[a.path] } : a.path.startsWith('@/') ? b.resolve('./' + a.path.slice(2), { resolveDir: src, kind: a.kind }) : undefined)) } }],
})
const pkg = slash(resolve(repo, 'packages/design-tokens/src'))
writeFileSync(resolve(out, 'input.css'), readFileSync(resolve(src, 'app/globals.css'), 'utf8').replace(/@import ['"]@vocaflow\/design-tokens\/([^'"]+)['"]/g, (_m, p) => `@import '${pkg}/${p}'`))
const content = [slash(resolve(src, 'components/library/vocab')) + '/**/*.tsx', slash(resolve(src, 'components/ui')) + '/**/*.{ts,tsx}', slash(resolve(here, 'entry.tsx'))].join(',')
execFileSync(process.execPath, [resolve(nm, 'apps/web/node_modules/tailwindcss/lib/cli.js'), '-c', resolve(repo, 'apps/web/tailwind.config.ts'), '-i', resolve(out, 'input.css'), '-o', resolve(out, 'tw.css'), '--content', content], { cwd: resolve(nm, 'apps/web'), stdio: 'inherit' })
writeFileSync(resolve(out, 'index.html'), '<!doctype html>\n<html lang="ko"><head><meta charset="utf-8"><title>T-0490 r2 ui</title><link rel="stylesheet" href="tw.css"></head>\n<body><div id="root"></div><script src="app.js"></script></body></html>\n')

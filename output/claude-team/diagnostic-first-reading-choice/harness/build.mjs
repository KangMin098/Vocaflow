// output/claude-team/diagnostic-first-reading-choice/harness/build.mjs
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
  alias: {
    '@/lib/supabase/client': path.join(here, 'doubles/supabase-client.ts'),
    '@/app/(main)/library/vocab/actions': path.join(here, 'doubles/vocab-actions.ts'),
    '@/components/ui/Toast': path.join(here, 'doubles/toast.tsx'),
    'next/navigation': path.join(here, 'doubles/next-navigation.ts'),
    'next/link': path.join(here, 'doubles/next-link.tsx'),
    // --baseline: 기준 커밋(1e18fb170)의 진단 파일로 같은 하네스를 빌드한다
    ...(process.argv.includes('--baseline') ? { '@/components/diagnostic/DiagnosticClient': path.join(here, 'baseline-src/DiagnosticClient.tsx') } : {}),
    '@': path.join(web, 'src'),
  },
})
const cfg = path.join(here, 'tw.config.cjs')
fs.writeFileSync(cfg, `const base = require(${JSON.stringify(path.join(web, 'tailwind.config.ts'))});\nmodule.exports = { ...(base.default ?? base), content: [${JSON.stringify(path.join(web, 'src/components/diagnostic/*.tsx').replaceAll(path.sep, '/'))}, ${JSON.stringify(path.join(web, 'src/components/ui/press/*.tsx').replaceAll(path.sep, '/'))}] };\n`)
const tokens = path.resolve(web, '../../packages/design-tokens/src').split(path.sep).join('/')
const css = path.join(here, 'dist/globals.input.css')
fs.writeFileSync(css, fs.readFileSync(path.join(web, 'src/app/globals.css'), 'utf8').replaceAll('@vocaflow/design-tokens/', tokens + '/'))
execFileSync(process.execPath, [path.join(web, 'node_modules/tailwindcss/lib/cli.js'), '-c', cfg, '-i', css, '-o', path.join(here, 'dist/app.css')], { cwd: web, stdio: 'inherit' })
fs.writeFileSync(path.join(here, 'dist/index.html'), '<!doctype html><html lang="ko"><head><meta charset="utf-8"><link rel="stylesheet" href="app.css"></head><body><div id="root"></div><script type="module" src="app.js"></script></body></html>')

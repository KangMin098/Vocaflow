// output/codex-execution/plan/build.mjs
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { execFileSync } from 'node:child_process'
const here = path.dirname(fileURLToPath(import.meta.url))
const root = path.resolve(here, '../../..')
const web = path.join(root, 'apps/web')
const req = createRequire(path.join(web, 'package.json'))
const esbuild = createRequire(req.resolve('vitest/package.json'))('esbuild')
const mocks = new Set(['next/link', 'next/navigation', '@/lib/supabase/client', 'server-only', '@/lib/dictation/persist', '@/lib/recommend/use-next-action', '@/components/recommend/NextActionCard', '@/lib/learner/plan-actions'])
const sourcePath = 'apps/web/src/components/plan/PlanClient.tsx'
const corrected = fs.readFileSync(path.join(root, sourcePath), 'utf8').replace(/\r\n/g, '\n')
const baseline = execFileSync('git', ['show', `f420944e072b65fbd52b97abf167fb74fd137f76:${sourcePath}`], { cwd: root, encoding: 'utf8' })
const variants = {
  corrected,
  baseline,
  'mutant-warning': corrected.replace('batchRunning.current = true\n    setError(null)', 'batchRunning.current = true\n    setError(null)\n    setBatchResult(null)'),
  'mutant-focus': corrected.replace('[retryRef.current, batchRetryRef.current]', '[retryRef.current]'),
}
if (variants['mutant-warning'] === corrected || variants['mutant-focus'] === corrected) throw Error('Mutation not applied')
for (const [name, contents] of Object.entries(variants)) {
  await esbuild.build({
    entryPoints: [path.join(here, 'fixture.tsx')], bundle: true, outfile: path.join(here, `${name}.js`),
    format: 'iife', jsx: 'automatic', platform: 'browser', loader: { '.module.css': 'local-css', '.css': 'empty' },
    define: { 'process.env.NODE_ENV': '"development"' }, banner: { js: 'var process = { env: { NODE_ENV: "development" } };' }, logLevel: 'warning',
    plugins: [{ name: 'isolated-source', setup(b) {
      b.onResolve({ filter: /.*/ }, (a) => {
        if (mocks.has(a.path)) return { path: path.join(here, 'mocks.tsx') }
        if (a.path.startsWith('@/')) return b.resolve('./' + a.path.slice(2), { resolveDir: path.join(web, 'src'), kind: a.kind })
        if (/^[a-z@]/.test(a.path) && a.importer.startsWith(here)) return { path: req.resolve(a.path) }
      })
      b.onLoad({ filter: /PlanClient\.tsx$/ }, () => ({ contents, loader: 'tsx', resolveDir: path.dirname(path.join(root, sourcePath)) }))
    } }],
  })
}
const tokens = path.resolve(root, 'packages/design-tokens/src').replaceAll('\\', '/')
const css = fs.readFileSync(path.join(web, 'src/app/globals.css'), 'utf8').replace(/@import '@vocaflow\/design-tokens\/([^']+)'/g, (_, f) => `@import '${tokens}/${f}'`)
fs.writeFileSync(path.join(here, 'input.css'), css)
execFileSync(process.execPath, [req.resolve('tailwindcss/lib/cli.js'), '-c', path.join(web, 'tailwind.config.ts'), '-i', path.join(here, 'input.css'), '-o', path.join(here, 'app.css')], { cwd: web, stdio: 'inherit' })
console.log('Built corrected, fixed baseline, warning mutant, focus mutant; CSS from execution-plan.')

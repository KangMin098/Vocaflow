// output/claude-team/dashboard-reviewed-words/build-harness.mts
// T-0348 — 실제 ActivityTrace 카드와(current 는) 실제 memory-horizon.buildTrace28 을 실제 앱 CSS 로 굽는 격리 하네스.
// 리뷰 행은 고정 대역(같은 단어 3개 × 사흘 + 겹침 · null · 범위 밖)이다. 실제 Auth · DB · 조회 없음.
//   --baseline : ActivityTrace.tsx 를 수정 전 main fee32907d 원문으로(날짜별 합) · 기본 : 작업 트리
//   실행(apps/web 에서): tsx --tsconfig scripts/tsconfig.harness.json ../../output/claude-team/dashboard-reviewed-words/build-harness.mts [--baseline]
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import type { HarnessEsbuildApi } from '../../../apps/web/scripts/harness-esbuild-types'

const MODE: 'baseline' | 'current' = process.argv.includes('--baseline') ? 'baseline' : 'current'
const BASELINE_REF = 'fee32907d'
const WEB = path.resolve('.')
const REPO = path.resolve(WEB, '../..')
const OUT = path.resolve(REPO, 'output/claude-team/dashboard-reviewed-words/harness', MODE)
const req = createRequire(path.join(WEB, 'package.json'))
const viteRequire = createRequire(createRequire(req.resolve('vitest/package.json')).resolve('vite/package.json'))
const { build } = viteRequire('esbuild') as HarnessEsbuildApi
const postcss = req('postcss') as typeof import('postcss').default
const tailwindcss = req('tailwindcss') as (o: { config: string }) => import('postcss').AcceptedPlugin
const sha = (b: string) => createHash('sha256').update(b).digest('hex')
const git = (args: string[]) => execFileSync('git', args, { cwd: REPO, encoding: 'utf8', maxBuffer: 1 << 26 })
const baselineRef = git(['rev-parse', BASELINE_REF]).trim()

const TRACE = 'apps/web/src/components/dashboard/ActivityTrace.tsx'
const HORIZON = 'apps/web/src/lib/learner/memory-horizon.ts'
const traceSource = MODE === 'baseline' ? git(['show', `${baselineRef}:${TRACE}`]) : fs.readFileSync(path.resolve(REPO, TRACE), 'utf8')
// react 18 에는 cache 가 없다 — 하네스에서는 항등 함수로 둔다(조회 함수는 부르지 않는다)
const horizonSource = MODE === 'current' ? fs.readFileSync(path.resolve(REPO, HORIZON), 'utf8').replace("import { cache } from 'react'", 'const cache = <T,>(f: T) => f') : ''

function inlineImports(file: string, seen = new Set<string>()): string {
  if (seen.has(file)) return ''
  seen.add(file)
  return fs.readFileSync(file, 'utf8').replace(/^@import\s+['"]([^'"]+)['"];?\s*$/gm, (_m, spec: string) =>
    inlineImports(spec.startsWith('.') ? path.resolve(path.dirname(file), spec) : req.resolve(spec), seen))
}
const globals = path.resolve(WEB, 'src/app/globals.css')
const css = (await postcss([tailwindcss({ config: path.resolve(WEB, 'tailwind.config.ts') })]).process(inlineImports(globals), { from: globals })).css

const shims: Record<string, string> = {
  'server-only': 'export {}',
  '@/lib/supabase/server': 'export function createClient() { throw new Error("harness: no supabase") }',
  '@/lib/supabase/paged-select': 'export function pagedSelect() { throw new Error("harness: no query") }',
  './growth-stats': 'export function fetchGrowthStats() { throw new Error("harness: no query") }',
}
const SHIM = new RegExp('^(' + Object.keys(shims).map((k) => k.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&')).join('|') + ')$')

// 리뷰 행 대역: 보이는 28일 마지막 사흘에 같은 a·b·c, 하루에 d 추가(겹침), null 1, 범위 밖 1
const entry = `import { createElement as h } from 'react'
import { createRoot } from 'react-dom/client'
import { ActivityTrace } from './src/components/dashboard/ActivityTrace'
${MODE === 'current' ? "import { buildTrace28 } from './src/lib/learner/memory-horizon'" : ''}
const dates = Array.from({ length: 28 }, (_, i) => new Date(Date.UTC(2026, 9, 5 + i)).toISOString().slice(0, 10))
const last3 = dates.slice(-3)
const rows = [
  ...last3.flatMap((d) => ['a', 'b', 'c'].map((id) => ({ vocabulary_id: id, attempted_at: d + 'T03:00:00.000Z' }))),
  { vocabulary_id: 'd', attempted_at: last3[0] + 'T04:00:00.000Z' },
  { vocabulary_id: null, attempted_at: last3[1] + 'T05:00:00.000Z' },
  { vocabulary_id: 'outside', attempted_at: '2026-09-01T03:00:00.000Z' },
]
${MODE === 'current'
  ? 'const { days28, uniqueWords28 } = buildTrace28(rows, dates)'
  : `// 기준선 memory-horizon 과 같은 날짜별 Set 집계(막대 · 날짜별 단어)
const byDate = new Map()
for (const r of rows) { const d = new Date(new Date(r.attempted_at).getTime() + 9 * 3600000).toISOString().slice(0, 10); const c = byDate.get(d) ?? { reviews: 0, words: new Set() }; c.reviews++; if (r.vocabulary_id) c.words.add(r.vocabulary_id); byDate.set(d, c) }
const days28 = dates.map((d) => ({ date: d, reviews: byDate.get(d)?.reviews ?? 0, words: byDate.get(d)?.words.size ?? 0 }))
const uniqueWords28 = undefined`}
window.__fixture = { distinctExpected: 4, days28, uniqueWords28 }
const activeDays = days28.filter((d) => d.reviews > 0).length
createRoot(document.getElementById('root')).render(h('main', { className: 'mx-auto max-w-[620px] p-6' }, h(ActivityTrace, { days: days28, streak: 3, activeDays, uniqueWords: uniqueWords28 })))
window.__ready = true
`

const r = await build({
  stdin: { contents: entry, resolveDir: WEB, loader: 'tsx' },
  bundle: true, write: false, format: 'iife', platform: 'browser', jsx: 'automatic', target: 'es2020',
  outdir: path.join(OUT, '.esbuild'),
  define: { 'process.env.NODE_ENV': '"production"' },
  banner: { js: 'var process = { env: { NODE_ENV: "production" } };' },
  loader: { '.css': 'empty' },
  plugins: [{
    name: 't0348-harness',
    setup(b) {
      b.onResolve({ filter: SHIM }, (a) => ({ path: a.path, namespace: 'shim' }))
      b.onLoad({ filter: /.*/, namespace: 'shim' }, (a) => ({ contents: shims[a.path], loader: 'js', resolveDir: WEB }))
      b.onResolve({ filter: /^@\// }, async (a) => b.resolve('./src/' + a.path.slice(2), { kind: a.kind, resolveDir: WEB }))
      b.onLoad({ filter: /ActivityTrace\.tsx$/ }, (a) => ({ contents: traceSource, loader: 'tsx', resolveDir: path.dirname(a.path) }))
      b.onLoad({ filter: /memory-horizon\.ts$/ }, (a) => ({ contents: horizonSource, loader: 'tsx', resolveDir: path.dirname(a.path) }))
    },
  }] as never,
} as never)
const js = r.outputFiles.find((f) => f.path.endsWith('.js'))!.text
fs.mkdirSync(OUT, { recursive: true })
fs.writeFileSync(path.join(OUT, 'index.html'), `<!DOCTYPE html><html lang="ko" data-skin="tines"><head><meta charset="utf-8"><title>T-0348 ${MODE}</title><style>${css}</style></head><body><div id="root"></div><script src="./app.js"></script></body></html>`)
fs.writeFileSync(path.join(OUT, 'app.js'), js)
const manifest = { mode: MODE, source_ref: MODE === 'baseline' ? baselineRef : 'worktree', head: git(['rev-parse', 'HEAD']).trim(), trace_sha256: sha(traceSource), horizon_sha256: horizonSource ? sha(horizonSource) : null, app_js_sha256: sha(js) }
fs.writeFileSync(path.join(OUT, 'manifest.json'), JSON.stringify(manifest, null, 2))
console.log(JSON.stringify(manifest))

// output/claude-team/today-flow-available-steps/build-harness.mts
// T-0339 — 실제 ProductFrame(hub/portal/sections.tsx)과 실제 buildWayfinder 를 실제 앱 CSS 로 굽는 격리 하네스.
// 분석 이벤트 · next/link · next/image 만 대역이다. 실제 Auth · DB · 처방 질의 없음 — 모델은 입력 블록에서만 계산한다.
//   --baseline : wayfinder.ts · sections.tsx 를 수정 전 main 1e18fb170 원문으로 싣는다 · 기본 : 작업 트리
//   실행(apps/web 에서): tsx --tsconfig scripts/tsconfig.harness.json ../../output/claude-team/today-flow-available-steps/build-harness.mts [--baseline]
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import type { HarnessEsbuildApi } from '../../../apps/web/scripts/harness-esbuild-types'

const MODE: 'baseline' | 'current' = process.argv.includes('--baseline') ? 'baseline' : 'current'
const BASELINE_REF = '1e18fb170be2befebcd304fc88c8ac48bdc694a3'
const WEB = path.resolve('.')
const REPO = path.resolve(WEB, '../..')
const OUT = path.resolve(process.env.T0339_HARNESS_DIR ?? path.resolve(REPO, 'output/claude-team/today-flow-available-steps/harness'), MODE)
const req = createRequire(path.join(WEB, 'package.json'))
const viteRequire = createRequire(createRequire(req.resolve('vitest/package.json')).resolve('vite/package.json'))
const { build } = viteRequire('esbuild') as HarnessEsbuildApi
const postcss = req('postcss') as typeof import('postcss').default
const tailwindcss = req('tailwindcss') as (o: { config: string }) => import('postcss').AcceptedPlugin
const sha = (b: string) => createHash('sha256').update(b).digest('hex')
const git = (args: string[]) => execFileSync('git', args, { cwd: REPO, encoding: 'utf8', maxBuffer: 1 << 26 })

const PINNED = ['apps/web/src/lib/learner/wayfinder.ts', 'apps/web/src/components/hub/portal/sections.tsx']
const sources = new Map(PINNED.map((rel) => [path.resolve(REPO, rel).toLowerCase(), MODE === 'baseline' ? git(['show', `${BASELINE_REF}:${rel}`]) : fs.readFileSync(path.resolve(REPO, rel), 'utf8')]))

function inlineImports(file: string, seen = new Set<string>()): string {
  if (seen.has(file)) return ''
  seen.add(file)
  return fs.readFileSync(file, 'utf8').replace(/^@import\s+['"]([^'"]+)['"];?\s*$/gm, (_m, spec: string) =>
    inlineImports(spec.startsWith('.') ? path.resolve(path.dirname(file), spec) : req.resolve(spec), seen))
}
const globals = path.resolve(WEB, 'src/app/globals.css')
const css = (await postcss([tailwindcss({ config: path.resolve(WEB, 'tailwind.config.ts') })]).process(inlineImports(globals), { from: globals })).css

const shims: Record<string, string> = {
  // 서버 전용 표지 — 하네스는 브라우저 번들 하나라 표지만 비운다(서버 코드를 실행하지 않는다)
  'server-only': `export {}`,
  '@/lib/analytics/client': `export function track(...a) { (window.__track ||= []).push(a) }`,
  'next/link': `import { createElement, forwardRef } from 'react'
export default forwardRef(function Link({ href, children, prefetch, ...rest }, ref) { return createElement('a', { ...rest, ref, href: typeof href === 'string' ? href : '#' }, children) })`,
  'next/image': `import { createElement } from 'react'
export default function Image({ src, alt, fill, priority, sizes, ...rest }) { return createElement('img', { ...rest, src: typeof src === 'string' ? src : '', alt }) }`,
  'next/navigation': `export const useRouter = () => ({ push() {}, replace() {}, prefetch() {} })
export const usePathname = () => '/hub'
export const useSearchParams = () => new URLSearchParams()`,
}
const SHIM = new RegExp('^(' + Object.keys(shims).map((k) => k.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&')).join('|') + ')$')

// 시나리오: 실측 결함과 같은 모양(넷 완료 + 잠긴 Practice) · 전부 잠김 · 섞임
const entry = `import { createElement as h } from 'react'
import { createRoot } from 'react-dom/client'
import { ProductFrame } from './src/components/hub/portal/sections'
import { buildWayfinder } from './src/lib/learner/wayfinder'
import { computeReach } from './src/lib/learner/reach-math'
import { forecastMemory } from './src/lib/learner/memory-forecast'
const NOW = new Date('2026-09-05T03:00:00.000Z')
const B = (key, name, href, done, locked) => ({ key, name, headline: name + ' — 오늘 할 것', href, done, locked })
const SCEN = {
  four_done_one_locked: [B('review','복습','/flashcard/play',true,false), B('listen','듣기','/library/books',true,false), B('read','읽기','/library/books?r',true,false), B('syntax','구문','/syntax',true,false), B('check','Practice','/locked-practice',false,true)],
  all_locked: [B('review','복습','/flashcard/play',false,true), B('listen','듣기','/library/books',true,true), B('check','Practice','/locked-practice',false,true)],
  mixed: [B('review','복습','/flashcard/play',true,false), B('listen','듣기','/locked-listen',false,true), B('read','읽기','/library/books',false,false), B('check','Practice','/check',false,false)],
}
const name = new URLSearchParams(location.search).get('s') || 'four_done_one_locked'
const model = buildWayfinder({ blocks: SCEN[name], isDiagnosed: true, pathname: '/hub', reach: computeReach([0,0,10,9,1,2,15,88,149,38,0,0], 312, 7), forecast: forecastMemory([], NOW, 7), past: { activeDays: 4, prevActiveDays: 2, streak: 3 }, counts: { attention: 11, fresh: 8 } })
window.__model = model
createRoot(document.getElementById('root')).render(h('main', { className: 'mx-auto max-w-[1200px] p-6' }, h(ProductFrame, { model, books: [], facts: { books: 312, articles: 250, comics: 106, curatedSets: 55 } })))
window.__ready = true
`

const r = await build({
  stdin: { contents: entry, resolveDir: WEB, loader: 'tsx' },
  bundle: true, write: false, metafile: true, format: 'iife', platform: 'browser', jsx: 'automatic', target: 'es2020',
  outdir: path.join(OUT, '.esbuild'),
  define: { 'process.env.NODE_ENV': '"production"', 'process.env.NEXT_PUBLIC_SUPABASE_URL': '"http://supabase.harness.invalid"', 'process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY': '"harness"' },
  banner: { js: 'var process = { env: { NODE_ENV: "production" } };' },
  loader: { '.css': 'empty', '.module.css': 'local-css' },
  plugins: [{
    name: 't0339-harness',
    setup(b) {
      b.onResolve({ filter: SHIM }, (a) => ({ path: a.path, namespace: 'shim' }))
      b.onLoad({ filter: /.*/, namespace: 'shim' }, (a) => ({ contents: shims[a.path], loader: 'js', resolveDir: WEB }))
      b.onResolve({ filter: /^@\// }, async (a) => b.resolve('./src/' + a.path.slice(2), { kind: a.kind, resolveDir: WEB }))
      b.onLoad({ filter: /(wayfinder\.ts|sections\.tsx)$/ }, (a) => {
        const text = sources.get(path.resolve(a.path).toLowerCase())
        return text === undefined ? undefined : { contents: text, loader: a.path.endsWith('x') ? 'tsx' : 'ts', resolveDir: path.dirname(a.path) }
      })
    },
  }] as never,
} as never)
const js = r.outputFiles.find((f) => f.path.endsWith('.js'))!.text
const builtCss = r.outputFiles.filter((f) => f.path.endsWith('.css')).map((f) => f.text).join('\n')
fs.mkdirSync(OUT, { recursive: true })
fs.writeFileSync(path.join(OUT, 'index.html'), `<!DOCTYPE html><html lang="ko" data-skin="tines"><head><meta charset="utf-8"><title>T-0339 ${MODE}</title><style>${css}\n${builtCss}</style></head><body><div id="root"></div><script src="./app.js"></script></body></html>`)
fs.writeFileSync(path.join(OUT, 'app.js'), js)
const manifest = { mode: MODE, source_ref: MODE === 'baseline' ? BASELINE_REF : 'worktree', head: git(['rev-parse', 'HEAD']).trim(), sources_sha256: Object.fromEntries(PINNED.map((rel) => [rel, sha(sources.get(path.resolve(REPO, rel).toLowerCase())!)])), app_js_sha256: sha(js), css_bytes: css.length }
fs.writeFileSync(path.join(OUT, 'manifest.json'), JSON.stringify(manifest, null, 2))
console.log(JSON.stringify(manifest))

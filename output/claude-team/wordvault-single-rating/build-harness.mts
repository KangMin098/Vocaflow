// output/claude-team/wordvault-single-rating/build-harness.mts
// T-0325 — 실제 StudyMode(마운트된 React 본문 · effect 순서 그대로)를 실제 앱 CSS 와 함께 굽는 격리 하네스.
// 인증 · FSRS 기록 · 세션 캐시 · 대기열 · flush · 음성 · 라우터는 기록용 대역(transport double)이다 — 실제 Auth · DB 없음.
// FSRS 계산 자체(applyReview)는 실제 모듈을 부르고 호출만 기록한다.
//   --baseline : StudyMode.tsx 를 수정 전 main ef7f79cec 원문으로 싣는다(반례 보존) · 기본 : 작업 트리
//   실행(apps/web 에서): node --import tsx ../../output/claude-team/wordvault-single-rating/build-harness.mts [--baseline]
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import type { HarnessEsbuildApi } from '../../../apps/web/scripts/harness-esbuild-types'

const MODE: 'baseline' | 'current' = process.argv.includes('--baseline') ? 'baseline' : 'current'
const WEB = path.resolve('.')
const REPO = path.resolve(WEB, '../..')
const OUT = path.resolve(process.env.T0325_HARNESS_DIR ?? path.resolve(REPO, 'output/claude-team/wordvault-single-rating/harness'), MODE)
const req = createRequire(path.join(WEB, 'package.json'))
const viteRequire = createRequire(createRequire(req.resolve('vitest/package.json')).resolve('vite/package.json'))
const { build } = viteRequire('esbuild') as HarnessEsbuildApi
const postcss = req('postcss') as typeof import('postcss').default
const tailwindcss = req('tailwindcss') as (o: { config: string }) => import('postcss').AcceptedPlugin
const sha = (b: string) => createHash('sha256').update(b).digest('hex')
const git = (args: string[]) => execFileSync('git', args, { cwd: REPO, encoding: 'utf8', maxBuffer: 1 << 26 })
const STUDY = path.resolve(WEB, 'src/components/wordvault/StudyMode.tsx')
// 기준선은 수정 전 main 커밋에 고정한다 — HEAD 로 읽으면 수정 커밋 뒤에는 기준선이 수정본이 되어 반례가 사라진다.
const BASELINE_REF = 'ef7f79cecd85c2971567ae485a86f053f7372eeb'
const sourceRef = MODE === 'baseline' ? BASELINE_REF : 'worktree'
const studySource = MODE === 'baseline' ? git(['show', `${BASELINE_REF}:apps/web/src/components/wordvault/StudyMode.tsx`]) : fs.readFileSync(STUDY, 'utf8')

function inlineImports(file: string, seen = new Set<string>()): string {
  if (seen.has(file)) return ''
  seen.add(file)
  return fs.readFileSync(file, 'utf8').replace(/^@import\s+['"]([^'"]+)['"];?\s*$/gm, (_m, spec: string) =>
    inlineImports(spec.startsWith('.') ? path.resolve(path.dirname(file), spec) : req.resolve(spec), seen))
}
const globals = path.resolve(WEB, 'src/app/globals.css')
const css = (await postcss([tailwindcss({ config: path.resolve(WEB, 'tailwind.config.ts') })]).process(inlineImports(globals), { from: globals })).css

// 대역 — 모든 부수 효과는 window.__rec 에 순서대로 남는다.
const shims: Record<string, string> = {
  '@/lib/srs': `import * as real from ${JSON.stringify(path.resolve(WEB, 'src/lib/srs/index.ts'))}
export * from ${JSON.stringify(path.resolve(WEB, 'src/lib/srs/index.ts'))}
export function applyReview(input) { const r = real.applyReview(input); window.__rec.push({ op: 'applyReview', word: input.card.id, rating: input.rating, at: input.reviewedAt.toISOString() }); return r }`,
  '@/lib/srs/session-storage': `const cache = new Map()
export function getCachedCard(k) { return cache.get(k) ?? null }
export function cacheCard(c) { cache.set(c.id, c); window.__rec.push({ op: 'cacheCard', word: c.id }) }
export function getSrsQueueOwner() { return window.__queueOwner ?? null }
export function getPendingResults() { return [] }
export function pendingKey(p) { return p.word + '@' + p.reviewedAt + '@' + p.module }`,
  '@/lib/srs/push-owned': `export function pushOwnedResult(item, owner, stillSame) { window.__rec.push({ op: 'enqueue', word: item.word, owner, same: stillSame(), at: item.reviewedAt }); return true }`,
  '@/lib/srs/flush-session': `export function flushPendingSession() { window.__rec.push({ op: 'flush' }); return Promise.resolve() }
export function flushScopedPending() { window.__rec.push({ op: 'flush' }); return Promise.resolve({ status: 'nothing-queued', acked: [], missing: [] }) }
export function flushOnLeave() {}`,
  '@/hooks/useSrsFlushOnLeave': `export function useSrsFlushOnLeave() {}`,
  './hooks/useSpeech': `export function useSpeech() { return { speak: (t, o) => { window.__rec.push({ op: 'speak', text: t }); o?.onEnd?.() }, cancel: () => window.__rec.push({ op: 'cancelSpeech' }), supported: true, speaking: false } }`,
  'next/link': `import { createElement, forwardRef } from 'react'
export default forwardRef(function Link({ href, children, ...rest }, ref) { return createElement('a', { ...rest, ref, href: typeof href === 'string' ? href : '#' }, children) })`,
  'next/navigation': `export const useRouter = () => ({ push() {}, replace() {}, back() {}, refresh() {} })
export const usePathname = () => '/wordvault/study'
export const useSearchParams = () => new URLSearchParams()`,
}
const SHIM = new RegExp('^(' + Object.keys(shims).map((k) => k.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&')).join('|') + ')$')

const entry = `import { createElement as h, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { StudyMode } from './src/components/wordvault/StudyMode'
window.__rec = []
const listeners = new Set()
let current = 'viewer-a'
const authSource = {
  subscribe(l) { listeners.add(l); return () => listeners.delete(l) },
  currentUserId: () => Promise.resolve(current),
  testOnlyKnownUserId: () => current,
}
window.__switchAccount = (id) => { current = id; for (const l of listeners) l({ event: 'SIGNED_IN', userId: id }) }
const mk = (id, word, meaning, exampleEn) => ({ id, word, pos: 'n.', meaning, exampleEn, level: 'B1', levelClass: 'b', mastery: 0, lastDays: 0, nextDays: 0 })
const WORDS = [mk(1, 'harbor', '항구', 'The ship entered the harbor.'), mk(2, 'lantern', '등불', 'A lantern glowed by the door.'), mk(3, 'meadow', '초원', 'Sheep grazed in the meadow.')]
function App() {
  const [exit, setExit] = useState(null)
  window.__exit = exit
  if (exit) return h('p', { 'data-exit': exit }, 'exit:' + exit)
  return h(StudyMode, { words: WORDS, viewerId: 'viewer-a', authSource, onExit: (r) => { window.__rec.push({ op: 'onExit', reason: r }); setExit(r) } })
}
createRoot(document.getElementById('root')).render(h(App))
window.__ready = true
`

const r = await build({
  stdin: { contents: entry, resolveDir: WEB, loader: 'tsx' },
  bundle: true, write: false, metafile: true, format: 'iife', platform: 'browser', jsx: 'automatic', target: 'es2020',
  outdir: path.join(OUT, '.esbuild'),
  define: { 'process.env.NODE_ENV': '"production"' },
  banner: { js: 'var process = { env: { NODE_ENV: "production" } };' },
  loader: { '.css': 'empty' },
  plugins: [{
    name: 't0325-harness',
    setup(b) {
      b.onResolve({ filter: SHIM }, (a) => (a.path === './hooks/useSpeech' && !a.resolveDir?.replace(/\\/g, '/').endsWith('components/wordvault') ? undefined : { path: a.path, namespace: 'shim' }))
      b.onLoad({ filter: /.*/, namespace: 'shim' }, (a) => ({ contents: shims[a.path], loader: 'js', resolveDir: WEB }))
      b.onResolve({ filter: /^@\// }, async (a) => b.resolve('./src/' + a.path.slice(2), { kind: a.kind, resolveDir: WEB }))
      b.onLoad({ filter: /StudyMode\.tsx$/ }, () => ({ contents: studySource, loader: 'tsx', resolveDir: path.dirname(STUDY) }))
    },
  }] as never,
} as never)
const js = r.outputFiles.find((f) => f.path.endsWith('.js'))!.text
fs.mkdirSync(OUT, { recursive: true })
fs.writeFileSync(path.join(OUT, 'index.html'), `<!DOCTYPE html><html lang="ko" data-skin="tines"><head><meta charset="utf-8"><title>T-0325 ${MODE}</title><style>${css}</style></head><body><div id="root"></div><script src="./app.js"></script></body></html>`)
fs.writeFileSync(path.join(OUT, 'app.js'), js)
const manifest = { mode: MODE, source_ref: sourceRef, head: git(['rev-parse', 'HEAD']).trim(), study_sha256: sha(studySource), app_js_sha256: sha(js), css_bytes: css.length }
fs.writeFileSync(path.join(OUT, 'manifest.json'), JSON.stringify(manifest, null, 2))
console.log(JSON.stringify(manifest))

// output/claude-team/wordvault-study-ack-recovery/build-harness.mts
// T-0433 — 실제 WordVaultStudyClient → StudyMode 합성(마운트된 React · effect 순서 그대로)을 실제 앱 CSS 와 함께 굽는 격리 하네스.
// 실제: StudyMode · WordVaultStudyClient · flush-session · session-storage(대기열 · localStorage) · push-owned · FSRS applyReview · 인증 경계 훅.
// 대역: 서버 액션 flushPendingSrsResults(응답을 하네스가 늦게 · 골라서 돌려준다) · Supabase 브라우저 인증(계정 전환 · 로그아웃을 만든다) ·
//       음성 · next/link · next/navigation. 실제 Auth · DB · 서버 FSRS 적용 없음.
//   --baseline : 세 원본(StudyMode · WordVaultStudyClient · flush-session)을 수정 전 main 4dd75a64 원문으로 싣는다 · 기본 : 작업 트리
//   실행(apps/web 에서): node <tsx cli> --tsconfig scripts/tsconfig.harness.json ../../output/claude-team/wordvault-study-ack-recovery/build-harness.mts [--baseline]
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import type { HarnessEsbuildApi } from '../../../apps/web/scripts/harness-esbuild-types'

const MODE: 'baseline' | 'current' = process.argv.includes('--baseline') ? 'baseline' : 'current'
const WEB = path.resolve('.')
const REPO = path.resolve(WEB, '../..')
const OUT = path.resolve(process.env.T0433_HARNESS_DIR ?? path.resolve(REPO, 'output/claude-team/wordvault-study-ack-recovery/harness'), MODE)
const req = createRequire(path.join(WEB, 'package.json'))
const viteRequire = createRequire(createRequire(req.resolve('vitest/package.json')).resolve('vite/package.json'))
const { build } = viteRequire('esbuild') as HarnessEsbuildApi
const postcss = req('postcss') as typeof import('postcss').default
const tailwindcss = req('tailwindcss') as (o: { config: string }) => import('postcss').AcceptedPlugin
const sha = (b: string) => createHash('sha256').update(b).digest('hex')
const git = (args: string[]) => execFileSync('git', args, { cwd: REPO, encoding: 'utf8', maxBuffer: 1 << 26 })
// 기준선은 수정 전 main 커밋에 고정한다 — HEAD 로 읽으면 수정 커밋 뒤에는 기준선이 수정본이 되어 반례가 사라진다.
const BASELINE_REF = '4dd75a64f'
const BASELINE_SHA = git(['rev-parse', BASELINE_REF]).trim()
const FILES = {
  study: 'apps/web/src/components/wordvault/StudyMode.tsx',
  client: 'apps/web/src/components/wordvault/WordVaultStudyClient.tsx',
  flush: 'apps/web/src/lib/srs/flush-session.ts',
}
const source = (rel: string) => (MODE === 'baseline' ? git(['show', `${BASELINE_SHA}:${rel}`]) : fs.readFileSync(path.join(REPO, rel), 'utf8'))
const sources = Object.fromEntries(Object.entries(FILES).map(([k, rel]) => [k, source(rel)])) as Record<keyof typeof FILES, string>

function inlineImports(file: string, seen = new Set<string>()): string {
  if (seen.has(file)) return ''
  seen.add(file)
  return fs.readFileSync(file, 'utf8').replace(/^@import\s+['"]([^'"]+)['"];?\s*$/gm, (_m, spec: string) =>
    inlineImports(spec.startsWith('.') ? path.resolve(path.dirname(file), spec) : req.resolve(spec), seen))
}
const globals = path.resolve(WEB, 'src/app/globals.css')
const css = (await postcss([tailwindcss({ config: path.resolve(WEB, 'tailwind.config.ts') })]).process(inlineImports(globals), { from: globals })).css

const SRS_INDEX = JSON.stringify(path.resolve(WEB, 'src/lib/srs/index.ts'))
const STORAGE = JSON.stringify(path.resolve(WEB, 'src/lib/srs/session-storage.ts'))
const PUSH = JSON.stringify(path.resolve(WEB, 'src/lib/srs/push-owned.ts'))
// 대역 — 부수 효과는 window.__rec 에 순서대로 남는다. 실제 모듈은 절대 경로로 불러 감싼다.
const shims: Record<string, string> = {
  '@/lib/srs': `import * as real from ${SRS_INDEX}
export * from ${SRS_INDEX}
export function applyReview(input) { const r = real.applyReview(input); window.__rec.push({ op: 'applyReview', word: input.card.id, at: input.reviewedAt.toISOString() }); return r }`,
  '@/lib/srs/session-storage': `import * as real from ${STORAGE}
export * from ${STORAGE}
export function cacheCard(c) { window.__rec.push({ op: 'cacheCard', word: c.id }); return real.cacheCard(c) }`,
  '@/lib/srs/push-owned': `import * as real from ${PUSH}
export function pushOwnedResult(item, owner, confirmed) { window.__rec.push({ op: 'enqueue', word: item.word, rating: item.rating, at: item.reviewedAt }); return real.pushOwnedResult(item, owner, confirmed) }`,
  // 서버 액션 대역 — 부를 때마다 보류 응답 하나를 만든다. 하네스가 __respond(i, spec) 로 골라 돌려준다.
  'flush-actions': `export function flushPendingSrsResults(items) {
  return new Promise((resolve, reject) => { const i = window.__calls.length; window.__calls.push({ items: items.map((x) => ({ ...x })), resolve, reject }); window.__rec.push({ op: 'action', n: items.length, i }) })
}`,
  // 확인 전송 수단(keepalive fetch) 대역 — 같은 보류 응답 대역으로 보낸다.
  'flush-transport': `import { flushPendingSrsResults } from '@/lib/srs/flush-actions'
export function postFlushItems(items) { return flushPendingSrsResults(items) }`,
  '@/lib/supabase/client': `export function createClient() { return { auth: {
  getSession: async () => ({ data: { session: window.__user ? { user: { id: window.__user } } : null }, error: null }),
  onAuthStateChange: (cb) => { window.__authListeners.push(cb); return { data: { subscription: { unsubscribe() { window.__authListeners = window.__authListeners.filter((x) => x !== cb) } } } } },
} } }`,
  './hooks/useSpeech': `export function useSpeech() { return { speak: (t, o) => { o?.onEnd?.() }, cancel: () => {}, supported: true, speaking: false } }`,
  'next/link': `import { createElement, forwardRef } from 'react'
export default forwardRef(function Link({ href, children, prefetch: _p, ...rest }, ref) { return createElement('a', { ...rest, ref, href: typeof href === 'string' ? href : '#' }, children) })`,
  'next/navigation': `export const useRouter = () => ({ push(h) { window.__rec.push({ op: 'push', href: h }) }, replace() {}, back() {}, refresh() {} })
export const usePathname = () => '/wordvault/study'
export const useSearchParams = () => new URLSearchParams()`,
}

const entry = `import { createElement as h, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { WordVaultStudyClient } from './src/components/wordvault/WordVaultStudyClient'
window.__rec = []
window.__calls = []
window.__authListeners = []
window.__user = 'viewer-a'
window.__switchAccount = (id) => { window.__user = id; for (const l of [...window.__authListeners]) l(id ? 'SIGNED_IN' : 'SIGNED_OUT', id ? { user: { id } } : null) }
window.__respond = (i, spec) => {
  const c = window.__calls[i]
  const keys = c.items.map((x) => x.word + '@' + x.reviewedAt + '@' + x.module)
  if (spec.kind === 'throw') return c.reject(new Error('network down'))
  if (spec.kind === 'fail') return c.resolve({ ok: false, error: 'internal: relation learning_records does not exist' })
  const acked = spec.kind === 'all' ? keys : spec.kind === 'words' ? keys.filter((k) => spec.words.includes(k.split('@')[0])) : spec.acked
  c.resolve({ ok: true, persisted: spec.persisted ?? acked.length, skipped: 0, duplicated: spec.duplicated ?? 0, acked })
}
window.__queue = () => JSON.parse(localStorage.getItem('srs_pending') ?? '[]')
const mk = (id, word, meaning, exampleEn) => ({ id, word, pos: 'n.', meaning, exampleEn, level: 'B1', levelClass: 'b', mastery: 0, lastDays: 0, nextDays: 0 })
const SETS = {
  a: [mk(1, 'harbor', '항구', 'The ship entered the harbor.'), mk(2, 'lantern', '등불', 'A lantern glowed by the door.'), mk(3, 'meadow', '초원', 'Sheep grazed in the meadow.')],
  b: [mk(7, 'orchard', '과수원', 'Apples ripened in the orchard.')],
}
function App() {
  const [set, setSet] = useState('a')
  const [shown, setShown] = useState(true)
  window.__setMaterial = setSet
  window.__unmount = () => setShown(false)
  if (!shown) return h('p', { 'data-unmounted': '1' }, 'unmounted')
  return h(WordVaultStudyClient, { words: SETS[set], viewerId: 'viewer-a' })
}
createRoot(document.getElementById('root')).render(h(App))
window.__ready = true
`

const SHIM_KEYS = Object.keys(shims)
const r = await build({
  stdin: { contents: entry, resolveDir: WEB, loader: 'tsx' },
  bundle: true, write: false, metafile: true, format: 'iife', platform: 'browser', jsx: 'automatic', target: 'es2020',
  outdir: path.join(OUT, '.esbuild'),
  define: { 'process.env.NODE_ENV': '"production"' },
  banner: { js: 'var process = { env: { NODE_ENV: "production" } };' },
  loader: { '.css': 'empty' },
  plugins: [{
    name: 't0433-harness',
    setup(b) {
      b.onResolve({ filter: /.*/ }, async (a) => {
        if (a.namespace === 'shim' && a.path !== '@/lib/srs/flush-actions') return undefined
        const dir = (a.resolveDir ?? '').replace(/\\/g, '/')
        if (a.path === './flush-actions' && dir.endsWith('lib/srs')) return { path: 'flush-actions', namespace: 'shim' }
        if (a.path === '@/lib/srs/flush-actions') return { path: 'flush-actions', namespace: 'shim' }
        if (a.path === './flush-transport' && dir.endsWith('lib/srs')) return { path: 'flush-transport', namespace: 'shim' }
        if (a.path === './hooks/useSpeech') return dir.endsWith('components/wordvault') ? { path: a.path, namespace: 'shim' } : undefined
        if (SHIM_KEYS.includes(a.path) && a.path !== 'flush-actions') return { path: a.path, namespace: 'shim' }
        if (a.path.startsWith('@/')) return b.resolve('./src/' + a.path.slice(2), { kind: a.kind, resolveDir: WEB })
        return undefined
      })
      b.onLoad({ filter: /.*/, namespace: 'shim' }, (a) => ({ contents: shims[a.path], loader: 'js', resolveDir: WEB }))
      b.onLoad({ filter: /StudyMode\.tsx$/ }, (a) => ({ contents: sources.study, loader: 'tsx', resolveDir: path.dirname(a.path) }))
      b.onLoad({ filter: /WordVaultStudyClient\.tsx$/ }, (a) => ({ contents: sources.client, loader: 'tsx', resolveDir: path.dirname(a.path) }))
      b.onLoad({ filter: /lib[\\/]srs[\\/]flush-session\.ts$/ }, (a) => ({ contents: sources.flush, loader: 'ts', resolveDir: path.dirname(a.path) }))
    },
  }] as never,
} as never)
const js = r.outputFiles.find((f) => f.path.endsWith('.js'))!.text
fs.mkdirSync(OUT, { recursive: true })
fs.writeFileSync(path.join(OUT, 'index.html'), `<!DOCTYPE html><html lang="ko" data-skin="tines"><head><meta charset="utf-8"><title>T-0433 ${MODE}</title><style>${css}</style></head><body><div id="root"></div><script src="./app.js"></script></body></html>`)
fs.writeFileSync(path.join(OUT, 'app.js'), js)
const manifest = {
  mode: MODE, source_ref: MODE === 'baseline' ? BASELINE_SHA : 'worktree', head: git(['rev-parse', 'HEAD']).trim(),
  sources_sha256: Object.fromEntries(Object.entries(sources).map(([k, v]) => [k, sha(v)])), app_js_sha256: sha(js), css_bytes: css.length,
}
fs.writeFileSync(path.join(OUT, 'manifest.json'), JSON.stringify(manifest, null, 2))
console.log(JSON.stringify(manifest))

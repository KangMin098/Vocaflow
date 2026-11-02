// output/claude-team/wordvault-set-membership-retry/capture.mjs
// T-0392 — 실제 WordVaultBrowseClient 를 앱 Tailwind 설정 · 디자인 토큰으로 격리 렌더해 PC 1280/1440 에서
// 정본 조회 실패(부분) → 다시 읽기(진행 중) → 다시 실패 → 다시 읽기 성공의 키보드 흐름 · 초점 · 44px · 넘침을 잰다.
// 선언한 대역: fetchMembership(지연 Promise) · next/navigation · next/link · set-membership-actions · srs flush-actions · supabase client.
// 합성 자료 — 실제 Auth · 서버 · DB 0. 실행: 저장소 루트에서 node output/claude-team/wordvault-set-membership-retry/capture.mjs
import { execFileSync } from 'node:child_process'
import crypto from 'node:crypto'
import fs from 'node:fs'
import http from 'node:http'
import { createRequire } from 'node:module'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const out = path.dirname(fileURLToPath(import.meta.url))
const root = path.resolve(out, '../../..')
const web = path.join(root, 'apps/web')
const webRequire = createRequire(path.join(web, 'package.json'))
const { chromium } = webRequire('@playwright/test')
const esbuild = createRequire(createRequire(webRequire.resolve('vitest/package.json')).resolve('vite'))('esbuild')
const SRC = path.join(web, 'src/components/wordvault/WordVaultBrowseClient.tsx')
const tmp = path.join(out, '.tmp')
fs.mkdirSync(tmp, { recursive: true })

const A = '00000000-0000-4000-8000-00000000000a'
const B = '00000000-0000-4000-8000-00000000000b'
const T = '00000000-0000-4000-8000-0000000000aa'
const DOUBLES = {
  'next/navigation': `export function useRouter() { return window.__router }
export function useSearchParams() { return window.__sp }
export function usePathname() { return '/wordvault/browse' }`,
  'next/link': `import { createElement, forwardRef } from 'react'
export default forwardRef(function Link({ href, prefetch, ...rest }, ref) { return createElement('a', { ...rest, href, ref }) })`,
  '@/lib/wordvault/set-membership-actions': `export function fetchArticleSetMembership() { return Promise.reject(new Error('not in harness')) }`,
  '@/lib/supabase/client': `export function createClient() { throw new Error('no supabase') }`,
  '@/lib/srs/flush-actions': `export function flushPendingSrsResults() { return Promise.resolve({ ok: true }) }`,
}
const ENTRY = `import { createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { flushSync } from 'react-dom'
import { WordVaultBrowseClient } from '__src__'
const A = '${A}', B = '${B}', T = '${T}'
window.__calls = []; window.__nav = []
window.__router = { push: (h) => window.__nav.push(h), replace: (h) => window.__nav.push(h), refresh() {}, prefetch() {}, back() {} }
window.__sp = new URLSearchParams('filter=set:' + A)
const word = (id, w, meaning, setId, textId) => ({ id, dbId: 'h-' + id, setId, textId, word: w, pos: 'n.', meaning, exampleEn: '', level: 'B1', levelClass: 'b', mastery: 1, lastDays: 0, nextDays: 0 })
const WORDS = [word(1, 'flooding', '홍수', A, null), word(2, 'harvest', '수확', B, null), word(3, 'satellite', '위성', null, T), word(4, 'drought', '가뭄', B, null)]
const fetchMembership = (filter) => new Promise((resolve, reject) => { window.__calls.push({ filter, resolve, reject }) })
let root = null
window.__mount = () => {
  root = createRoot(document.getElementById('root'))
  flushSync(() => root.render(createElement(WordVaultBrowseClient, { words: WORDS, textChips: [{ id: 'text:' + T, label: '직접 쓴 글', count: 1 }], setChips: [{ id: 'set:' + A, label: '기사 A · 홍수와 농사', count: 1 }, { id: 'set:' + B, label: '기사 B · 가뭄', count: 2 }], setMembership: { setId: A, error: true }, fetchMembership })))
}
window.__ready = true`

const built = await esbuild.build({
  stdin: { contents: ENTRY, resolveDir: web, loader: 'jsx' },
  bundle: true, write: false, format: 'iife', jsx: 'automatic',
  define: { 'process.env.NODE_ENV': '"development"', 'process.env': '{}' },
  nodePaths: [path.join(web, 'node_modules')],
  loader: { '.tsx': 'tsx', '.ts': 'ts' },
  plugins: [{
    name: 'doubles',
    setup(b) {
      b.onResolve({ filter: /^__src__$/ }, () => ({ path: SRC }))
      b.onResolve({ filter: /^(next\/navigation|next\/link|@\/lib\/wordvault\/set-membership-actions|@\/lib\/supabase\/client|@\/lib\/srs\/flush-actions)$/ }, (a) => ({ path: a.path, namespace: 'double' }))
      b.onResolve({ filter: /^\.\/flush-actions$/ }, () => ({ path: '@/lib/srs/flush-actions', namespace: 'double' }))
      b.onLoad({ filter: /.*/, namespace: 'double' }, (a) => ({ contents: DOUBLES[a.path], loader: 'jsx', resolveDir: web }))
      b.onResolve({ filter: /^@\// }, async (a) => b.resolve('./src/' + a.path.slice(2), { resolveDir: web, kind: a.kind }))
    },
  }],
})
const twIn = path.join(tmp, 'tw.in.css')
const twOut = path.join(tmp, 'tw.css')
fs.writeFileSync(twIn, '@tailwind base;\n@tailwind components;\n@tailwind utilities;\n')
execFileSync(process.execPath, [path.join(web, 'node_modules/tailwindcss/lib/cli.js'), '-c', path.join(web, 'tailwind.config.ts'), '--content', path.join(web, 'src/components').split(path.sep).join('/') + '/**/*.tsx', '-i', twIn, '-o', twOut], { cwd: web, stdio: 'pipe' })
const tokens = fs.readFileSync(path.join(root, 'packages/design-tokens/src/tokens.css'), 'utf8')
const html = `<!doctype html><html lang="ko"><head><meta charset="utf-8"><style>${tokens}</style><style>${fs.readFileSync(twOut, 'utf8')}</style><style>body{margin:0;background:var(--bg)}</style></head><body><div id="top" tabindex="-1"></div><div id="root"></div><script>${built.outputFiles[0].text.replace(/<\/script/g, '<\\/script')}</script></body></html>`

const server = http.createServer((_q, s) => { s.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); s.end(html) })
await new Promise((r) => server.listen(0, '127.0.0.1', r))
const url = `http://127.0.0.1:${server.address().port}/`

const results = []
const ck = (width, name, pass, detail = '') => results.push({ width, name, pass: Boolean(pass), detail })
const shots = []
let external = 0
const browser = await chromium.launch()
for (const width of [1280, 1440]) {
  const page = await browser.newPage({ viewport: { width, height: 900 } })
  await page.route('**/*', (r) => (r.request().url().startsWith(url) ? r.continue() : (external++, r.abort())))
  const errors = []
  page.on('pageerror', (e) => errors.push(String(e)))
  await page.goto(url)
  await page.waitForFunction(() => window.__ready)
  await page.evaluate(() => document.fonts.ready)
  await page.evaluate(() => window.__mount())
  await page.waitForTimeout(80)
  const shot = async (name) => { const f = path.join(out, `pc${width}-${name}.png`); await page.screenshot({ path: f }); shots.push(f) }
  const tick = () => page.waitForTimeout(80)
  const btn = page.getByTestId('vocab-set-membership-retry')
  const overflow = () => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
  const rows = async () => (await page.getByTestId('word-row').evaluateAll((els) => els.map((e) => Number(e.getAttribute('data-id'))))).sort()
  const info = () => btn.evaluate((b) => ({ h: b.getBoundingClientRect().height, focused: document.activeElement === b, ring: getComputedStyle(b).boxShadow !== 'none' }))

  ck(width, '실패(부분): 일부만 · 다시 읽기 버튼', JSON.stringify(await rows()) === '[1]' && (await btn.count()) === 1)
  await btn.focus()
  const i0 = await info()
  ck(width, '실패: 버튼 초점 보임 · ≥44px', i0.focused && i0.ring && i0.h >= 44, JSON.stringify(i0))
  ck(width, '실패: 가로 넘침 0', (await overflow()) <= 0)
  await shot('1-partial-focus')

  await page.keyboard.press('Enter')
  await page.keyboard.press('Space')
  await tick()
  const i1 = await info()
  ck(width, '진행 중: Enter·Space → 조회 1 · 초점 유지 · aria-busy', (await page.evaluate(() => window.__calls.length)) === 1 && i1.focused && (await btn.getAttribute('aria-busy')) === 'true', JSON.stringify(i1))
  await shot('2-pending')

  await page.evaluate(() => window.__calls[0].reject(new Error('x')))
  await tick()
  const st = await page.getByTestId('vocab-set-membership-retry-status').innerText()
  ck(width, '다시 실패: 부분 유지 · 「이번에도 읽지 못했어요」 · 초점 유지', st.includes('이번에도 읽지 못했어요') && JSON.stringify(await rows()) === '[1]' && (await info()).focused, st)
  ck(width, '다시 실패: 가로 넘침 0', (await overflow()) <= 0)
  await shot('3-failed-again')

  await page.keyboard.press('Enter')
  await tick()
  await page.evaluate((a) => window.__calls[1].resolve({ setId: a, words: ['flooding', 'harvest', 'satellite'] }), A)
  await tick()
  ck(width, '회복: 정본 전체(1·2·3) · 실패 안내 사라짐 · 이동 0', JSON.stringify(await rows()) === '[1,2,3]' && (await page.getByTestId('vocab-set-membership-failed').count()) === 0 && (await page.evaluate(() => window.__nav.length)) === 0)
  ck(width, '회복: 가로 넘침 0', (await overflow()) <= 0)
  await shot('4-recovered')
  ck(width, '페이지 오류 0', errors.length === 0, errors.join(' | '))
  await page.close()
}
await browser.close()
server.close()
ck('all', '외부 요청 0', external === 0, `external=${external}`)
fs.rmSync(tmp, { recursive: true, force: true })

const sha = (f) => crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex')
const report = {
  task: 'T-0392',
  source: { path: 'apps/web/src/components/wordvault/WordVaultBrowseClient.tsx', sha256: sha(SRC) },
  doubles: Object.keys(DOUBLES).concat(['fetchMembership (deferred)']),
  live_auth: false, db: 0, network_external: external,
  results, pass: results.every((r) => r.pass),
  screenshots: shots.map((f) => ({ file: path.basename(f), sha256: sha(f) })),
}
fs.writeFileSync(path.join(out, 'capture-result.json'), JSON.stringify(report, null, 2) + '\n')
console.log(JSON.stringify({ pass: report.pass, failed: results.filter((r) => !r.pass) }, null, 2))
process.exit(report.pass ? 0 : 1)

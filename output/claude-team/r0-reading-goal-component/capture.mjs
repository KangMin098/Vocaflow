// output/claude-team/r0-reading-goal-component/capture.mjs
// T-0379 — 실제 SavedReadingGoals(+ 실제 컨트롤러 · useStoryAuthGuard)를 앱 Tailwind 설정 · 디자인 토큰으로 격리 렌더해
// PC 1280/1440 의 로그인 전 · 불러오기 실패 · 고르기 · 저장 확인 · 보내는 중 · 확인 안 됨 · 충돌 · 목표+기록을 잰다.
// 선언한 대역: ReadingGoalPort(지연 Promise) · 요청 키 · 인증 원천(동기 신원) · supabase client(던짐). 실제 Auth · DB · Next 0.
// 실행: 저장소 루트에서 node output/claude-team/r0-reading-goal-component/capture.mjs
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
const SRC = path.join(web, 'src/components/library/browse/SavedReadingGoals.tsx')
const LIB = ['controller.ts', 'template.ts', 'validation.ts', 'types.ts'].map((f) => path.join(web, 'src/lib/learner/reading-goals', f))
const tmp = path.join(out, '.tmp')
fs.mkdirSync(tmp, { recursive: true })

const A = 'aaaaaaaa-0000-4000-8000-00000000000a'
const ENTRY = `import { createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { flushSync } from 'react-dom'
import { SavedReadingGoals } from '__src__'
window.__calls = []; let n = 0
const rec = (kind, arg) => new Promise((resolve, reject) => { window.__calls.push({ kind, arg, resolve, reject }) })
const authSource = { subscribe() { return () => {} }, currentUserId: () => new Promise(() => {}), testOnlyKnownUserId: () => '${A}' }
let root = null
window.__mount = (viewerId) => {
  if (root) flushSync(() => root.unmount())
  root = createRoot(document.getElementById('root'))
  const port = { load: (o) => rec('load', o), append: (o, r) => rec('append', { o, r }), statusByRequestKey: (o, k) => rec('status', { o, k }) }
  flushSync(() => root.render(createElement('div', { style: { maxWidth: '720px', margin: '0 auto', padding: '32px 24px' } }, createElement(SavedReadingGoals, { viewerId, port, authSource, newRequestKey: () => '00000000-0000-4000-8000-' + String(++n).padStart(12, '0') }))))
}
window.__ready = true`

const built = await esbuild.build({
  stdin: { contents: ENTRY, resolveDir: web, loader: 'jsx' },
  bundle: true, write: false, format: 'iife', jsx: 'automatic',
  define: { 'process.env.NODE_ENV': '"development"' },
  nodePaths: [path.join(web, 'node_modules')],
  loader: { '.tsx': 'tsx', '.ts': 'ts' },
  plugins: [{
    name: 'doubles',
    setup(b) {
      b.onResolve({ filter: /^__src__$/ }, () => ({ path: SRC }))
      b.onResolve({ filter: /^@\/lib\/supabase\/client$/ }, (a) => ({ path: a.path, namespace: 'double' }))
      b.onLoad({ filter: /.*/, namespace: 'double' }, () => ({ contents: `export function createClient() { throw new Error('no supabase') }`, loader: 'js', resolveDir: web }))
      b.onResolve({ filter: /^@\// }, async (a) => b.resolve('./src/' + a.path.slice(2), { resolveDir: web, kind: a.kind }))
    },
  }],
})
const twIn = path.join(tmp, 'tw.in.css')
const twOut = path.join(tmp, 'tw.css')
fs.writeFileSync(twIn, '@tailwind base;\n@tailwind components;\n@tailwind utilities;\n')
execFileSync(process.execPath, [path.join(web, 'node_modules/tailwindcss/lib/cli.js'), '-c', path.join(web, 'tailwind.config.ts'), '--content', SRC.split(path.sep).join('/'), '-i', twIn, '-o', twOut], { cwd: web, stdio: 'pipe' })
const tokens = fs.readFileSync(path.join(root, 'packages/design-tokens/src/tokens.css'), 'utf8')
const html = `<!doctype html><html lang="ko"><head><meta charset="utf-8"><style>${tokens}</style><style>${fs.readFileSync(twOut, 'utf8')}</style><style>body{margin:0;background:var(--bg2)}</style></head><body><div id="top" tabindex="-1"></div><div id="root"></div><script>${built.outputFiles[0].text.replace(/<\/script/g, '<\\/script')}</script></body></html>`

const server = http.createServer((_q, s) => { s.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); s.end(html) })
await new Promise((r) => server.listen(0, '127.0.0.1', r))
const url = `http://127.0.0.1:${server.address().port}/`

const G = '99999999-0000-4000-8000-000000000001'
const key = (n) => '00000000-0000-4000-8000-' + String(n).padStart(12, '0')
const rev = (revision, action, requestKey, at) => ({ goalId: G, revision, previousRevision: revision === 1 ? null : revision - 1, templateId: 'C-RD1', templateVersion: 1, action, lifecycle: action === 'pause' ? 'paused' : 'active', recordedAt: at, requestKey })
const R1 = rev(1, 'create', key(901), '2026-11-01T01:00:00.000Z')
const R2 = rev(2, 'pause', key(902), '2026-11-01T02:00:00.000Z')
const R3 = rev(3, 'resume', key(903), '2026-11-01T03:00:00.000Z')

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
  const shot = async (name) => { const f = path.join(out, `pc${width}-${name}.png`); await page.screenshot({ path: f, fullPage: true }); shots.push(f) }
  const tick = () => page.waitForTimeout(60)
  const mount = async (viewer, load) => {
    await page.evaluate((v) => { window.__calls = []; window.__mount(v); document.getElementById('top').focus() }, viewer)
    await tick()
    if (load !== undefined) {
      await page.evaluate((l) => window.__calls[0][l === 'throw' ? 'reject' : 'resolve'](l === 'throw' ? new Error('x') : l), load)
      await tick()
    }
  }
  const settleLast = async (v) => { await page.evaluate((x) => window.__calls[window.__calls.length - 1].resolve(x), v); await tick() }
  const overflow = () => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
  const minTarget = () => page.evaluate(() => { const els = [...document.querySelectorAll('#root button')]; return els.length ? Math.min(...els.map((e) => e.getBoundingClientRect().height)) : 44 })
  const focusVisible = () => page.evaluate(() => { const e = document.activeElement; const s = getComputedStyle(e); return { tag: e.tagName, text: e.textContent.trim().slice(0, 24), visible: s.boxShadow !== 'none' || (s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) > 0) } })
  const tabOrder = async (n) => { const seq = []; for (let i = 0; i < n; i++) { await page.keyboard.press('Tab'); seq.push((await focusVisible()).text) } return seq }
  const common = async (label) => {
    ck(width, `${label}: 가로 넘침 0`, (await overflow()) <= 0, `overflow=${await overflow()}`)
    const mt = await minTarget()
    ck(width, `${label}: 버튼 ≥44px`, mt >= 44, `min=${mt}`)
  }

  await mount(null)
  await common('로그인 전')
  await shot('1-signed-out')

  await mount(A, 'throw')
  await page.keyboard.press('Tab')
  const fu = await focusVisible()
  ck(width, '불러오기 실패: Tab = 다시 불러오기 · 보이는 초점', fu.tag === 'BUTTON' && fu.visible, JSON.stringify(fu))
  ck(width, '불러오기 실패: 빈 목록으로 보이지 않음', (await page.locator('#root').innerText()).includes('없다는 뜻은 아니에요'))
  await common('불러오기 실패')
  await shot('2-unavailable')

  await mount(A, { state: 'own', ownerId: A, goals: [], history: [] })
  await common('고르기')
  await shot('3-choose')
  await page.keyboard.press('Tab')
  await page.keyboard.press('Enter')
  await tick()
  const order = await tabOrder(2)
  ck(width, '저장 확인: 읽기 · Tab 순서 저장 → 취소', JSON.stringify(order) === '["저장","취소"]', JSON.stringify(order))
  const fs2 = await focusVisible()
  ck(width, '저장 확인: 보이는 초점', fs2.visible, JSON.stringify(fs2))
  await common('저장 확인')
  await shot('4-confirm')
  await page.keyboard.press('Shift+Tab')
  await page.keyboard.press('Enter')
  await page.keyboard.press('Enter')
  await tick()
  ck(width, '보내는 중: Enter 2회 → append 1', (await page.evaluate(() => window.__calls.filter((c) => c.kind === 'append').length)) === 1)
  await shot('5-sending')
  await page.evaluate(() => window.__calls[window.__calls.length - 1].reject(new Error('x')))
  await tick()
  ck(width, '확인 안 됨: 상태 확인만', (await page.getByRole('button', { name: '같은 요청 상태 확인' }).count()) === 1 && (await page.getByRole('button', { name: /다시 보내기/ }).count()) === 0)
  await common('확인 안 됨')
  await shot('6-unconfirmed')

  await mount(A, { state: 'own', ownerId: A, goals: [R1], history: [R1] })
  await page.getByRole('button', { name: '잠시 멈추기' }).click()
  await tick()
  await settleLast({ status: 'conflict', ownerId: A, current: R2 })
  await common('충돌')
  await shot('7-conflict')

  await mount(A, { state: 'own', ownerId: A, goals: [R3], history: [R1, R2, R3] })
  const order2 = await page.evaluate(() => [...document.querySelectorAll('#root h2, #root h3, #root li')].map((e) => e.tagName))
  ck(width, '목표+기록: 읽기 순서 제목 → 목표 → 기록', JSON.stringify(order2) === '["H2","LI","H3","LI","LI","LI"]', JSON.stringify(order2))
  await page.keyboard.press('Tab')
  const fg = await focusVisible()
  ck(width, '목표+기록: Tab = 잠시 멈추기 · 보이는 초점', fg.text === '잠시 멈추기' && fg.visible, JSON.stringify(fg))
  await common('목표+기록')
  await shot('8-goal-history')
  ck(width, '페이지 오류 0', errors.length === 0, errors.join(' | '))
  await page.close()
}
await browser.close()
server.close()
ck('all', '외부 요청 0', external === 0, `external=${external}`)
fs.rmSync(tmp, { recursive: true, force: true })

const sha = (f) => crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex')
const report = {
  task: 'T-0379',
  sources: [SRC, ...LIB].map((f) => ({ path: path.relative(root, f).split(path.sep).join('/'), sha256: sha(f) })),
  doubles: ['ReadingGoalPort (deferred)', 'request key generator', 'auth source (sync known uid)', '@/lib/supabase/client (throws)'],
  live_auth: false, db: 0, next: false, network_external: external,
  results, pass: results.every((r) => r.pass),
  screenshots: shots.map((f) => ({ file: path.basename(f), sha256: sha(f) })),
}
fs.writeFileSync(path.join(out, 'capture-result.json'), JSON.stringify(report, null, 2) + '\n')
console.log(JSON.stringify({ pass: report.pass, failed: results.filter((r) => !r.pass) }, null, 2))
process.exit(report.pass ? 0 : 1)

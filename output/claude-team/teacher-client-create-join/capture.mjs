// output/claude-team/teacher-client-create-join/capture.mjs
// T-0404 — 실제 TeacherClient 를 앱 Tailwind 설정 · 디자인 토큰으로 격리 렌더해 PC 1280/1440 에서
// 개설 → 진행 중(Enter 반복 1회) → 거부(결과 확인 못 함) · 참여 → 진행 중 → 거부 의 키보드 · 초점 · 44px · 넘침을 잰다.
// 선언한 대역: createClass · joinClassByCode(지연 Promise) · noteInviteShared · next/navigation · next/link · supabase client(던짐).
// 실제 Auth · 서버 action · DB 0. 실행: 저장소 루트에서 node output/claude-team/teacher-client-create-join/capture.mjs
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
const SRC = path.join(web, 'src/components/teacher/TeacherClient.tsx')
const tmp = path.join(out, '.tmp')
fs.mkdirSync(tmp, { recursive: true })

const DOUBLES = {
  '@/lib/teacher/class-actions': `export function createClass(name) { return window.__act('create', name) }
export function joinClassByCode(code) { return window.__act('join', code) }
export function noteInviteShared() { return Promise.resolve() }`,
  'next/navigation': `export function useRouter() { return { push() {}, replace() {}, prefetch() {}, back() {}, refresh() { window.__refresh = (window.__refresh || 0) + 1 } } }
export function useSearchParams() { return new URLSearchParams('') }
export function usePathname() { return '/teacher' }`,
  'next/link': `import { createElement, forwardRef } from 'react'
export default forwardRef(function Link({ href, prefetch, ...rest }, ref) { return createElement('a', { ...rest, href, ref }) })`,
  '@/lib/supabase/client': `export function createClient() { throw new Error('no supabase') }`,
}
const ENTRY = `import { createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { flushSync } from 'react-dom'
import { TeacherClient } from '__src__'
window.__calls = []
window.__act = (kind, arg) => new Promise((resolve, reject) => { window.__calls.push({ kind, arg, resolve, reject }) })
let root = null
window.__mount = () => {
  if (!root) root = createRoot(document.getElementById('root'))
  flushSync(() => root.render(createElement(TeacherClient, { classes: [], memberships: [] })))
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
      b.onResolve({ filter: /^(next\/navigation|next\/link|@\/lib\/teacher\/class-actions|@\/lib\/supabase\/client)$/ }, (a) => ({ path: a.path, namespace: 'double' }))
      b.onLoad({ filter: /.*/, namespace: 'double' }, (a) => ({ contents: DOUBLES[a.path], loader: 'jsx', resolveDir: web }))
      b.onResolve({ filter: /^@\// }, async (a) => b.resolve('./src/' + a.path.slice(2), { resolveDir: web, kind: a.kind }))
    },
  }],
})
// 실제 앱 CSS: apps/web/src/app/globals.css(토큰 · 스킨 @import 포함)를 apps/web/tailwind.config.ts 로 컴파일
const twOut = path.join(tmp, 'tw.css')
// @vocaflow/design-tokens 의 exports(./X.css → ./src/X.css)를 이 worktree 의 패키지 원본 절대경로로 풀어 둔다(packages/types 처럼 링크 없음)
const twIn = path.join(tmp, 'globals.resolved.css')
const tokensSrc = path.join(root, 'packages/design-tokens/src').split(path.sep).join('/')
fs.mkdirSync(tmp, { recursive: true })
fs.writeFileSync(twIn, fs.readFileSync(path.join(web, 'src/app/globals.css'), 'utf8').replace(/@import '@vocaflow\/design-tokens\/([^']+)'/g, (_m, p) => `@import '${tokensSrc}/${p}'`))
execFileSync(process.execPath, [path.join(web, 'node_modules/tailwindcss/lib/cli.js'), '-c', path.join(web, 'tailwind.config.ts'), '--content', path.join(web, 'src/components').split(path.sep).join('/') + '/**/*.tsx', '-i', twIn, '-o', twOut], { cwd: web, stdio: 'pipe' })
const tokens = fs.readFileSync(path.join(root, 'packages/design-tokens/src/tokens.css'), 'utf8')
const html = `<!doctype html><html lang="ko"><head><meta charset="utf-8"><style>${fs.readFileSync(twOut, 'utf8')}</style><style>body{margin:0;background:var(--bg)}</style></head><body><div id="top" tabindex="-1"></div><div id="root"></div><script>${built.outputFiles[0].text.replace(/<\/script/g, '<\\/script')}</script></body></html>`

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
  await page.evaluate(() => { window.__mount(); document.getElementById('top').focus() })
  const shot = async (name) => { const f = path.join(out, `pc${width}-${name}.png`); await page.screenshot({ path: f }); shots.push(f) }
  const tick = () => page.waitForTimeout(80)
  const overflow = () => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
  const focus = () => page.evaluate(() => { const e = document.activeElement; const s = getComputedStyle(e); return { tag: e.tagName, text: (e.textContent || e.getAttribute('aria-label') || '').trim(), h: e.getBoundingClientRect().height, ring: s.boxShadow !== 'none' } })
  const calls = () => page.evaluate(() => window.__calls.length)

  // 키보드만: 이름 입력 → Tab → 개설
  await page.keyboard.press('Tab')
  await page.keyboard.type('3-2반 영어')
  await page.keyboard.press('Tab')
  const f0 = await focus()
  ck(width, '개설 버튼: Tab 도달 · 보이는 초점 · ≥44px', f0.tag === 'BUTTON' && f0.text.includes('개설') && f0.ring && f0.h >= 44, JSON.stringify(f0))
  ck(width, '처음: 가로 넘침 0', (await overflow()) <= 0)
  await shot('1-ready-focus')
  await page.keyboard.press('Enter')
  await page.keyboard.press('Enter')
  await page.keyboard.press('Enter')
  await tick()
  const f1 = await focus()
  ck(width, '개설 진행 중: Enter 3회 → 호출 1 · 초점 유지 · 「개설하는 중」', (await calls()) === 1 && f1.tag === 'BUTTON' && f1.text.includes('개설하는 중'), JSON.stringify(f1))
  await shot('2-create-pending')
  await page.evaluate(() => window.__calls[0].reject(new Error('x')))
  await tick()
  const a1 = await page.getByRole('alert').innerText()
  const f2 = await focus()
  ck(width, '개설 거부: 읽을 수 있는 alert(만들어졌을 수도) · 초점 유지 · 입력 유지', a1.includes('만들어졌을 수도') && f2.text.includes('개설') && (await page.getByLabel('클래스 이름').inputValue()) === '3-2반 영어', a1)
  ck(width, '개설 거부: 가로 넘침 0', (await overflow()) <= 0)
  await shot('3-create-unconfirmed')

  // 참여: 키보드
  await page.getByLabel('초대코드').focus()
  await page.keyboard.type('abc123')
  await page.keyboard.press('Tab')
  const f3 = await focus()
  ck(width, '참여 버튼: 보이는 초점 · ≥44px', f3.text.includes('참여하기') && f3.ring && f3.h >= 44, JSON.stringify(f3))
  await page.keyboard.press('Enter')
  await page.keyboard.press('Enter')
  await tick()
  ck(width, '참여 진행 중: Enter 2회 → 호출 1(누적 2)', (await calls()) === 2)
  await page.evaluate(() => window.__calls[1].reject(new Error('x')))
  await tick()
  const a2 = await page.getByRole('alert').innerText()
  ck(width, '참여 거부: alert(참여됐을 수도) · 넘침 0', a2.includes('참여됐을 수도') && (await overflow()) <= 0, a2)
  await shot('4-join-unconfirmed')
  ck(width, '페이지 오류 0', errors.length === 0, errors.join(' | '))
  await page.close()
}
await browser.close()
server.close()
ck('all', '외부 요청 0', external === 0, `external=${external}`)
fs.rmSync(tmp, { recursive: true, force: true })

const sha = (f) => crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex')
const report = {
  task: 'T-0404',
  source: { path: 'apps/web/src/components/teacher/TeacherClient.tsx', sha256: sha(SRC) },
  doubles: Object.keys(DOUBLES), live_auth: false, db: 0, network_external: external,
  results, pass: results.every((r) => r.pass),
  screenshots: shots.map((f) => ({ file: path.basename(f), sha256: sha(f) })),
}
fs.writeFileSync(path.join(out, 'capture-result.json'), JSON.stringify(report, null, 2) + '\n')
console.log(JSON.stringify({ pass: report.pass, failed: results.filter((r) => !r.pass) }, null, 2))
process.exit(report.pass ? 0 : 1)

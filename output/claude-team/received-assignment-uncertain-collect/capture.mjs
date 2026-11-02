// output/claude-team/received-assignment-uncertain-collect/capture.mjs
// T-0386 — 실제 ReceivedAssignments 를 앱 Tailwind 설정 · 디자인 토큰으로 격리 렌더해 PC 1280/1440 에서
// 담기 → 진행 중 → 거부(결과 확인 못 함) → 다시 담기 성공의 키보드 흐름 · 초점 · 44px · 읽을 수 있는 alert · 넘침을 잰다.
// 선언한 대역: markAssignmentCollected(지연 Promise) · 인증 원천(동기 신원) · next/link · supabase client(던짐). 실제 Auth · DB 0.
// 실행: 저장소 루트에서 node output/claude-team/received-assignment-uncertain-collect/capture.mjs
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
const SRC = path.join(web, 'src/components/teacher/ReceivedAssignments.tsx')
const tmp = path.join(out, '.tmp')
fs.mkdirSync(tmp, { recursive: true })

const U1 = 'aaaaaaaa-0000-4000-8000-00000000000a'
const DOUBLES = {
  '@/lib/teacher/assignment-actions': `export function markAssignmentCollected(id) { return window.__collect(id) }`,
  '@/lib/supabase/client': `export function createClient() { throw new Error('no supabase') }`,
  'next/link': `import { createElement, forwardRef } from 'react'
export default forwardRef(function Link({ href, prefetch, ...rest }, ref) { return createElement('a', { ...rest, href, ref }) })`,
}
const ENTRY = `import { createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { flushSync } from 'react-dom'
import { ReceivedAssignments } from '__src__'
import { StoryAuthSourceContext } from '@/components/library/story/use-story-auth-guard'
window.__calls = []
window.__collect = (id) => new Promise((resolve, reject) => { window.__calls.push({ id, resolve, reject }) })
const source = { subscribe() { return () => {} }, currentUserId: () => new Promise(() => {}), testOnlyKnownUserId: () => '${U1}' }
const A1 = { id: 'a1', classId: 'c', className: '2학년 3반', title: '7과 본문 어휘', words: [{ w: 'harbour', m: '항구' }, { w: 'tide', m: '조수' }, { w: 'anchor', m: '닻' }, { w: 'shore', m: '해안' }], createdAt: '2026-10-29T00:00:00Z' }
let root = null
window.__mount = () => {
  if (!root) root = createRoot(document.getElementById('root'))
  flushSync(() => root.render(createElement(StoryAuthSourceContext.Provider, { value: source }, createElement('main', { style: { maxWidth: '720px', margin: '0 auto', padding: '32px 24px' } }, createElement(ReceivedAssignments, { assignments: [A1], viewerId: '${U1}' })))))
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
      b.onResolve({ filter: /^(next\/link|@\/lib\/supabase\/client|@\/lib\/teacher\/assignment-actions)$/ }, (a) => ({ path: a.path, namespace: 'double' }))
      b.onLoad({ filter: /.*/, namespace: 'double' }, (a) => ({ contents: DOUBLES[a.path], loader: 'jsx', resolveDir: web }))
      b.onResolve({ filter: /^@\// }, async (a) => b.resolve('./src/' + a.path.slice(2), { resolveDir: web, kind: a.kind }))
    },
  }],
})
const twIn = path.join(tmp, 'tw.in.css')
const twOut = path.join(tmp, 'tw.css')
fs.writeFileSync(twIn, '@tailwind base;\n@tailwind components;\n@tailwind utilities;\n')
const content = [SRC, path.join(web, 'src/components/ui/press/Gwonjeom.tsx')].map((p) => p.split(path.sep).join('/')).join(',')
execFileSync(process.execPath, [path.join(web, 'node_modules/tailwindcss/lib/cli.js'), '-c', path.join(web, 'tailwind.config.ts'), '--content', content, '-i', twIn, '-o', twOut], { cwd: web, stdio: 'pipe' })
const tokens = fs.readFileSync(path.join(root, 'packages/design-tokens/src/tokens.css'), 'utf8')
const html = `<!doctype html><html lang="ko"><head><meta charset="utf-8"><style>${tokens}</style><style>${fs.readFileSync(twOut, 'utf8')}</style><style>body{margin:0;background:var(--bg2)}</style></head><body><div id="top" tabindex="-1"></div><div id="root"></div><script>${built.outputFiles[0].text.replace(/<\/script/g, '<\\/script')}</script></body></html>`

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
  const shot = async (name) => { const f = path.join(out, `pc${width}-${name}.png`); await page.screenshot({ path: f, fullPage: true }); shots.push(f) }
  const tick = () => page.waitForTimeout(60)
  const overflow = () => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
  const btnBox = () => page.evaluate(() => { const b = [...document.querySelectorAll('li button')][0]; const r = b.getBoundingClientRect(); return { h: r.height, focused: document.activeElement === b, ring: getComputedStyle(b).outlineStyle !== 'none' && parseFloat(getComputedStyle(b).outlineWidth) > 0 } })
  await page.evaluate(() => { window.__mount(); document.getElementById('top').focus() })
  await tick()

  await page.keyboard.press('Tab')
  const b0 = await btnBox()
  ck(width, '처음: Tab = 담기 버튼 · 보이는 초점 · ≥44px', b0.focused && b0.ring && b0.h >= 44, JSON.stringify(b0))
  ck(width, '처음: 가로 넘침 0', (await overflow()) <= 0)
  await shot('1-ready-focus')

  await page.keyboard.press('Enter')
  await page.keyboard.press('Enter')
  await tick()
  const b1 = await btnBox()
  ck(width, '진행 중: Enter 2회 → 호출 1 · 초점 유지', (await page.evaluate(() => window.__calls.length)) === 1 && b1.focused, JSON.stringify(b1))
  await shot('2-pending')

  await page.evaluate(() => window.__calls[0].reject(new Error('net')))
  await tick()
  const alertText = await page.getByRole('alert').innerText()
  const b2 = await btnBox()
  ck(width, '거부: 읽을 수 있는 alert(확인 못 함) · 담았어요 아님', alertText.includes('담기 결과를 확인하지 못했어요') && !(await page.locator('#root').innerText()).includes('담았어요'), alertText)
  ck(width, '거부: 초점이 다시 쓸 수 있는 버튼에 남음 · 보이는 초점 · ≥44px', b2.focused && b2.ring && b2.h >= 44, JSON.stringify(b2))
  ck(width, '거부: 가로 넘침 0', (await overflow()) <= 0)
  await shot('3-uncertain')

  await page.keyboard.press('Enter')
  await tick()
  await page.evaluate(() => window.__calls[1].resolve({ ok: true, unplayable: 0 }))
  await tick()
  const t = await page.locator('#root').innerText()
  ck(width, '회복: 다시 담기 성공 → 담았어요 · alert 사라짐', t.includes('담았어요') && !t.includes('확인하지 못했어요'))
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
  task: 'T-0386',
  source: { path: 'apps/web/src/components/teacher/ReceivedAssignments.tsx', sha256: sha(SRC) },
  doubles: ['markAssignmentCollected (deferred)', 'auth source (sync known uid)', 'next/link', '@/lib/supabase/client (throws)'],
  live_auth: false, db: 0, network_external: external,
  results, pass: results.every((r) => r.pass),
  screenshots: shots.map((f) => ({ file: path.basename(f), sha256: sha(f) })),
}
fs.writeFileSync(path.join(out, 'capture-result.json'), JSON.stringify(report, null, 2) + '\n')
console.log(JSON.stringify({ pass: report.pass, failed: results.filter((r) => !r.pass) }, null, 2))
process.exit(report.pass ? 0 : 1)

// output/claude-team/teacher-assignment-context/capture.mjs
// T-0353 — 실제 SendToClassButton 을 실제 Tailwind 설정 · 디자인 토큰으로 격리 렌더해 PC 1280/1440 화면과
// 키보드 · 초점 · 44px 를 잰다. createAssignment 는 이중(지연 Promise) — 실제 Auth · action · DB 쓰기 0, 외부 요청 0.
// 실행: node output/claude-team/teacher-assignment-context/capture.mjs (저장소 루트에서)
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
const SRC = path.join(web, 'src/components/teacher/SendToClassButton.tsx')
const tmp = path.join(out, '.tmp')
fs.mkdirSync(tmp, { recursive: true })

const DOUBLES = {
  '@/lib/teacher/assignment-actions': `export function createAssignment(classId, title, words) { return window.__create(classId, title, words) }`,
  '@/lib/teacher/class-actions': `export {}`,
  'next/link': `import { createElement, forwardRef } from 'react'
export default forwardRef(function Link({ href, prefetch, ...rest }, ref) { return createElement('a', { ...rest, href, ref }) })`,
}
const ENTRY = `import { createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { flushSync } from 'react-dom'
import { SendToClassButton } from '__src__'
window.__calls = []
window.__create = (classId, title, words) => new Promise((resolve, reject) => { window.__calls.push({ classId, title, words, resolve, reject }) })
let root = null
window.__mount = (props) => { if (!root) root = createRoot(document.getElementById('root')); flushSync(() => root.render(createElement('div', { style: { maxWidth: '560px', margin: '48px auto', padding: '24px', background: 'var(--bg)' } }, createElement(SendToClassButton, props)))) }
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
      b.onResolve({ filter: /^(next\/link|@\/lib\/teacher\/assignment-actions|@\/lib\/teacher\/class-actions)$/ }, (a) => ({ path: a.path, namespace: 'double' }))
      b.onLoad({ filter: /.*/, namespace: 'double' }, (a) => ({ contents: DOUBLES[a.path], loader: 'jsx', resolveDir: web }))
      b.onResolve({ filter: /^@\// }, async (a) => b.resolve('./src/' + a.path.slice(2), { resolveDir: web, kind: a.kind }))
    },
  }],
})
const twIn = path.join(tmp, 'tw.in.css')
const twOut = path.join(tmp, 'tw.css')
fs.writeFileSync(twIn, '@tailwind base;\n@tailwind components;\n@tailwind utilities;\n')
execFileSync(process.execPath, [path.join(web, 'node_modules/tailwindcss/lib/cli.js'), '-c', path.join(web, 'tailwind.config.ts'), '--content', SRC.split(path.sep).join('/'), '-i', twIn, '-o', twOut], { cwd: web, stdio: 'pipe' })
const tokens = fs.readFileSync(path.join(root, 'packages/design-tokens/src/tokens.css'), 'utf8')
const html = `<!doctype html><html lang="ko"><head><meta charset="utf-8"><style>${tokens}</style><style>${fs.readFileSync(twOut, 'utf8')}</style><style>body{margin:0;background:var(--bg2)}</style></head><body><div id="root"></div><script>${built.outputFiles[0].text.replace(/<\/script/g, '<\\/script')}</script></body></html>`

const server = http.createServer((_q, s) => { s.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); s.end(html) })
await new Promise((r) => server.listen(0, '127.0.0.1', r))
const url = `http://127.0.0.1:${server.address().port}/`

const C1 = { id: 'c1', name: '1반', invite_code: 'AAA', created_at: '2026-10-01T00:00:00Z', member_count: 28 }
const C2 = { id: 'c2', name: '2반', invite_code: 'BBB', created_at: '2026-10-01T00:00:00Z', member_count: 30 }
const W1 = [{ w: 'harbour', m: '항구', v: 5 }, { w: 'tide', m: '조수', v: 4 }, { w: 'anchor', m: '닻', v: 4 }]

const results = []
const ck = (width, name, pass, detail = '') => results.push({ width, name, pass: Boolean(pass), detail })
const shots = []
let external = 0
const browser = await chromium.launch()
for (const width of [1280, 1440]) {
  const page = await browser.newPage({ viewport: { width, height: 720 } })
  await page.route('**/*', (r) => (r.request().url().startsWith(url) ? r.continue() : (external++, r.abort())))
  await page.goto(url)
  await page.waitForFunction(() => window.__ready)
  await page.evaluate(() => document.fonts.ready)
  const shot = async (name) => { const f = path.join(out, `pc${width}-${name}.png`); await page.screenshot({ path: f }); shots.push(f) }
  const mount = (p) => page.evaluate((x) => window.__mount(x), p)
  const settle = (how) => page.evaluate((h) => { const c = window.__calls[window.__calls.length - 1]; h === 'throw' ? c.reject(new Error('x')) : c.resolve(h === 'ok' ? { ok: true } : { ok: false, error: '보내지 못했어요.' }) }, how)
  const tick = () => page.waitForTimeout(60)
  const minTarget = () => page.evaluate(() => Math.min(...[...document.querySelectorAll('#root button, #root select, #root input')].map((e) => Math.min(e.getBoundingClientRect().height, e.getBoundingClientRect().width))))
  const focusRing = () => page.evaluate(() => { const e = document.activeElement; const s = getComputedStyle(e); return { tag: e.tagName, outline: s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) > 0, ring: s.boxShadow !== 'none' } })

  // 1. 열기 — 키보드만
  await mount({ classes: [C1, C2], words: W1, defaultTitle: '3과 본문' })
  await page.keyboard.press('Tab')
  const f0 = await focusRing()
  ck(width, 'Tab 첫 초점 = 열기 버튼 · 보이는 초점', f0.tag === 'BUTTON' && (f0.outline || f0.ring), JSON.stringify(f0))
  await shot('1-closed-focus')
  await page.keyboard.press('Enter')
  await tick()
  ck(width, 'Enter 로 펼침 · 첫 학급 선택됨', (await page.locator('select').inputValue()) === 'c1')
  await shot('2-open')

  // 2. 선택 · 편집 — 키보드
  await page.keyboard.press('Tab')
  const f1 = await focusRing()
  ck(width, '선택 상자 초점 보임', f1.tag === 'SELECT' && (f1.outline || f1.ring), JSON.stringify(f1))
  await page.locator('select').selectOption('c2')
  await page.keyboard.press('Tab')
  await page.keyboard.press('Control+A')
  await page.keyboard.type('9월 모의 21번')
  await page.keyboard.press('Tab')
  const f2 = await focusRing()
  ck(width, '보내기 버튼 초점 보임', f2.tag === 'BUTTON' && (f2.outline || f2.ring), JSON.stringify(f2))
  const mt = await minTarget()
  ck(width, '모든 조작 대상 ≥44px', mt >= 44, `min=${mt}`)
  await shot('3-select-edit')

  // 3. 보내기(대기) → 실패
  await page.keyboard.press('Enter')
  await page.keyboard.press('Enter')
  await tick()
  ck(width, '대기 중 Enter 2회 → action 1', (await page.evaluate(() => window.__calls.length)) === 1)
  const sentArgs = await page.evaluate(() => ({ c: window.__calls[0].classId, t: window.__calls[0].title, n: window.__calls[0].words.length }))
  ck(width, '보낸 값 = c2 · 고친 이름 · 3개', sentArgs.c === 'c2' && sentArgs.t === '9월 모의 21번' && sentArgs.n === 3, JSON.stringify(sentArgs))
  await shot('4-sending')
  await settle('notok')
  await tick()
  ck(width, '실패 → role=alert 오류 · 다시 누를 수 있음', (await page.getByRole('alert').count()) === 1 && (await page.getByRole('button', { name: /^보내기/ }).isEnabled()))
  await shot('5-failure')

  // 4. 재시도 → 성공
  await page.getByRole('button', { name: /^보내기/ }).focus()
  await page.keyboard.press('Enter')
  await settle('ok')
  await tick()
  const done = await page.locator('#root').innerText()
  ck(width, '재시도 성공 → 2반 · 이름 · 개수 표시', done.includes('2반') && done.includes('9월 모의 21번') && done.includes('3개'))
  await shot('6-sent')

  // 5. 사라진 학급
  await mount({ classes: [C1, C2], words: [W1[0]], defaultTitle: '3과 본문' })
  await page.getByRole('button', { name: /우리 반에 보내기/ }).click()
  await page.locator('select').selectOption('c1')
  await mount({ classes: [C2], words: [W1[0]], defaultTitle: '3과 본문' })
  await tick()
  ck(width, '고른 학급 사라짐 → 비움 · 보내기 막힘 · 안내', (await page.locator('select').inputValue()) === '' && (await page.getByRole('button', { name: /^보내기/ }).isDisabled()))
  await shot('7-class-removed')
  await page.close()
}
await browser.close()
server.close()
ck('all', '외부 요청 0', external === 0, `external=${external}`)
fs.rmSync(tmp, { recursive: true, force: true })

const sha = (f) => crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex')
const report = {
  task: 'T-0353',
  source: { path: 'apps/web/src/components/teacher/SendToClassButton.tsx', sha256: sha(SRC) },
  doubles: Object.keys(DOUBLES),
  live_auth: false, db_writes: 0,
  results,
  pass: results.every((r) => r.pass),
  screenshots: shots.map((f) => ({ file: path.basename(f), sha256: sha(f) })),
}
fs.writeFileSync(path.join(out, 'capture-result.json'), JSON.stringify(report, null, 2) + '\n')
console.log(JSON.stringify({ pass: report.pass, failed: results.filter((r) => !r.pass) }, null, 2))
process.exit(report.pass ? 0 : 1)

// output/claude-team/wordvault-hub-read-retry/run-harness.mjs
// T-0390 — 실제 WordVaultHub + 실제 HubReadRetry 를 실제 앱 CSS 와 함께 굽고, 127.0.0.1 서버 + Chromium 으로 띄운다.
// 대역은 `next/navigation` 의 router 하나뿐이다. router.refresh() 는 Next 처럼 호출한 쪽의 전환(transition) 안에서
// 「서버 props」 자원을 새 대기 Promise 로 바꾸고, 그 Promise 를 자식이 던져(Suspense) 응답이 올 때까지 전환을 붙잡는다.
// 응답은 window.__respond('error' | 'empty') 로 테스트가 보낸다. 실제 Auth · DB · 서버 조회는 없다.
//   실행(저장소 루트): node output/claude-team/wordvault-hub-read-retry/run-harness.mjs
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import http from 'node:http'
import { createRequire } from 'node:module'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const REPO = path.resolve(HERE, '../../..')
const WEB = path.join(REPO, 'apps/web')
const OUT = path.join(HERE, 'harness')
const req = createRequire(path.join(WEB, 'package.json'))
const { chromium } = req('@playwright/test')
const viteRequire = createRequire(createRequire(req.resolve('vitest/package.json')).resolve('vite/package.json'))
const { build } = viteRequire('esbuild')
const postcss = req('postcss')
const tailwindcss = req('tailwindcss')
const sha = (b) => createHash('sha256').update(b).digest('hex')

function inlineImports(file, seen = new Set()) {
  if (seen.has(file)) return ''
  seen.add(file)
  return fs.readFileSync(file, 'utf8').replace(/^@import\s+['"]([^'"]+)['"];?\s*$/gm, (_m, spec) =>
    inlineImports(spec.startsWith('.') ? path.resolve(path.dirname(file), spec) : req.resolve(spec), seen))
}
// tailwind content 경로는 apps/web 기준 상대 경로다.
process.chdir(WEB)
const globals = path.join(WEB, 'src/app/globals.css')
const css = (await postcss([tailwindcss({ config: path.join(WEB, 'tailwind.config.ts') })]).process(inlineImports(globals), { from: globals })).css

const entry = `import { createElement as h, Suspense, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { WordVaultHub } from './src/components/wordvault/hub/WordVaultHub'
// 「서버 응답」 자원 — 대기 중이면 Promise 를 던져 전환을 붙잡는다.
const settled = (props) => ({ props })
let setResource = null
window.__refreshCount = 0
window.__pending = null
window.__respond = (kind) => {
  const p = window.__pending; if (!p) return false
  window.__pending = null
  p.resolve(kind === 'empty' ? { state: 'ready', data: { total: 0 }, facets: null } : { state: 'error', data: null, facets: null })
  return true
}
window.__router = {
  refresh() {
    window.__refreshCount++
    let resolve
    const promise = new Promise((r) => { resolve = r })
    const res = { promise, props: null }
    promise.then((props) => { res.props = props })
    window.__pending = { resolve }
    setResource(res) // 호출한 쪽(HubReadRetry)의 startTransition 안에서 실행된다
  },
  push() {}, replace() {}, back() {}, prefetch() {},
}
function Server({ res }) {
  if (!res.props) throw res.promise
  return h(WordVaultHub, res.props)
}
function App() {
  const [res, set] = useState(settled({ state: 'error', data: null, facets: null }))
  setResource = set
  return h('main', { className: 'min-h-screen bg-[var(--canvas,var(--bg2))]' },
    h('a', { href: '#', id: 'before' }, '앞 링크'),
    h(Suspense, { fallback: h('p', null, 'SKELETON') }, h(Server, { res })))
}
createRoot(document.getElementById('root')).render(h(App))
`
const shims = {
  'next/navigation': `export const useRouter = () => window.__router
export const usePathname = () => '/wordvault'
export const useSearchParams = () => new URLSearchParams()`,
  'next/image': `import { createElement } from 'react'
export default function Image({ src, alt, fill, priority, sizes, placeholder, blurDataURL, ...rest }) { return createElement('img', { ...rest, src: typeof src === 'string' ? src : '', alt }) }`,
  'next/link': `import { createElement, forwardRef } from 'react'
export default forwardRef(function Link({ href, children, prefetch, ...rest }, ref) { return createElement('a', { ...rest, ref, href: typeof href === 'string' ? href : '#' }, children) })`,
}
shims['vocab-actions'] = `export async function subscribeSet() { return { ok: false } }
export async function unsubscribeSet() { return { ok: false } }`
const r = await build({
  stdin: { contents: entry, resolveDir: WEB, loader: 'tsx' },
  bundle: true, write: false, format: 'iife', platform: 'browser', jsx: 'automatic', target: 'es2020',
  outdir: path.join(OUT, '.esbuild'),
  define: { 'process.env.NODE_ENV': '"production"' },
  loader: { '.css': 'empty' },
  plugins: [{ name: 'harness', setup(b) {
    b.onResolve({ filter: /^next\/(navigation|link|image)$/ }, (a) => ({ path: a.path, namespace: 'shim' }))
    b.onLoad({ filter: /.*/, namespace: 'shim' }, (a) => ({ contents: shims[a.path], loader: 'js', resolveDir: WEB }))
    // 서버 액션(단어장 구독 해제)은 이 하네스가 부르지 않는다 — 번들에 Next 서버 런타임을 끌어오지 않게 대역으로 바꾼다.
    b.onResolve({ filter: /^@\/app\/\(main\)\/library\/vocab\/actions$/ }, () => ({ path: 'vocab-actions', namespace: 'shim' }))
    b.onResolve({ filter: /^@\// }, (a) => b.resolve('./src/' + a.path.slice(2), { kind: a.kind, resolveDir: WEB }))
  } }],
})
const js = r.outputFiles.find((f) => f.path.endsWith('.js')).text
fs.mkdirSync(OUT, { recursive: true })
fs.writeFileSync(path.join(OUT, 'index.html'), `<!DOCTYPE html><html lang="ko" data-skin="tines"><head><meta charset="utf-8"><title>wordvault hub read retry</title><style>${css}</style></head><body><div id="root"></div><script src="./app.js"></script></body></html>`)
fs.writeFileSync(path.join(OUT, 'app.js'), js)

const server = http.createServer((q, s) => {
  const f = path.join(OUT, q.url === '/' ? 'index.html' : q.url.split('?')[0].replace(/^\//, ''))
  if (!f.startsWith(OUT) || !fs.existsSync(f)) { s.writeHead(404); s.end(); return }
  s.writeHead(200, { 'content-type': f.endsWith('.html') ? 'text/html; charset=utf-8' : 'text/javascript' })
  s.end(fs.readFileSync(f))
})
await new Promise((res) => server.listen(0, '127.0.0.1', res))
const URL_ = `http://127.0.0.1:${server.address().port}/`
const browser = await chromium.launch()
const checks = []
const check = (name, ok, detail) => checks.push({ name, ok: !!ok, detail })
const pc = {}

for (const width of [1280, 1440]) {
  const page = await browser.newPage({ viewport: { width, height: 720 } })
  const errors = []
  page.on('pageerror', (e) => errors.push(String(e)))
  await page.goto(URL_)
  await page.waitForSelector('text=다시 불러오기')
  const shots = []
  const shot = async (name) => { const f = path.join(HERE, `pc-${width}-${name}.png`); await page.screenshot({ path: f, fullPage: true }); shots.push(f) }
  const count = () => page.evaluate(() => window.__refreshCount)
  const btn = page.getByRole('button', { name: /다시 불러오기|불러오는 중/ })
  const focusInfo = () => page.evaluate(() => {
    const el = document.activeElement; const cs = getComputedStyle(el); const rc = el.getBoundingClientRect()
    return { tag: el.tagName, text: el.textContent?.trim(), w: rc.width, h: rc.height, ariaDisabled: el.getAttribute('aria-disabled'), outline: `${cs.outlineStyle} ${cs.outlineWidth} ${cs.outlineColor}`, outlineOk: cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0 }
  })

  // 마운트 · 재렌더로 저절로 부르지 않는다
  await page.waitForTimeout(800)
  check(`${width} no refresh on mount`, (await count()) === 0, await count())
  await shot('error')

  // 키보드로 도달 → Enter → 대기 중 · 초점 유지 · 겹친 Enter/Space/클릭은 한 번
  await page.focus('#before')
  await page.keyboard.press('Tab')
  const f0 = await focusInfo()
  check(`${width} Tab reaches retry, 44px, visible focus`, f0.text === '다시 불러오기' && f0.w >= 44 && f0.h >= 44 && f0.outlineOk, f0)
  await page.keyboard.press('Enter')
  await page.keyboard.press('Enter')
  await page.keyboard.press('Space')
  await btn.click({ force: true }) // aria-disabled 단추에 실제 마우스 클릭(Playwright 는 aria-disabled 를 기다리므로 force)
  await page.waitForTimeout(100)
  const f1 = await focusInfo()
  const statusPending = await page.getByRole('status').last().textContent()
  check(`${width} one refresh for repeated pending activations`, (await count()) === 1, await count())
  check(`${width} pending: label/aria-busy/focus kept on control`, f1.tag === 'BUTTON' && f1.text === '불러오는 중' && f1.ariaDisabled === 'true', f1)
  check(`${width} pending status announced, no success claim`, /다시 불러오는 중/.test(statusPending ?? '') && !/(불러왔어요|성공)/.test(statusPending ?? ''), statusPending)
  await shot('pending')

  // 응답: 다시 오류 → 같은 단추로 다시 누를 수 있다
  await page.evaluate(() => window.__respond('error'))
  await page.waitForTimeout(150)
  const f2 = await focusInfo()
  const status2 = await page.getByRole('status').last().textContent()
  check(`${width} error->error remains retryable and focused`, f2.tag === 'BUTTON' && f2.text === '다시 불러오기' && f2.ariaDisabled === 'false', f2)
  check(`${width} error->error says still not counted`, /아직 세지 못했어요/.test(status2 ?? ''), status2)
  await shot('error-again')
  await page.keyboard.press('Enter')
  await page.waitForTimeout(100)
  check(`${width} second explicit retry dispatches`, (await count()) === 2, await count())
  check(`${width} still error UI while pending (no premature ready)`, (await btn.textContent())?.trim() === '불러오는 중' && (await page.locator('text=세지 못했어요').count()) === 1, await btn.textContent())

  // 응답: 준비(진짜 빈 단어장) → 오류 화면과 단추가 사라지고 빈 상태가 그려진다
  await page.evaluate(() => window.__respond('empty'))
  await page.waitForTimeout(200)
  check(`${width} error->ready(real empty): retry gone`, (await btn.count()) === 0 && (await page.locator('text=세지 못했어요').count()) === 0, null)
  check(`${width} ready empty rendered`, (await page.locator('text=SKELETON').count()) === 0 && (await page.locator('main').innerText()).length > 20, (await page.locator('main').innerText()).slice(0, 120))
  const overflow = await page.evaluate(() => ({ doc: document.documentElement.scrollWidth, vw: innerWidth }))
  check(`${width} no horizontal overflow`, overflow.doc <= overflow.vw, overflow)
  await shot('ready-empty')
  check(`${width} no page errors`, errors.length === 0, errors)
  pc[width] = Object.fromEntries(shots.map((f) => [path.basename(f), sha(fs.readFileSync(f))]))
  await page.close()
}
await browser.close()
server.close()

const out = {
  url_origin: 'http://127.0.0.1 (real node http server)',
  sources: Object.fromEntries(['src/components/wordvault/hub/WordVaultHub.tsx', 'src/components/wordvault/hub/HubReadRetry.tsx'].map((f) => [f, sha(fs.readFileSync(path.join(WEB, f)))])),
  app_js_sha256: sha(js),
  checks, pass: checks.filter((c) => c.ok).length, fail: checks.filter((c) => !c.ok).length, pc,
  not_run: ['real authenticated DB reload', 'real Next router.refresh / RSC fetch', 'ready hub with populated data (real-empty ready only)', 'human learner effect'],
}
fs.writeFileSync(path.join(HERE, 'run-result.json'), JSON.stringify(out, null, 2))
console.log(JSON.stringify({ pass: out.pass, fail: out.fail, failed: checks.filter((c) => !c.ok) }, null, 1))
process.exit(out.fail ? 1 : 0)

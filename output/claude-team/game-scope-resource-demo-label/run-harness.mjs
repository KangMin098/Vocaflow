// output/claude-team/game-scope-resource-demo-label/run-harness.mjs
// T-0416 — 실제 SessionFrame + 실제 ResourceContext + 실제 gameResourceContext 를 브라우저 번들로 묶어 Chromium 에서 마운트하고,
// 맛보기 scope 의 subtitle(일반 · 조회 실패)이 세션 브레드크럼(session-position)에 그대로 보이는지 실제 앱 CSS 로 PC 1280 · 1440 에서 잰다.
// 대역: next/navigation(경로 /play/wordblitz) · next/link(<a>). 실제 Auth · DB · 훅(use-word-scope) 없음 — scope 는 고정 값.
//   실행(저장소 루트): node output/claude-team/game-scope-resource-demo-label/run-harness.mjs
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
process.chdir(WEB)
const globals = path.join(WEB, 'src/app/globals.css')
const css = (await postcss([tailwindcss({ config: path.join(WEB, 'tailwind.config.ts') })]).process(inlineImports(globals), { from: globals })).css

const ORDINARY = '내 단어장이 채워지면 내 단어로 바뀌어요'
const FAILURE = '내 단어를 불러오지 못해 맛보기 단어로 놀아요 — 기록되지 않아요'
const entry = `import { createElement as h } from 'react'
import { createRoot } from 'react-dom/client'
import { SessionFrame } from './src/components/layout/SessionFrame'
import { ResourceContext } from './src/components/layout/ResourceContext'
import { gameResourceContext } from './src/lib/game/scope-resource'
const subtitle = new URLSearchParams(location.search).get('subtitle') ?? ''
const scope = { loading: false, kind: 'mine', insufficient: false, demo: true, words: undefined, title: '맛보기', subtitle, chapter: null }
import { useEffect, useState } from 'react'
const resource = gameResourceContext(scope)
// 실제 게임 페이지처럼 scope 로딩이 끝난 뒤(프레임 첫 effect 이후) 브레드크럼을 건다
function Game() { const [ready, setReady] = useState(false); useEffect(() => { const t = setTimeout(() => setReady(true), 0); return () => clearTimeout(t) }, []); return ready ? h(ResourceContext, { resource }) : null }
createRoot(document.getElementById('root')).render(h(SessionFrame, null, h(Game), h('p', null, 'game body')))`
const shims = {
  'next/navigation': `export const useRouter = () => ({ push() {}, replace() {}, back() {}, refresh() {}, prefetch() {} })
export const usePathname = () => '/play/wordblitz'
export const useSearchParams = () => new URLSearchParams()`,
  'next/link': `import { createElement, forwardRef } from 'react'
export default forwardRef(function Link({ href, children, prefetch, ...rest }, ref) { return createElement('a', { ...rest, ref, href: typeof href === 'string' ? href : '#' }, children) })`,
  'next/image': `import { createElement } from 'react'
export default function Image({ src, alt, fill, priority, sizes, ...rest }) { return createElement('img', { ...rest, src: typeof src === 'string' ? src : '', alt }) }`,
}
const SHIM = new RegExp('^(' + Object.keys(shims).map((k) => k.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&')).join('|') + ')$')
const r = await build({
  stdin: { contents: entry, resolveDir: WEB, loader: 'tsx' },
  bundle: true, write: false, format: 'iife', platform: 'browser', jsx: 'automatic', target: 'es2020',
  define: { 'process.env.NODE_ENV': '"production"' },
  loader: { '.css': 'empty' },
  plugins: [{ name: 'harness', setup(b) {
    b.onResolve({ filter: SHIM }, (a) => ({ path: a.path, namespace: 'shim' }))
    b.onLoad({ filter: /.*/, namespace: 'shim' }, (a) => ({ contents: shims[a.path], loader: 'js', resolveDir: WEB }))
    b.onResolve({ filter: /^@\// }, (a) => b.resolve('./src/' + a.path.slice(2), { kind: a.kind, resolveDir: WEB }))
  } }],
})
fs.mkdirSync(OUT, { recursive: true })
fs.writeFileSync(path.join(OUT, 'app.js'), r.outputFiles[0].text)
fs.writeFileSync(path.join(OUT, 'index.html'), `<!DOCTYPE html><html lang="ko" data-skin="tines"><head><meta charset="utf-8"><title>breadcrumb</title><style>${css}</style></head><body><div id="root"></div><script src="app.js"></script></body></html>`)

const server = http.createServer((q, s) => {
  const f = path.join(OUT, q.url.split('?')[0].replace(/^\//, '') || 'index.html')
  if (!f.startsWith(OUT) || !fs.existsSync(f)) { s.writeHead(404); s.end(); return }
  s.writeHead(200, { 'content-type': f.endsWith('.js') ? 'text/javascript; charset=utf-8' : 'text/html; charset=utf-8' })
  s.end(fs.readFileSync(f))
})
await new Promise((res) => server.listen(0, '127.0.0.1', res))
const BASE = `http://127.0.0.1:${server.address().port}/index.html`
const browser = await chromium.launch()
const checks = []
const check = (name, ok, detail) => checks.push({ name, status: ok ? 'pass' : 'fail', detail })
const na = (name, reason) => checks.push({ name, status: 'n/a', reason })
const pc = {}
for (const width of [1280, 1440]) {
  const page = await browser.newPage({ viewport: { width, height: 720 } })
  const errors = []
  page.on('pageerror', (e) => errors.push(String(e)))
  const shots = []
  for (const [k, sub] of [['failure-subtitle', FAILURE], ['ordinary-subtitle', ORDINARY]]) {
    await page.goto(BASE + '?subtitle=' + encodeURIComponent(sub))
    const pos = page.getByTestId('session-position')
    await pos.waitFor({ timeout: 10000 })
    const text = (await pos.innerText()).trim()
    check(`${width} ${k}: breadcrumb position shows scope subtitle`, text === sub, text)
    if (k === 'failure-subtitle') check(`${width} ${k}: no empty-vocabulary claim`, !(await page.locator('body').innerText()).includes(ORDINARY), null)
    const link = page.locator('nav[aria-label="현재 학습 리소스"] a')
    const info = await link.evaluate((el) => { const rc = el.getBoundingClientRect(); return { href: el.getAttribute('href'), aria: el.getAttribute('aria-label'), h: rc.height, w: rc.width } })
    check(`${width} ${k}: label/href unchanged (맛보기 단어 -> /wordvault), aria includes subtitle, 44px`, info.href === '/wordvault' && info.aria.includes('맛보기 단어') && info.aria.includes(sub) && info.h >= 44, info)
    const pr = await pos.evaluate((el) => { const a = el.getBoundingClientRect(); return { right: a.right, vw: innerWidth } })
    const ov = await page.evaluate(() => ({ doc: document.documentElement.scrollWidth, vw: innerWidth }))
    check(`${width} ${k}: no horizontal overflow, position within viewport`, ov.doc <= ov.vw && pr.right <= pr.vw, { ...ov, posRight: pr.right })
    const file = path.join(HERE, `pc-${width}-${k}.png`)
    await page.screenshot({ path: file, fullPage: false })
    shots.push(file)
  }
  check(`${width} no page errors`, errors.length === 0, errors)
  pc[width] = Object.fromEntries(shots.map((f) => [path.basename(f), sha(fs.readFileSync(f))]))
  await page.close()
}
na('keyboard focus ring on breadcrumb link', 'outside the T-0416 required set: link markup/classes unchanged (SessionFrame not touched); only the position text source changed')
na('wording of the failure subtitle itself', 'owned by use-word-scope (T-0397); harness uses a fixed failure string to prove pass-through only')
await browser.close()
server.close()
const out = {
  url_origin: 'http://127.0.0.1 (real node http server)',
  render: 'actual SessionFrame + ResourceContext + gameResourceContext bundled for the browser, mounted in Chromium, actual app CSS',
  sources: { 'src/lib/game/scope-resource.ts': sha(fs.readFileSync(path.join(WEB, 'src/lib/game/scope-resource.ts'))) },
  checks, pass: checks.filter((c) => c.status === 'pass').length, fail: checks.filter((c) => c.status === 'fail').length, na: checks.filter((c) => c.status === 'n/a').length, pc,
  not_run: ['real use-word-scope hook / Auth / DB (scope fixed)', 'actual /play/* page route (frame + ResourceContext composed directly)'],
}
fs.writeFileSync(path.join(HERE, 'run-result.json'), JSON.stringify(out, null, 2))
console.log(JSON.stringify({ pass: out.pass, fail: out.fail, na: out.na, failed: checks.filter((c) => c.status === 'fail') }, null, 1))
process.exit(out.fail ? 1 : 0)

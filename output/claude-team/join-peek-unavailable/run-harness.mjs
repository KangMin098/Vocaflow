// output/claude-team/join-peek-unavailable/run-harness.mjs
// T-0444 — 실제 JoinPage(/join/[code]) → 실제 peekClassByCode 를 node 에서 렌더해 실제 앱 CSS 와 함께 127.0.0.1 + Chromium 으로 띄운다.
// 대역: Supabase 서버 클라이언트(rpc peek_class_by_code 가 오류 · getUser 비로그인). 실제 Auth · DB 없음.
//   실행(저장소 루트): node output/claude-team/join-peek-unavailable/run-harness.mjs
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import http from 'node:http'
import { createRequire } from 'node:module'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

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
process.chdir(WEB) // tailwind content 경로는 apps/web 기준
const globals = path.join(WEB, 'src/app/globals.css')
const css = (await postcss([tailwindcss({ config: path.join(WEB, 'tailwind.config.ts') })]).process(inlineImports(globals), { from: globals })).css


const entry = `import { renderToStaticMarkup } from 'react-dom/server'
import JoinPage from './src/app/(marketing)/join/[code]/page'
export async function renderScenario() { return renderToStaticMarkup(await JoinPage({ params: { code: 'abc234' } })) }`
const shims = {
  '@/lib/supabase/server': `export async function createClient() { return { auth: { getUser: async () => ({ data: { user: null }, error: null }) }, rpc: async (fn) => { globalThis.__rpc = (globalThis.__rpc || []).concat(fn); return { data: null, error: { message: 'harness peek failure' } } }, from() { throw new Error('unexpected table read') } } }`,
  '@/lib/analytics/funnel': `export async function recordFunnel() {}`,
  'next/navigation': `export const useRouter = () => ({ push() {}, replace() {}, back() {}, refresh() {}, prefetch() {} })
export const usePathname = () => '/join/ABC234'
export const useSearchParams = () => new URLSearchParams()
export function redirect(h) { throw new Error('REDIRECT ' + h) }`,
  'next/link': `import { createElement, forwardRef } from 'react'
export default forwardRef(function Link({ href, children, prefetch, ...rest }, ref) { return createElement('a', { ...rest, ref, href: typeof href === 'string' ? href : '#' }, children) })`,
  'next/image': `import { createElement } from 'react'
export default function Image({ src, alt, fill, priority, sizes, placeholder, blurDataURL, ...rest }) { return createElement('img', { ...rest, src: typeof src === 'string' ? src : '', alt }) }`,
  'server-only': ``,
  'next/cache': `export function revalidatePath() {}
export function unstable_noStore() {}`,
  'next/headers': `export function cookies() { return { get() {}, getAll() { return [] }, set() {} } }
export function headers() { return new Headers() }`,
}
const SHIM = new RegExp('^(' + Object.keys(shims).map((k) => k.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&')).join('|') + ')$')
const r = await build({
  stdin: { contents: entry, resolveDir: WEB, loader: 'tsx' },
  bundle: true, write: false, format: 'esm', platform: 'node', jsx: 'automatic', target: 'node20',
  outdir: path.join(OUT, '.esbuild'),
  external: ['react', 'react-dom', 'react-dom/server', 'react/jsx-runtime'],
  loader: { '.css': 'empty' },
  banner: { js: "import { createRequire as __cr } from 'node:module'; const require = __cr(import.meta.url);" },
  plugins: [{ name: 'harness', setup(b) {
    b.onResolve({ filter: SHIM }, (a) => ({ path: a.path, namespace: 'shim' }))
    b.onLoad({ filter: /.*/, namespace: 'shim' }, (a) => ({ contents: shims[a.path], loader: 'js', resolveDir: WEB }))
    b.onResolve({ filter: /^@\// }, (a) => b.resolve('./src/' + a.path.slice(2), { kind: a.kind, resolveDir: WEB }))
  } }],
})
fs.mkdirSync(OUT, { recursive: true })
const serverJs = path.join(WEB, '.t0444-render.mjs')
fs.writeFileSync(serverJs, r.outputFiles[0].text)
let mod
try { mod = await import(pathToFileURL(serverJs).href) } finally { fs.rmSync(serverJs, { force: true }) }
const html = await mod.renderScenario()
fs.writeFileSync(path.join(OUT, 'join-peek-unavailable.html'), `<!DOCTYPE html><html lang="ko" data-skin="tines"><head><meta charset="utf-8"><title>join</title><style>${css}</style></head><body>${html}</body></html>`)
const checks = []
const check = (name, ok, detail) => checks.push({ name, ok: !!ok, detail })
check('peek rpc executed once', JSON.stringify(globalThis.__rpc) === JSON.stringify(['peek_class_by_code']), globalThis.__rpc)
const server = http.createServer((q, s) => {
  const f = path.join(OUT, q.url.split('?')[0].replace(/^\//, ''))
  if (!f.startsWith(OUT) || !fs.existsSync(f)) { s.writeHead(404); s.end(); return }
  s.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); s.end(fs.readFileSync(f))
})
await new Promise((res) => server.listen(0, '127.0.0.1', res))
const BASE = `http://127.0.0.1:${server.address().port}/`
const browser = await chromium.launch()
const pc = {}
for (const width of [1280, 1440]) {
  const page = await browser.newPage({ viewport: { width, height: 900 } })
  const errors = []
  page.on('pageerror', (e) => errors.push(String(e)))
  await page.goto(BASE + 'join-peek-unavailable.html')
  const text = await page.locator('body').innerText()
  check(`${width}: unavailable copy, no wrong-code blame`, text.includes('지금은 초대를 확인하지 못했어요') && !text.includes('찾지 못했어요') && !text.includes('코드가 맞는지'), text.slice(0, 300))
  check(`${width}: only link is retry to same invite`, JSON.stringify(await page.locator('a').evaluateAll((as) => as.map((x) => x.getAttribute('href')))) === JSON.stringify(['/join/ABC234']), null)
  await page.keyboard.press('Tab')
  const f = await page.evaluate(() => { const el = document.activeElement; const cs = getComputedStyle(el); const rc = el.getBoundingClientRect(); return { testid: el.getAttribute('data-testid'), text: el.textContent, h: rc.height, w: rc.width, outline: `${cs.outlineStyle} ${cs.outlineWidth}` } })
  check(`${width}: keyboard reaches retry, 44px, visible focus`, f.testid === 'join-peek-retry' && f.text.trim() === '다시 확인하기' && f.h >= 44 && f.w >= 44 && !f.outline.startsWith('none') && parseFloat(f.outline.split(' ')[1]) > 0, f)
  const ov = await page.evaluate(() => ({ doc: document.documentElement.scrollWidth, vw: innerWidth }))
  check(`${width}: no horizontal overflow`, ov.doc <= ov.vw, ov)
  const file = path.join(HERE, `pc-${width}-join-peek-unavailable.png`)
  await page.screenshot({ path: file, fullPage: true })
  check(`${width} no page errors`, errors.length === 0, errors)
  pc[width] = { [path.basename(file)]: sha(fs.readFileSync(file)) }
  await page.close()
}
await browser.close(); server.close()
const out = {
  url_origin: 'http://127.0.0.1 (real node http server)',
  render: 'actual JoinPage -> actual peekClassByCode; Supabase server client stubbed (peek rpc errors, signed out); actual app CSS; focus after keyboard Tab',
  sources: Object.fromEntries(['src/app/(marketing)/join/[code]/page.tsx', 'src/lib/teacher/class-actions.ts'].map((p) => [p, sha(fs.readFileSync(path.join(WEB, p)))])),
  checks, pass: checks.filter((c) => c.ok).length, fail: checks.filter((c) => !c.ok).length, pc,
  not_run: ['real Supabase Auth/DB', 'client hydration (static server HTML only)', 'clicking retry / Next navigation', 'marketing layout chrome (page rendered without layout)'],
}
fs.writeFileSync(path.join(HERE, 'run-result.json'), JSON.stringify(out, null, 2))
console.log(JSON.stringify({ pass: out.pass, fail: out.fail, failed: checks.filter((c) => !c.ok) }, null, 1))
process.exit(out.fail ? 1 : 0)

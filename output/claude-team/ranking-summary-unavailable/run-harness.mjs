// output/claude-team/ranking-summary-unavailable/run-harness.mjs
// T-0482 — 실제 /arcade/ranking 페이지(서버 구성 요소) → 실제 fetchRankSummary · fetchLeaderboard · RankingBoard 를 node 에서 렌더해
// 실제 앱 CSS(+ 페이지 인라인 CSS)와 함께 127.0.0.1 + Chromium 으로 띄운다. 대역: 서버 Supabase(getUser 로그인 · game_rank_summary 오류). 실제 Auth · DB 없음.
//   실행(저장소 루트): node output/claude-team/ranking-summary-unavailable/run-harness.mjs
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
import RankingPage from './src/app/(main)/arcade/ranking/page'
export async function renderScenario() { return renderToStaticMarkup(await RankingPage({ searchParams: { period: 'week' } })) }`
const shims = {
  '@/lib/supabase/server': `export async function createClient() { return { auth: { getUser: async () => ({ data: { user: { id: 'learner-1' } }, error: null }) }, rpc: async (fn) => { globalThis.__rpc = (globalThis.__rpc || []).concat(fn); if (fn === 'game_rank_summary') return { data: null, error: { message: 'harness summary failure' } }; return { data: [], error: null } } } }`,
  '@/lib/analytics/funnel': `export async function recordFunnel() {}`,
  'next/navigation': `export const useRouter = () => ({ push() {}, replace() {}, back() {}, refresh() {}, prefetch() {} })
export const usePathname = () => '/arcade/ranking'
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
const serverJs = path.join(WEB, '.t0482-render.mjs')
fs.writeFileSync(serverJs, r.outputFiles[0].text)
let mod
try { mod = await import(pathToFileURL(serverJs).href) } finally { fs.rmSync(serverJs, { force: true }) }
const html = await mod.renderScenario()
fs.writeFileSync(path.join(OUT, 'ranking-summary-unavailable.html'), `<!DOCTYPE html><html lang="ko" data-skin="tines"><head><meta charset="utf-8"><title>ranking</title><style>${css}</style></head><body>${html}</body></html>`)
const checks = []
const check = (name, ok, detail) => checks.push({ name, ok: !!ok, detail })
check('summary rpc executed once', (globalThis.__rpc || []).filter((x) => x === 'game_rank_summary').length === 1, globalThis.__rpc)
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
  const page = await browser.newPage({ viewport: { width, height: 1000 } })
  const errors = []
  page.on('pageerror', (e) => errors.push(String(e)))
  await page.goto(BASE + 'ranking-summary-unavailable.html')
  const text = await page.locator('body').innerText()
  check(`${width}: failure status shown, no empty claim`, text.includes('지금은 내 기록을 불러오지 못했어요') && !text.includes('이 기간에는 아직 기록이 없어요'), text.slice(0, 400))
  check(`${width}: role=status`, (await page.locator('[role=status][data-testid=rank-summary-unavailable]').count()) === 1, null)
  const retry = page.getByTestId('rank-summary-retry')
  check(`${width}: retry href same period`, (await retry.getAttribute('href')) === '/arcade/ranking?period=week', await retry.getAttribute('href'))
  await retry.focus()
  const f = await page.evaluate(() => { const el = document.activeElement; const cs = getComputedStyle(el); const rc = el.getBoundingClientRect(); return { testid: el.getAttribute('data-testid'), h: rc.height, w: rc.width, outline: `${cs.outlineStyle} ${cs.outlineWidth}` } })
  check(`${width}: retry 44px`, f.testid === 'rank-summary-retry' && f.h >= 44 && f.w >= 44, f)
  check(`${width}: boards still rendered`, text.includes('게임별 순위'), null)
  const ov = await page.evaluate(() => ({ doc: document.documentElement.scrollWidth, vw: innerWidth }))
  check(`${width}: no horizontal overflow`, ov.doc <= ov.vw, ov)
  const file = path.join(HERE, `pc-${width}-ranking-summary-unavailable.png`)
  await page.screenshot({ path: file, fullPage: true })
  check(`${width} no page errors`, errors.length === 0, errors)
  pc[width] = { [path.basename(file)]: sha(fs.readFileSync(file)) }
  await page.close()
}
await browser.close(); server.close()
const out = {
  url_origin: 'http://127.0.0.1 (real node http server)',
  render: 'actual ArcadeRankingPage -> actual fetchRankSummary/fetchLeaderboard -> actual RankingBoard; Supabase server client stubbed (signed in, summary rpc errors); actual app CSS + page inline CSS',
  sources: Object.fromEntries(['src/app/(main)/arcade/ranking/page.tsx', 'src/lib/game/ranking.ts'].map((p) => [p, sha(fs.readFileSync(path.join(WEB, p)))])),
  checks, pass: checks.filter((c) => c.ok).length, fail: checks.filter((c) => !c.ok).length, pc,
  not_run: ['real Supabase Auth/DB', 'client hydration (static server HTML only)', 'focus-visible ring (programmatic focus; ring style asserted by CSS rule only)', 'Next navigation on retry'],
}
fs.writeFileSync(path.join(HERE, 'run-result.json'), JSON.stringify(out, null, 2))
console.log(JSON.stringify({ pass: out.pass, fail: out.fail, failed: checks.filter((c) => !c.ok) }, null, 1))
process.exit(out.fail ? 1 : 0)

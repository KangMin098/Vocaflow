// output/claude-team/ranking-board-read-failure/run-harness.mjs
// T-0515 — 실제 /arcade/ranking 페이지 → 실제 fetchLeaderboard → 실제 RankingBoard 를 섞인 결과(행 · 오류 · 예외 · 배열 아님 · 빈)로 node 에서 렌더해
// 실제 앱 CSS(+ 인라인 RANKING_CSS · PAGE_CSS)와 함께 127.0.0.1 + Chromium 으로 띄운다. 대역: 서버 Supabase(getUser 로그인 · rpc). 실제 Auth · DB 없음.
//   실행(저장소 루트): node output/claude-team/ranking-board-read-failure/run-harness.mjs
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
  '@/lib/supabase/server': `export async function createClient() { return { auth: { getUser: async () => ({ data: { user: { id: 'learner-1' } }, error: null }) }, rpc: async (fn, args) => { globalThis.__rpc = (globalThis.__rpc || []).concat(fn + ':' + (args && args.p_module || '')); if (fn === 'game_rank_summary') return { data: [{ module: 'cascade', best_score: 900, plays: 3, my_rank: 1, player_count: 2, percentile: null }], error: null }; const m = args.p_module; if (m === 'ghost-race') return { data: null, error: { message: 'harness error' } }; if (m === 'word-economy') throw new Error('harness reject'); if (m === 'wordfall-cadence') return { data: { x: 1 }, error: null }; if (m === 'cascade') return { data: [{ rank: 1, label: 'Mina', best_score: 900, plays: 3, best_accuracy: null, last_played: null, is_me: true, player_count: 2 }, { rank: 2, label: 'Joon', best_score: 700, plays: 1, best_accuracy: null, last_played: null, is_me: false, player_count: 2 }], error: null }; return { data: [], error: null } } } }`,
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
const serverJs = path.join(WEB, '.t0515-render.mjs')
fs.writeFileSync(serverJs, r.outputFiles[0].text)
let mod
try { mod = await import(pathToFileURL(serverJs).href) } finally { fs.rmSync(serverJs, { force: true }) }
const html = await mod.renderScenario()
fs.writeFileSync(path.join(OUT, 'ranking-board-mixed.html'), `<!DOCTYPE html><html lang="ko" data-skin="tines"><head><meta charset="utf-8"><title>ranking</title><style>${css}</style></head><body>${html}</body></html>`)
const checks = []
const check = (name, ok, detail) => checks.push({ name, ok: !!ok, detail })
check('6 leaderboard reads + 1 summary', (globalThis.__rpc || []).filter((x) => x.startsWith('game_leaderboard')).length === 6 && (globalThis.__rpc || []).filter((x) => x.startsWith('game_rank_summary')).length === 1, globalThis.__rpc)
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
  await page.goto(BASE + 'ranking-board-mixed.html')
  const text = await page.locator('body').innerText()
  const failedBoards = page.locator('section.rk:has([data-testid=ranking-board-unavailable])')
  check(`${width}: exactly 3 failed boards (error/throw/non-array)`, (await failedBoards.count()) === 3, await failedBoards.evaluateAll((els) => els.map((e) => e.getAttribute('aria-label'))))
  check(`${width}: failed boards make no first-record/player claim`, (await failedBoards.evaluateAll((els) => els.every((e) => !e.textContent.includes('첫 기록') && !e.textContent.includes('참가자')))), null)
  check(`${width}: success board still shows rows`, (await page.locator('section.rk[aria-label="Cascade 순위표"]').innerText()).includes('Mina'), null)
  check(`${width}: true-empty boards keep first-record copy`, (text.match(/첫 기록을 남기면/g) || []).length === 2, (text.match(/첫 기록을 남기면/g) || []).length)
  check(`${width}: summary intact`, text.includes('플레이한 게임') && !text.includes('지금은 내 기록을 불러오지 못했어요'), null)
  const hrefs = await page.locator('[data-testid=ranking-board-retry]').evaluateAll((els) => els.map((e) => e.getAttribute('href')))
  check(`${width}: retry anchors → same period`, hrefs.length === 3 && hrefs.every((h) => h === '/arcade/ranking?period=week'), hrefs)
  await page.locator('[data-testid=ranking-board-retry]').first().focus()
  await page.keyboard.press('Shift+Tab')
  await page.keyboard.press('Tab')
  const f = await page.evaluate(() => { const el = document.activeElement; const cs = getComputedStyle(el); const rc = el.getBoundingClientRect(); return { testid: el.getAttribute('data-testid'), tag: el.tagName, h: rc.height, w: rc.width, outline: `${cs.outlineStyle} ${cs.outlineWidth}` } })
  check(`${width}: keyboard reaches retry, 44px, visible focus`, f.testid === 'ranking-board-retry' && f.tag === 'A' && f.h >= 44 && f.w >= 44 && !f.outline.startsWith('none') && parseFloat(f.outline.split(' ')[1]) > 0, f)
  const ov = await page.evaluate(() => ({ doc: document.documentElement.scrollWidth, vw: innerWidth }))
  check(`${width}: no horizontal overflow`, ov.doc <= ov.vw, ov)
  const file = path.join(HERE, `pc-${width}-ranking-board-mixed.png`)
  await page.screenshot({ path: file, fullPage: true })
  check(`${width} no page errors`, errors.length === 0, errors)
  pc[width] = { [path.basename(file)]: sha(fs.readFileSync(file)) }
  await page.close()
}
await browser.close(); server.close()
const out = {
  url_origin: 'http://127.0.0.1 (real node http server)',
  render: 'actual ArcadeRankingPage -> actual fetchLeaderboard x6 (rows/error/throw/non-array/empty x2) -> actual RankingBoard; summary succeeds; actual app CSS + inline CSS; focus by keyboard Tab',
  sources: Object.fromEntries(['src/app/(main)/arcade/ranking/page.tsx', 'src/lib/game/ranking.ts', 'src/components/game/RankingBoard.tsx'].map((p) => [p, sha(fs.readFileSync(path.join(WEB, p)))])),
  checks, pass: checks.filter((c) => c.ok).length, fail: checks.filter((c) => !c.ok).length, pc,
  not_run: ['real Supabase Auth/DB', 'client hydration (static server HTML only)', 'real document reload on retry against live Next/Supabase', 'hydration'],
}
fs.writeFileSync(path.join(HERE, 'run-result.json'), JSON.stringify(out, null, 2))
console.log(JSON.stringify({ pass: out.pass, fail: out.fail, failed: checks.filter((c) => !c.ok) }, null, 1))
process.exit(out.fail ? 1 : 0)

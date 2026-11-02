// output/claude-team/library-scripts-auth-read/run-harness.mjs
// T-0422 — 실제 LibraryScriptsResolve(서버 구성 요소)를 node 에서 렌더해 실제 앱 CSS 와 함께 127.0.0.1 + Chromium 으로 띄운다.
// 대역: supabase(글 읽기 성공 · getUser 오류/거부/세션 없음), startArticleLearning(호출 수), redirect(기록), 단어장 미리보기.
// 하네스 전용 변형 하나: React 18 에 없는 서버 `cache` 를 항등 함수로 바꿔 번들한다(요청 범위 캐시는 대상이 아니다).
// 실제 Auth · DB 없음. PC 1280 · 1440 에서 Tab 도달 · 초점 링 · 44px · 잘림 · 가로 넘침 · 페이지 오류 · 이동 안 함을 잰다.
//   실행(저장소 루트): node output/claude-team/library-scripts-auth-read/run-harness.mjs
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
const PAGE = path.join(WEB, 'src/app/(main)/library/scripts/[bookId]/page.tsx')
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

const ID = '267ef969-2a3a-4dc9-b6b7-a85246df543f'
const entry = `import { renderToStaticMarkup } from 'react-dom/server'
import Page from './src/app/(main)/library/scripts/[bookId]/page'
export async function renderScenario(mode) {
  globalThis.__mode = mode; globalThis.__getUser = 0; globalThis.__start = 0; globalThis.__redirects = []
  try {
    const el = await Page({ params: { bookId: '${ID}' } })
    return { html: renderToStaticMarkup(el), getUser: globalThis.__getUser, start: globalThis.__start, redirects: globalThis.__redirects }
  } catch (e) {
    return { html: '', getUser: globalThis.__getUser, start: globalThis.__start, redirects: globalThis.__redirects, thrown: String(e.message) }
  }
}`
const ROW = { id: ID, title: 'Harbor Lights', author: 'A. Writer', content: 'The harbor lights were the first thing the sailors saw.\n\nThey came home slowly, one boat at a time.', source: 'src', source_url: 'https://example.org/a', feed_label: 'Feed', published_at: '2026-01-01', word_count: 300, reading_minutes: 2, cefr_level: 'B1', article_v_level: 5, license_class: 'public_domain' }
const shims = {
  '@/lib/supabase/server': `const ROW = ${JSON.stringify(ROW)}
export async function createClient() {
  const chain = {}
  for (const k of ['select', 'eq', 'neq', 'limit']) chain[k] = () => chain
  chain.maybeSingle = async () => ({ data: ROW, error: null })
  chain.then = (res) => res({ data: [], error: null })
  return { from: () => chain, auth: { getUser: async () => {
    globalThis.__getUser++
    const m = globalThis.__mode
    if (m === 'auth-throw') throw new Error('harness getUser rejection')
    if (m === 'auth-error') return { data: { user: null }, error: { name: 'AuthApiError', message: 'harness' } }
    if (m === 'auth-error-user') return { data: { user: { id: 'u1' } }, error: { name: 'AuthApiError', message: 'harness' } }
    if (m === 'session-missing') return { data: { user: null }, error: { name: 'AuthSessionMissingError', message: 'harness' } }
    return { data: { user: null }, error: null }
  } } }
}`,
  '@/lib/articles/start-learning': `export async function startArticleLearning() { globalThis.__start++; return { ok: false } }`,
  '@/lib/library/article-vocab': `export async function fetchArticleVocabPreview() { return null }`,
  'next/navigation': `export function redirect(href) { globalThis.__redirects.push(href); throw new Error('REDIRECT ' + href) }
export function notFound() { throw new Error('NOT_FOUND') }`,
  'next/link': `import { createElement, forwardRef } from 'react'
export default forwardRef(function Link({ href, children, prefetch, ...rest }, ref) { return createElement('a', { ...rest, ref, href: typeof href === 'string' ? href : '#', 'data-prefetch': String(prefetch) }, children) })`,
  'server-only': ``,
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
    b.onLoad({ filter: /library[\\/]scripts[\\/]\[bookId\][\\/]page\.tsx$/ }, (a) => {
      const src = fs.readFileSync(a.path, 'utf8')
      if (!src.includes("import { cache } from 'react'")) throw new Error('cache import not found')
      return { contents: src.replace("import { cache } from 'react'", 'const cache = (fn) => fn'), loader: 'tsx', resolveDir: path.dirname(a.path) }
    })
  } }],
})
fs.mkdirSync(OUT, { recursive: true })
const serverJs = path.join(WEB, '.t0418-render.mjs')
fs.writeFileSync(serverJs, r.outputFiles[0].text)
let mod
try { mod = await import(pathToFileURL(serverJs).href) } finally { fs.rmSync(serverJs, { force: true }) }

const rendered = {}
const SHOW = ['auth-error', 'auth-throw']
for (const m of ['auth-error', 'auth-throw', 'auth-error-user', 'session-missing', 'guest']) rendered[m] = await mod.renderScenario(m)
for (const k of SHOW) fs.writeFileSync(path.join(OUT, `${k}.html`), `<!DOCTYPE html><html lang="ko" data-skin="tines"><head><meta charset="utf-8"><title>${k}</title><style>${css}</style></head><body><a href="#" id="before">앞 링크</a><main>${rendered[k].html}</main></body></html>`)

const checks = []
const check = (category, name, ok, detail) => checks.push({ category, name, status: ok ? 'pass' : 'fail', detail })
for (const k of ['auth-error', 'auth-throw', 'auth-error-user']) {
  const v = rendered[k]
  check('states', `${k}: preview kept, identity notice, no login CTA, no redirect, startArticleLearning 0`, v.redirects.length === 0 && !v.thrown && v.start === 0 && v.getUser === 1 && v.html.includes('Harbor Lights') && v.html.includes('article-identity-unavailable') && !v.html.includes('/login?') && !v.html.includes('이 글로 학습 시작'), { redirects: v.redirects, start: v.start, getUser: v.getUser, thrown: v.thrown })
}
for (const k of ['session-missing', 'guest']) {
  const v = rendered[k]
  check('states', `${k}: confirmed guest keeps login CTA, no identity notice`, v.html.includes('이 글로 학습 시작') && v.html.includes('/login?') && !v.html.includes('article-identity-unavailable') && v.start === 0, { start: v.start })
}

const server = http.createServer((q, s) => {
  const f = path.join(OUT, q.url.split('?')[0].replace(/^\//, ''))
  if (!f.startsWith(OUT) || !fs.existsSync(f)) { s.writeHead(404); s.end(); return }
  s.writeHead(200, { 'content-type': 'text/html; charset=utf-8' })
  s.end(fs.readFileSync(f))
})
await new Promise((res) => server.listen(0, '127.0.0.1', res))
const BASE = `http://127.0.0.1:${server.address().port}/`
const browser = await chromium.launch()
const pc = {}
for (const width of [1280, 1440]) {
  const page = await browser.newPage({ viewport: { width, height: 720 } })
  const errors = []
  page.on('pageerror', (e) => errors.push(String(e)))
  const shots = []
  for (const k of SHOW) {
    await page.goto(BASE + `${k}.html`)
    const text = await page.locator('main').innerText()
    check('render', `${width} ${k}: preview + identity notice rendered`, (await page.getByTestId('article-identity-unavailable').count()) === 1 && (await page.getByRole('status').count()) >= 1 && text.includes('Harbor Lights') && text.includes('The harbor lights'), text.slice(0, 160))
    check('readability_hierarchy', `${width} ${k}: article title then body then notice then action; one h1`, /Harbor Lights[\s\S]*The harbor lights[\s\S]*로그인 상태를 확인하지 못했어요[\s\S]*로그아웃된 게 아니에요[\s\S]*이 글 다시 열기/.test(text) && (await page.locator('main h1').count()) === 1, text.slice(-260))
    check('states', `${width} ${k}: no guest login CTA visible`, (await page.locator('main a[href^="/login"]').count()) === 0 && !text.includes('이 글로 학습 시작'), null)
    await page.focus('#before')
    const order = []
    let f = null
    for (let i = 0; i < 20; i++) {
      await page.keyboard.press('Tab')
      f = await page.evaluate(() => {
        const el = document.activeElement; const cs = getComputedStyle(el); const rc = el.getBoundingClientRect()
        return { tag: el.tagName, testid: el.getAttribute('data-testid'), href: el.getAttribute('href'), text: el.textContent.trim(), w: rc.width, h: rc.height, boxShadow: cs.boxShadow }
      })
      order.push(f.href)
      if (f.testid === 'article-identity-reopen') break
    }
    check('journey_interaction', `${width} ${k}: Tab reaches reopen; native <a> to /library/scripts/<id>`, f?.testid === 'article-identity-reopen' && f.tag === 'A' && f.href === `/library/scripts/${ID}` && f.text === '이 글 다시 열기', { order, f })
    const ringVisible = !!f && f.boxShadow && f.boxShadow !== 'none'
    check('accessibility', `${width} ${k}: reopen focus ring visible, target >= 44px`, ringVisible && f.h >= 44 && f.w >= 44, { boxShadow: f?.boxShadow, w: f?.w, h: f?.h })
    const clip = await page.evaluate(() => [...document.querySelectorAll('[data-testid="article-identity-unavailable"] p, [data-testid="article-identity-unavailable"] a, main h1')].map((el) => ({ t: el.textContent.trim().slice(0, 20), clipped: el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1 })).filter((x) => x.clipped))
    check('layout_pc', `${width} ${k}: no clipped text (notice, reopen, title)`, clip.length === 0, clip)
    const ov = await page.evaluate(() => ({ doc: document.documentElement.scrollWidth, vw: innerWidth }))
    check('layout_pc', `${width} ${k}: horizontal overflow 0`, ov.doc - ov.vw <= 0, ov)
    const ds = await page.evaluate(() => {
      const a = document.querySelector('[data-testid="article-identity-reopen"]'); const cs = getComputedStyle(a)
      const sec = document.querySelector('[data-testid="article-identity-unavailable"]')
      return { cls: a.className, bg: cs.backgroundColor, secCls: sec.className }
    })
    check('design_system', `${width} ${k}: reopen uses existing --ju CTA tokens; notice uses the same section style as the guest CTA block`, /bg-\[var\(--ju\)\]/.test(ds.cls) && /text-\[var\(--on-ju\)\]/.test(ds.cls) && /rounded-\[var\(--r-sm\)\]/.test(ds.cls) && ds.bg !== 'rgba(0, 0, 0, 0)' && /bg-\[var\(--bg2\)\]/.test(ds.secCls) && /rounded-\[var\(--r-md\)\]/.test(ds.secCls), ds)
    const file = path.join(HERE, `pc-${width}-${k}.png`)
    await page.focus('[data-testid="article-identity-reopen"]')
    await page.locator('[data-testid="article-identity-unavailable"]').scrollIntoViewIfNeeded()
    await page.screenshot({ path: file, fullPage: true })
    shots.push(file)
  }
  check('render', `${width} page errors 0`, errors.length === 0, errors)
  pc[width] = Object.fromEntries(shots.map((f) => [path.basename(f), sha(fs.readFileSync(f))]))
  await page.close()
}
await browser.close()
server.close()
// visual_regression — 오류와 거부 는 같은 화면이어야 한다(같은 폭의 스크린샷 바이트 동일)
for (const w of [1280, 1440]) check('visual_regression', `${w}: auth-error and auth-throw render identically`, pc[w][`pc-${w}-auth-error.png`] === pc[w][`pc-${w}-auth-throw.png`], pc[w])

const gate = {}
for (const c of checks) gate[c.category] = gate[c.category] === 'fail' || c.status === 'fail' ? 'fail' : 'pass'
gate.navigation_progress = { status: 'n/a', reason: 'single preview screen with no progress or multi-step navigation; reopen is a native <a> to the same URL (document navigation not clicked in the harness)' }
gate.design_acceptance = { status: 'n/a', reason: 'no new visual design: the notice reuses the guest CTA section style and --ju CTA tokens inside the existing preview; no design spec/reference to accept against' }
const out = {
  url_origin: 'http://127.0.0.1 (real node http server)',
  render: 'actual LibraryScriptsResolve rendered in node (renderToStaticMarkup) with actual app CSS (globals.css + tailwind.config.ts); harness-only: React cache -> identity',
  sources: { 'src/app/(main)/library/scripts/[bookId]/page.tsx': sha(fs.readFileSync(PAGE)) },
  gate, checks, pass: checks.filter((c) => c.status === 'pass').length, fail: checks.filter((c) => c.status === 'fail').length, pc,
  not_run: ['real Supabase read / Auth (controlled doubles)', 'Next.js request pipeline and actual document navigation on clicking reopen', 'client hydration (static server HTML)'],
}
fs.writeFileSync(path.join(HERE, 'run-result.json'), JSON.stringify(out, null, 2))
console.log(JSON.stringify({ gate, pass: out.pass, fail: out.fail, failed: checks.filter((c) => c.status === 'fail') }, null, 1))
process.exit(out.fail ? 1 : 0)

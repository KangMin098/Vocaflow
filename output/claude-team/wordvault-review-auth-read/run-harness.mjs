// output/claude-team/wordvault-review-auth-read/run-harness.mjs
// T-0405 — 실제 WordVaultReviewPage(서버 구성 요소) + 실제 WordVaultStudyClient 를 node 에서 렌더해, 그 HTML 을 실제 앱 CSS 와 함께
// 127.0.0.1 + Chromium 으로 띄운다. 대역: getUser(오류 · 예외 · 세션 없음), redirect(기록), 단어 조회(호출 수), 신원 게이트(통과).
// 실제 Auth · DB 없음. PC 1280 · 1440 에서 문구 · 키보드 도달 · 44px · 초점 · 가로 넘침을 잰다.
//   실행(저장소 루트): node output/claude-team/wordvault-review-auth-read/run-harness.mjs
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
import Page from './src/app/(main)/wordvault/review/page'
export async function renderScenario(s) {
  globalThis.__auth = s
  globalThis.__reads = 0
  globalThis.__redirects = []
  try {
    const el = await Page({ searchParams: s.searchParams })
    return { html: renderToStaticMarkup(el), reads: globalThis.__reads, redirects: globalThis.__redirects }
  } catch (e) {
    return { html: '', reads: globalThis.__reads, redirects: globalThis.__redirects, thrown: String(e.message) }
  }
}`
const shims = {
  '@/lib/supabase/server': `export async function createClient() { return { auth: { getUser: async () => { const a = globalThis.__auth; if (a.throws) throw new Error('harness getUser rejection'); return { data: { user: a.user ? { id: a.user } : null }, error: a.error ? { name: a.error, message: 'harness' } : null } } } } }`,
  '@/lib/wordvault/study-queries': `export async function fetchStudyVocabularies() { globalThis.__reads++; return [] }`,
  '@/components/wordvault/WordVaultBrowseClient': `export function WordVaultViewerGate({ children }) { return children }`,
  'next/navigation': `export function redirect(href) { globalThis.__redirects.push(href); throw new Error('REDIRECT ' + href) }
export const useRouter = () => ({ push() {}, replace() {}, back() {}, refresh() {}, prefetch() {} })
export const usePathname = () => '/wordvault/review'
export const useSearchParams = () => new URLSearchParams()`,
  'next/link': `import { createElement, forwardRef } from 'react'
export default forwardRef(function Link({ href, children, prefetch, ...rest }, ref) { return createElement('a', { ...rest, ref, href: typeof href === 'string' ? href : '#' }, children) })`,
  'next/image': `import { createElement } from 'react'
export default function Image({ src, alt, fill, priority, sizes, placeholder, blurDataURL, ...rest }) { return createElement('img', { ...rest, src: typeof src === 'string' ? src : '', alt }) }`,
  'server-only': ``,
}
const SHIM = new RegExp('^(' + Object.keys(shims).map((k) => k.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&')).join('|') + ')$')
const r = await build({
  stdin: { contents: entry, resolveDir: WEB, loader: 'tsx' },
  bundle: true, write: false, format: 'esm', platform: 'node', jsx: 'automatic', target: 'node20',
  outdir: path.join(OUT, '.esbuild'),
  external: ['react', 'react-dom', 'react-dom/server', 'react/jsx-runtime'],
  loader: { '.css': 'empty' },
  // CJS 의존성(lucide-react 등)의 require('react') 를 ESM 번들에서 풀게 한다
  banner: { js: "import { createRequire as __cr } from 'node:module'; const require = __cr(import.meta.url);" },
  plugins: [{ name: 'harness', setup(b) {
    b.onResolve({ filter: SHIM }, (a) => ({ path: a.path, namespace: 'shim' }))
    b.onLoad({ filter: /.*/, namespace: 'shim' }, (a) => ({ contents: shims[a.path], loader: 'js', resolveDir: WEB }))
    b.onResolve({ filter: /^@\// }, (a) => b.resolve('./src/' + a.path.slice(2), { kind: a.kind, resolveDir: WEB }))
  } }],
})
fs.mkdirSync(OUT, { recursive: true })
const serverJs = path.join(WEB, '.t0405-render.mjs') // react 를 apps/web 의 node_modules 에서 풀기 위해 잠깐 둔다
fs.writeFileSync(serverJs, r.outputFiles[0].text)
let mod
try { mod = await import(pathToFileURL(serverJs).href) } finally { fs.rmSync(serverJs, { force: true }) }

const MAP = { from: 'map', task: 'vocab' }
const scenarios = {
  'map-auth-error': { user: null, error: 'AuthApiError', searchParams: MAP },
  'map-auth-throw': { throws: true, searchParams: MAP },
  'plain-auth-error': { user: null, error: 'AuthApiError', searchParams: {} },
  'map-session-missing': { user: null, error: 'AuthSessionMissingError', searchParams: MAP },
}
const rendered = {}
for (const [k, s] of Object.entries(scenarios)) rendered[k] = await mod.renderScenario(s)
for (const [k, v] of Object.entries(rendered)) {
  if (!v.html) continue
  fs.writeFileSync(path.join(OUT, `${k}.html`), `<!DOCTYPE html><html lang="ko" data-skin="tines"><head><meta charset="utf-8"><title>${k}</title><style>${css}</style></head><body><a href="#" id="before">앞 링크</a><main>${v.html}</main></body></html>`)
}

const checks = []
const check = (name, ok, detail) => checks.push({ name, ok: !!ok, detail })
// 서버 결과(브라우저와 무관) — 오류 · 예외는 이동 없음 · 단어 조회 0회, 세션 없음은 지도 문맥 보존 로그인 이동
for (const k of ['map-auth-error', 'map-auth-throw', 'plain-auth-error']) {
  check(`${k}: no login redirect, reads 0`, rendered[k].redirects.length === 0 && rendered[k].reads === 0 && !rendered[k].thrown, rendered[k].redirects)
}
const sm = rendered['map-session-missing']
const nextParam = sm.redirects[0] ? new URL(sm.redirects[0], 'http://x').searchParams.get('next') : null
check('map-session-missing: login redirect keeps map context', sm.redirects.length === 1 && /^\/wordvault\/review\?/.test(nextParam ?? '') && /from=map/.test(nextParam ?? '') && sm.reads === 0, { redirect: sm.redirects[0], next: nextParam })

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
  for (const k of ['map-auth-error', 'map-auth-throw', 'plain-auth-error']) {
    await page.goto(BASE + `${k}.html`)
    const text = await page.locator('main').innerText()
    check(`${width} ${k}: honest load-failed, not login`, (await page.getByTestId('vocab-load-failed').count()) === 1 && (await page.getByRole('alert').count()) >= 1 && !/로그인/.test(text), text.slice(0, 160))
    if (k.startsWith('map-')) {
      await page.focus('#before')
      let f = null
      for (let i = 0; i < 6; i++) {
        await page.keyboard.press('Tab')
        f = await page.evaluate(() => {
          const el = document.activeElement; const cs = getComputedStyle(el); const rc = el.getBoundingClientRect()
          return { testid: el.getAttribute('data-testid'), href: el.getAttribute('href'), w: rc.width, h: rc.height, outline: `${cs.outlineStyle} ${cs.outlineWidth} ${cs.outlineColor}` }
        })
        if (f.testid === 'vocab-map-return') break
      }
      check(`${width} ${k}: keyboard reaches map return, 44px, visible focus`, f?.testid === 'vocab-map-return' && /^\/csat\/diagnosis\?/.test(f.href ?? '') && f.h >= 44 && f.w >= 44 && !f.outline.startsWith('none') && parseFloat(f.outline.split(' ')[1]) > 0, f)
    } else {
      check(`${width} ${k}: no map bar on plain entry`, (await page.getByTestId('vocab-map-bar').count()) === 0, null)
    }
    const ov = await page.evaluate(() => ({ doc: document.documentElement.scrollWidth, vw: innerWidth }))
    check(`${width} ${k}: no horizontal overflow`, ov.doc <= ov.vw, ov)
    const file = path.join(HERE, `pc-${width}-${k}.png`)
    await page.screenshot({ path: file, fullPage: true })
    shots.push(file)
  }
  check(`${width} no page errors`, errors.length === 0, errors)
  pc[width] = Object.fromEntries(shots.map((f) => [path.basename(f), sha(fs.readFileSync(f))]))
  await page.close()
}
await browser.close()
server.close()

const out = {
  url_origin: 'http://127.0.0.1 (real node http server)',
  render: 'actual WordVaultReviewPage + actual WordVaultStudyClient rendered in node (renderToStaticMarkup), actual app CSS',
  sources: { 'src/app/(main)/wordvault/review/page.tsx': sha(fs.readFileSync(path.join(WEB, 'src/app/(main)/wordvault/review/page.tsx'))) },
  checks, pass: checks.filter((c) => c.ok).length, fail: checks.filter((c) => !c.ok).length, pc,
  not_run: ['real Supabase Auth (getUser) and DB — controlled doubles only', 'Next.js request pipeline / middleware / real login round-trip', 'client hydration (static server HTML only)', 'reopen link on load-failed screen (out of scope: shared WordVaultStudyClient)'],
}
fs.writeFileSync(path.join(HERE, 'run-result.json'), JSON.stringify(out, null, 2))
console.log(JSON.stringify({ pass: out.pass, fail: out.fail, failed: checks.filter((c) => !c.ok) }, null, 1))
process.exit(out.fail ? 1 : 0)

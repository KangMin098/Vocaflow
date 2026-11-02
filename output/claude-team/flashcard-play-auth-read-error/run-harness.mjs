// output/claude-team/flashcard-play-auth-read-error/run-harness.mjs
// T-0395 — 실제 FlashcardPlayPage(서버 구성 요소)를 node 에서 렌더해 그 HTML 을 실제 앱 CSS 와 함께 127.0.0.1 + Chromium 으로 띄운다.
// 대역: @/lib/supabase/server 의 getUser(조회 오류 / 오류 없는 미로그인), 단어 조회·세션 구성 요소(호출되지 않아야 함).
// 실제 Auth · DB 없음. PC 1280 · 1440 에서 문구 · 키보드 초점 · 44px · 가로 넘침을 잰다.
//   실행(저장소 루트): node output/claude-team/flashcard-play-auth-read-error/run-harness.mjs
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

// 서버 렌더 진입 — 시나리오별 getUser 결과를 바꿔 가며 실제 page 를 부른다.
const entry = `import { renderToStaticMarkup } from 'react-dom/server'
import { createElement as h } from 'react'
import FlashcardPlayPage from './src/app/(main)/flashcard/play/page'
export async function renderScenario(s) {
  globalThis.__auth = s
  globalThis.__dueCalls = 0
  const el = await FlashcardPlayPage({ searchParams: s.searchParams })
  return { html: renderToStaticMarkup(el), dueCalls: globalThis.__dueCalls }
}`
const shims = {
  '@/lib/supabase/server': `export async function createClient() { return { auth: { getUser: async () => { if (globalThis.__auth.throws) throw new Error('harness getUser rejection'); return { data: { user: globalThis.__auth.user ? { id: globalThis.__auth.user } : null }, error: globalThis.__auth.error ? { name: globalThis.__auth.errorName ?? 'AuthApiError', message: 'harness auth read failure' } : null } } } } }`,
  '@/lib/flashcard/hub-words': `export async function fetchDueFlashcardWords() { globalThis.__dueCalls++; return [] }
export async function adaptPersonalFlashcardRows() { return [] }`,
  '@/lib/flashcard/scoped-words': `export async function fetchScopedFlashcardWords() { return null }`,
  '@/components/flashcard/FlashcardSession': `export function FlashcardSession() { return null }`,
  '@/components/layout/ResourceContext': `export function ResourceContext() { return null }`,
  'server-only': ``,
}
const SHIM = new RegExp('^(' + Object.keys(shims).map((k) => k.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&')).join('|') + ')$')
const r = await build({
  stdin: { contents: entry, resolveDir: WEB, loader: 'tsx' },
  bundle: true, write: false, format: 'esm', platform: 'node', jsx: 'automatic', target: 'node20',
  outdir: path.join(OUT, '.esbuild'),
  external: ['react', 'react-dom', 'react-dom/server', 'react/jsx-runtime'],
  loader: { '.css': 'empty' },
  plugins: [{ name: 'harness', setup(b) {
    b.onResolve({ filter: SHIM }, (a) => ({ path: a.path, namespace: 'shim' }))
    b.onLoad({ filter: /.*/, namespace: 'shim' }, (a) => ({ contents: shims[a.path], loader: 'js', resolveDir: WEB }))
    b.onResolve({ filter: /^@\// }, (a) => b.resolve('./src/' + a.path.slice(2), { kind: a.kind, resolveDir: WEB }))
  } }],
})
fs.mkdirSync(OUT, { recursive: true })
const serverJs = path.join(WEB, '.t0395-render.mjs') // react 를 apps/web 의 node_modules 에서 풀기 위해 이 자리에 잠깐 둔다
fs.writeFileSync(serverJs, r.outputFiles[0].text)
let mod
try { mod = await import(pathToFileURL(serverJs).href) } finally { fs.rmSync(serverJs, { force: true }) }

const scenarios = {
  'auth-error': { user: null, error: true, searchParams: { limit: '20', from: '/wordvault' } },
  'auth-error-no-from': { user: null, error: true, searchParams: { limit: '20' } },
  'auth-throw': { user: null, throws: true, searchParams: { limit: '20', from: '/wordvault' } },
  'signed-out': { user: null, error: false, searchParams: { limit: '20' } },
  'session-missing': { user: null, error: true, errorName: 'AuthSessionMissingError', searchParams: { limit: '20' } },
}
const rendered = {}
for (const [k, s] of Object.entries(scenarios)) rendered[k] = await mod.renderScenario(s)
for (const [k, v] of Object.entries(rendered)) {
  fs.writeFileSync(path.join(OUT, `${k}.html`), `<!DOCTYPE html><html lang="ko" data-skin="tines"><head><meta charset="utf-8"><title>${k}</title><style>${css}</style></head><body><a href="#" id="before">앞 링크</a><main>${v.html}</main></body></html>`)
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
const checks = []
const check = (name, ok, detail) => checks.push({ name, ok: !!ok, detail })
const pc = {}

for (const width of [1280, 1440]) {
  const page = await browser.newPage({ viewport: { width, height: 720 } })
  const errors = []
  page.on('pageerror', (e) => errors.push(String(e)))
  const shots = []
  for (const k of Object.keys(scenarios)) {
    await page.goto(BASE + `${k}.html`)
    const text = await page.locator('main').innerText()
    if (k.startsWith('auth-')) {
      check(`${width} ${k}: not login-required`, !text.includes('로그인이 필요해요') && (await page.locator('a[href^="/login"]').count()) === 0, text.slice(0, 120))
      check(`${width} ${k}: dueCalls 0`, rendered[k].dueCalls === 0, rendered[k].dueCalls)
      const retryHref = await page.getByTestId('flashcard-hub-retry').getAttribute('href')
      check(`${width} ${k}: retry keeps scope`, k !== 'auth-error-no-from' ? retryHref === '/flashcard/play?limit=20&from=%2Fwordvault' : retryHref === '/flashcard/play?limit=20', retryHref)
      await page.focus('#before')
      const seen = []
      for (let i = 0; i < 2; i++) {
        await page.keyboard.press('Tab')
        seen.push(await page.evaluate(() => {
          const el = document.activeElement; const cs = getComputedStyle(el); const rc = el.getBoundingClientRect()
          return { text: el.textContent?.trim(), href: el.getAttribute('href'), w: rc.width, h: rc.height, ring: cs.boxShadow, outline: `${cs.outlineStyle} ${cs.outlineWidth}` }
        }))
      }
      const focusOk = (f) => f.h >= 44 && f.w >= 44 && ((f.ring && f.ring !== 'none') || !f.outline.startsWith('none'))
      check(`${width} ${k}: Tab order retry -> return, 44px, visible focus`, seen[0].text === '다시 열기' && seen[1].href === (k !== 'auth-error-no-from' ? '/wordvault' : '/flashcard') && seen.every(focusOk), seen)
      const ov = await page.evaluate(() => ({ doc: document.documentElement.scrollWidth, vw: innerWidth }))
      check(`${width} ${k}: no horizontal overflow`, ov.doc <= ov.vw, ov)
      // 초점이 다시 열기에 있는 상태로 찍는다
      await page.focus('#before'); await page.keyboard.press('Tab')
    } else {
      check(`${width} ${k}: login-required unchanged, dueCalls 0`, text.includes('로그인이 필요해요') && (await page.getByTestId('flashcard-hub-unavailable').count()) === 0 && rendered[k].dueCalls === 0, text.slice(0, 120))
    }
    const f = path.join(HERE, `pc-${width}-${k}.png`)
    await page.screenshot({ path: f, fullPage: true })
    shots.push(f)
  }
  check(`${width} no page errors`, errors.length === 0, errors)
  pc[width] = Object.fromEntries(shots.map((f) => [path.basename(f), sha(fs.readFileSync(f))]))
  await page.close()
}
await browser.close()
server.close()

const out = {
  url_origin: 'http://127.0.0.1 (real node http server)',
  render: 'actual FlashcardPlayPage server component rendered in node (renderToStaticMarkup), actual app CSS',
  sources: { 'src/app/(main)/flashcard/play/page.tsx': sha(fs.readFileSync(path.join(WEB, 'src/app/(main)/flashcard/play/page.tsx'))) },
  checks, pass: checks.filter((c) => c.ok).length, fail: checks.filter((c) => !c.ok).length, pc,
  not_run: ['real Supabase Auth (getUser) and DB — controlled doubles only', 'Next.js request pipeline / middleware', 'client hydration of the page (static server HTML only)'],
}
fs.writeFileSync(path.join(HERE, 'run-result.json'), JSON.stringify(out, null, 2))
console.log(JSON.stringify({ pass: out.pass, fail: out.fail, failed: checks.filter((c) => !c.ok) }, null, 1))
process.exit(out.fail ? 1 : 0)

// output/claude-team/hub-total-labels-unknown/run-harness.mjs
// T-0511 — 실제 FlashcardHubClient · SpellForgeHubClient 를 전체 단어 수 모름(vocabTotalKnown=false) 큐로 node 에서 렌더해
// 실제 앱 CSS 와 함께 127.0.0.1 + Chromium 으로 띄운다. 대역: next/navigation · next/link · next/image. 실제 Auth · DB 없음.
//   실행(저장소 루트): node output/claude-team/hub-total-labels-unknown/run-harness.mjs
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


const entry = `import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { FlashcardHubClient } from './src/app/(main)/flashcard/FlashcardHubClient'
import { SpellForgeHubClient } from './src/app/(main)/spellforge/SpellForgeHubClient'
const queue = { words: Array.from({ length: 50 }, (_, i) => ({ word: 'w' + i, state: i % 3 === 0 ? 'shaky' : 'new', overdue: i % 5 === 0 })), vocabTotal: 50, vocabTotalKnown: false, capped: true }
export async function renderScenario(which) {
  const el = which === 'flashcard' ? createElement(FlashcardHubClient, { queue, streak: 3 }) : createElement(SpellForgeHubClient, { queue, recent: [], best: null })
  return renderToStaticMarkup(el)
}`
const shims = {
  '@/lib/analytics/funnel': `export async function recordFunnel() {}`,
  'next/navigation': `export const useRouter = () => ({ push() {}, replace() {}, back() {}, refresh() {}, prefetch() {} })
export const usePathname = () => '/flashcard'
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
const serverJs = path.join(WEB, '.t0511-render.mjs')
fs.writeFileSync(serverJs, r.outputFiles[0].text)
let mod
try { mod = await import(pathToFileURL(serverJs).href) } finally { fs.rmSync(serverJs, { force: true }) }
const PAGES = ['flashcard', 'spellforge']
for (const w of PAGES) fs.writeFileSync(path.join(OUT, `${w}-total-unknown.html`), `<!DOCTYPE html><html lang="ko" data-skin="tines"><head><meta charset="utf-8"><title>${w}</title><style>${css}</style></head><body>${await mod.renderScenario(w)}</body></html>`)
const checks = []
const check = (name, ok, detail) => checks.push({ name, ok: !!ok, detail })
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
  pc[width] = {}
  for (const w of PAGES) {
    const page = await browser.newPage({ viewport: { width, height: 900 } })
    const errors = []
    page.on('pageerror', (e) => errors.push(String(e)))
    await page.goto(BASE + `${w}-total-unknown.html`)
    const text = await page.locator('body').innerText()
    check(`${width} ${w}: no 내 단어 N개 total claim`, !text.includes('내 단어') && !/\d+개 중/.test(text), text.slice(0, 500))
    check(`${width} ${w}: session-size label`, text.includes(w === 'flashcard' ? '20장' : '20개'), null)
    const ov = await page.evaluate(() => ({ doc: document.documentElement.scrollWidth, vw: innerWidth }))
    check(`${width} ${w}: no horizontal overflow`, ov.doc <= ov.vw, ov)
    const file = path.join(HERE, `pc-${width}-${w}-total-unknown.png`)
    await page.screenshot({ path: file, fullPage: true })
    check(`${width} ${w}: no page errors`, errors.length === 0, errors)
    pc[width][path.basename(file)] = sha(fs.readFileSync(file))
    await page.close()
  }
}
await browser.close(); server.close()
const out = {
  url_origin: 'http://127.0.0.1 (real node http server)',
  render: 'actual FlashcardHubClient + SpellForgeHubClient with vocabTotalKnown=false queue (50 words, capped), rendered in node, actual app CSS',
  sources: Object.fromEntries(['src/app/(main)/flashcard/FlashcardHubClient.tsx', 'src/app/(main)/spellforge/SpellForgeHubClient.tsx'].map((p) => [p, sha(fs.readFileSync(path.join(WEB, p)))])),
  checks, pass: checks.filter((c) => c.ok).length, fail: checks.filter((c) => !c.ok).length, pc,
  not_run: ['real Supabase Auth/DB', 'client hydration (static server HTML only)', 'server page.tsx + real session-queue read (clients rendered with the queue shape)', 'client hydration / length switching'],
}
fs.writeFileSync(path.join(HERE, 'run-result.json'), JSON.stringify(out, null, 2))
console.log(JSON.stringify({ pass: out.pass, fail: out.fail, failed: checks.filter((c) => !c.ok) }, null, 1))
process.exit(out.fail ? 1 : 0)

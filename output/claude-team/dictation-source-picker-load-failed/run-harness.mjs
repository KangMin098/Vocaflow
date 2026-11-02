// output/claude-team/dictation-source-picker-load-failed/run-harness.mjs
// T-0488 — 실제 DictationHubClient(허브 조회 실패 data.failed · 빈 카탈로그) → 실제 SourcePicker 를 node 에서 렌더해 실제 앱 CSS 와 함께
// 127.0.0.1 + Chromium 으로 띄운다. 대역: next/navigation · next/link · next/image · 세션 시작 훅(호출 없음). 실제 Auth · DB 없음.
//   실행(저장소 루트): node output/claude-team/dictation-source-picker-load-failed/run-harness.mjs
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
import { DictationHubClient } from './src/components/dictation/DictationHubClient'
const data = { overview: { streak: 0, span: 0, weeklyAccuracy: null, totalSentences: 0, totalSessions: 0, bestAccuracy: null }, catalog: { books: [], scripts: [], sets: [] }, weakness: [], recent: [], daily: null, resumeSessionId: null, failed: true }
export async function renderScenario() { return renderToStaticMarkup(createElement('div', { className: 'mx-auto w-full max-w-[880px] px-4 py-8' }, createElement(DictationHubClient, { data }))) }`
const shims = {
  '@/hooks/dictation/useDictationSession': `export async function createDictationSession() { globalThis.__starts = (globalThis.__starts || 0) + 1; throw new Error('not called') }
export class DictationStartError extends Error {}`,
  '@/lib/analytics/funnel': `export async function recordFunnel() {}`,
  'next/navigation': `export const useRouter = () => ({ push() {}, replace() {}, back() {}, refresh() {}, prefetch() {} })
export const usePathname = () => '/dictate'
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
const serverJs = path.join(WEB, '.t0488-render.mjs')
fs.writeFileSync(serverJs, r.outputFiles[0].text)
let mod
try { mod = await import(pathToFileURL(serverJs).href) } finally { fs.rmSync(serverJs, { force: true }) }
const html = await mod.renderScenario()
fs.writeFileSync(path.join(OUT, 'dictation-hub-failed.html'), `<!DOCTYPE html><html lang="ko" data-skin="tines"><head><meta charset="utf-8"><title>dictate</title><style>${css}</style></head><body>${html}</body></html>`)
const checks = []
const check = (name, ok, detail) => checks.push({ name, ok: !!ok, detail })
check('no session start', !globalThis.__starts, globalThis.__starts)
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
  await page.goto(BASE + 'dictation-hub-failed.html')
  const text = await page.locator('body').innerText()
  check(`${width}: banner shown`, text.includes('지금은 받아쓰기 자료를 불러오지 못했어요'), null)
  check(`${width}: no false empty claims`, !text.includes('학습에 추가한 도서가 아직 없어요') && !text.includes('내가 넣은 스크립트가 없어요') && !text.includes('구독한 단어장이 없어요'), text.slice(0, 600))
  check(`${width}: no add-material links`, (await page.locator('a[href="/library"], a[href="/text/new"], a[href="/wordvault"]').count()) === 0, null)
  check(`${width}: neutral picker line`, (await page.getByTestId('dictation-picker-load-failed').count()) === 1, null)
  const badgeText = await page.locator('[role=tablist] [role=tab] span.font-mono').allInnerTexts()
  check(`${width}: tab counts are dashes`, JSON.stringify(badgeText) === JSON.stringify(['–', '–', '–']), badgeText)
  const ov = await page.evaluate(() => ({ doc: document.documentElement.scrollWidth, vw: innerWidth }))
  check(`${width}: no horizontal overflow`, ov.doc <= ov.vw, ov)
  const file = path.join(HERE, `pc-${width}-dictation-hub-failed.png`)
  await page.screenshot({ path: file, fullPage: true })
  check(`${width} no page errors`, errors.length === 0, errors)
  pc[width] = { [path.basename(file)]: sha(fs.readFileSync(file)) }
  await page.close()
}
await browser.close(); server.close()
const out = {
  url_origin: 'http://127.0.0.1 (real node http server)',
  render: 'actual DictationHubClient (data.failed, empty catalog) -> actual SourcePicker, rendered in node, actual app CSS',
  sources: Object.fromEntries(['src/components/dictation/SourcePicker.tsx', 'src/components/dictation/DictationHubClient.tsx'].map((p) => [p, sha(fs.readFileSync(path.join(WEB, p)))])),
  checks, pass: checks.filter((c) => c.ok).length, fail: checks.filter((c) => !c.ok).length, pc,
  not_run: ['real Supabase Auth/DB', 'client hydration (static server HTML only)', 'real hub-query read / Supabase', 'client hydration (static server HTML only)'],
}
fs.writeFileSync(path.join(HERE, 'run-result.json'), JSON.stringify(out, null, 2))
console.log(JSON.stringify({ pass: out.pass, fail: out.fail, failed: checks.filter((c) => !c.ok) }, null, 1))
process.exit(out.fail ? 1 : 0)

// output/claude-team/teacher-collected-read/run-harness.mjs
// T-0436 — 실제 TeacherPage(서버 구성 요소) → 실제 fetch* · TeacherClient · ReceivedAssignments 를 node 에서 렌더해 실제 앱 CSS 와 함께
// 127.0.0.1 + Chromium 으로 띄운다. 대역: Supabase 서버 클라이언트(테이블별 결과 · 담음 조회만 오류). 실제 Auth · DB 없음.
//   실행(저장소 루트): node output/claude-team/teacher-collected-read/run-harness.mjs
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
import TeacherPage from './src/app/(main)/teacher/page'
export async function renderScenario() { return renderToStaticMarkup(await TeacherPage()) }`
const ROW = { id: 'a-1', class_id: 'c-9', title: '첫 과제', words: [{ w: 'harvest', m: '수확' }], created_at: '2026-10-29T00:00:00Z', classes: { name: '옆 반' } }
const shims = {
  '@/lib/supabase/server': `
const ROW = ${JSON.stringify(ROW)}
function result(t, sel, f) {
  if (t === 'class_assignment_progress' && sel === 'assignment_id') { globalThis.__collectedReads = (globalThis.__collectedReads || 0) + 1; return { data: null, error: { message: 'harness collected read failure' } } }
  if (t === 'class_assignments') return { data: f.some((x) => x[0] === 'created_by') ? [] : [ROW], error: null }
  if (t === 'class_members' && sel.startsWith('class_id, joined_at')) return { data: [{ class_id: 'c-9', joined_at: '2026-08-02T00:00:00Z', classes: { name: '옆 반' } }], error: null }
  return { data: [], error: null }
}
function chain(t) {
  let sel = ''; const f = []
  const q = { select(s) { sel = s; return q }, eq(c, v) { f.push([c, v]); return q }, in(c, v) { f.push([c, v]); return q }, not() { return q }, order() { return q }, limit() { return q }, insert() { return q }, upsert() { return q }, then(res, rej) { return Promise.resolve(result(t, sel, f)).then(res, rej) } }
  return q
}
export async function createClient() { return { auth: { getUser: async () => ({ data: { user: { id: 'student-1' } }, error: null }) }, from: chain, rpc: async () => ({ data: null, error: null }) } }`,
  '@/lib/analytics/funnel': `export async function recordFunnel() {}`,
  'next/navigation': `export const useRouter = () => ({ push() {}, replace() {}, back() {}, refresh() {}, prefetch() {} })
export const usePathname = () => '/teacher'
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
const serverJs = path.join(WEB, '.t0436-render.mjs')
fs.writeFileSync(serverJs, r.outputFiles[0].text)
let mod
try { mod = await import(pathToFileURL(serverJs).href) } finally { fs.rmSync(serverJs, { force: true }) }
const html = await mod.renderScenario()
fs.writeFileSync(path.join(OUT, 'teacher-collected-failed.html'), `<!DOCTYPE html><html lang="ko" data-skin="tines"><head><meta charset="utf-8"><title>teacher</title><style>${css}</style></head><body>${html}</body></html>`)
const checks = []
const check = (name, ok, detail) => checks.push({ name, ok: !!ok, detail })
check('collected read executed once', globalThis.__collectedReads === 1, globalThis.__collectedReads)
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
  await page.goto(BASE + 'teacher-collected-failed.html')
  const text = await page.locator('body').innerText()
  check(`${width}: received failure status shown`, text.includes('받은 과제를 불러오지 못했어요'), null)
  check(`${width}: role=status on failure`, (await page.locator('[role=status]', { hasText: '받은 과제를 불러오지 못했어요' }).count()) === 1, null)
  check(`${width}: no received list / collect action`, !text.includes('첫 과제') && !text.includes('받은 단어'), text.slice(0, 300))
  check(`${width}: membership still shown`, text.includes('옆 반'), null)
  check(`${width}: no waiting guidance`, !text.includes('선생님이 단어를 보내면 여기에'), null)
  const ov = await page.evaluate(() => ({ doc: document.documentElement.scrollWidth, vw: innerWidth }))
  check(`${width}: no horizontal overflow`, ov.doc <= ov.vw, ov)
  const file = path.join(HERE, `pc-${width}-teacher-collected-failed.png`)
  await page.screenshot({ path: file, fullPage: true })
  check(`${width} no page errors`, errors.length === 0, errors)
  pc[width] = { [path.basename(file)]: sha(fs.readFileSync(file)) }
  await page.close()
}
await browser.close(); server.close()
const out = {
  url_origin: 'http://127.0.0.1 (real node http server)',
  render: 'actual TeacherPage -> actual assignment/class fetchers -> actual TeacherClient + ReceivedAssignments; Supabase server client stubbed (collected read errors); actual app CSS',
  sources: Object.fromEntries(['src/app/(main)/teacher/page.tsx', 'src/lib/teacher/assignment-actions.ts', 'src/components/teacher/ReceivedAssignments.tsx'].map((p) => [p, sha(fs.readFileSync(path.join(WEB, p)))])),
  checks, pass: checks.filter((c) => c.ok).length, fail: checks.filter((c) => !c.ok).length, pc,
  not_run: ['real Supabase Auth/DB', 'client hydration (static server HTML only)', 'keyboard focus (reused status has no interactive control)'],
}
fs.writeFileSync(path.join(HERE, 'run-result.json'), JSON.stringify(out, null, 2))
console.log(JSON.stringify({ pass: out.pass, fail: out.fail, failed: checks.filter((c) => !c.ok) }, null, 1))
process.exit(out.fail ? 1 : 0)

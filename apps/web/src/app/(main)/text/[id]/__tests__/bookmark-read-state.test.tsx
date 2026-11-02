// apps/web/src/app/(main)/text/[id]/__tests__/bookmark-read-state.test.tsx
// T-0398 — 지문 화면 북마크: 모르는 상태를 false 로 보이고 누르면 지우는 일 · 늦은 읽기가 사용자 토글을 덮는 일을 막는다.
//   실제 WorkspacePage(+ UnifiedHeader · ToastProvider · lib/text-viewer/bookmark)를 esbuild 로 묶어 127.0.0.1 + Playwright chromium 에 마운트한다.
//   Supabase 는 대역(실제 Auth/DB 없음): texts.is_bookmarked 읽기(maybeSingle) · 쓰기(update…select) 를 붙잡았다 놓아 순서를 정한다.
//   T0398_BASE=1 이면 page.tsx · bookmark.ts 를 기준 커밋(bba2733c) 내용으로 바꿔 같은 반례가 실패하는 것을 본다.
import fs from 'node:fs'
import http from 'node:http'
import os from 'node:os'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import type { Browser, Page } from '@playwright/test'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

const here = path.dirname(fileURLToPath(import.meta.url))
const web = path.resolve(here, '../../../../../..')
const req = createRequire(path.join(web, 'package.json'))
const { chromium } = req('@playwright/test') as typeof import('@playwright/test')
const esbuild = createRequire(req.resolve('vite'))('esbuild') as { build: (o: Record<string, unknown>) => Promise<unknown> }
const BASE = process.env.T0398_BASE === '1'
const PAGE_FILE = path.join(web, 'src/app/(main)/text/[id]/page.tsx')
const BOOKMARK_FILE = path.join(web, 'src/lib/text-viewer/bookmark.ts')

const SUPABASE_DOUBLE = `
const w = globalThis
w.__db = { reads: 0, writes: [], plan: { read: [], write: [] }, held: [] }
w.__release = () => { const q = w.__db.held; w.__db.held = []; q.forEach((f) => f()) }
const take = (k, dflt) => { const q = w.__db.plan[k]; const v = q.length ? q.shift() : dflt; return v && v.hold ? new Promise((r) => w.__db.held.push(() => r(v.hold))) : Promise.resolve(v) }
const empty = { data: [], error: null }
function chain(table) {
  const st = { table, update: null, selectCols: null }
  const c = {
    select: (cols) => ((st.selectCols = cols), c),
    update: (v) => ((st.update = v), c),
    insert: () => c, upsert: () => c, delete: () => c,
    eq: () => c, in: () => c, order: () => c, limit: () => c, gte: () => c, lte: () => c, not: () => c, is: () => c, neq: () => c, range: () => c,
    maybeSingle: () => {
      if (table === 'texts' && st.selectCols === 'is_bookmarked') { w.__db.reads++; return take('read', { data: { is_bookmarked: false }, error: null }) }
      return Promise.resolve({ data: null, error: null })
    },
    single: () => Promise.resolve({ data: null, error: null }),
    then: (res, rej) => {
      if (table === 'texts' && st.update) { w.__db.writes.push(st.update.is_bookmarked); return take('write', { data: [{ id: 't1' }], error: null }).then(res, rej) }
      return Promise.resolve(empty).then(res, rej)
    },
  }
  return c
}
const client = {
  from: (t) => chain(t),
  rpc: () => Promise.resolve({ data: null, error: null }),
  auth: { getUser: () => Promise.resolve({ data: { user: { id: 'owner-a' } }, error: null }), getSession: () => Promise.resolve({ data: { session: null }, error: null }), onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }) },
  channel: () => ({ on() { return this }, subscribe() { return this } }), removeChannel() {},
  storage: { from: () => ({ getPublicUrl: () => ({ data: { publicUrl: '' } }) }) },
}
export function createClient() { return client }
`
const NAV_DOUBLE = `
export const useRouter = () => ({ push() {}, replace() {}, refresh() {}, prefetch() {}, back() {} })
export const usePathname = () => '/text/t1'
export const useSearchParams = () => new URLSearchParams('')
export const useParams = () => ({ id: 't1' })
export const redirect = () => {}
export const notFound = () => {}
`
const ENTRY = `
import { createRoot } from 'react-dom/client'
import WorkspacePage from '@/app/(main)/text/[id]/page'
import { TextContentProvider } from '@/app/(main)/text/[id]/text-content-context'
import { StoryAuthSourceContext } from '@/components/library/story/use-story-auth-guard'
import { ToastProvider } from '@/components/ui/Toast'
const word = { id: 'w1', text: 'harvest', meaning: '수확', pronunciation: '', pos: 'n.', status: 'new', exampleSentence: '' }
const ctx = { textId: 't1', ownerId: 'owner-a', libraryBookId: null, chapterIdx: null, chapters: [], book: null, currentChapterStatus: 'in_progress', bookWordSetStats: null, currentChapterWordSet: null, allChapterWordSets: [], chapterAudio: null, illustrations: null, text: { title: '북마크 시험 글' }, paragraphs: [{ id: 'p1', sentences: [{ id: 's1', parts: [{ text: 'harvest', word }] }] }] }
const auth = { subscribe: () => () => {}, currentUserId: async () => 'owner-a', testOnlyKnownUserId: () => 'owner-a' }
const plan = JSON.parse(new URL(location.href).searchParams.get('plan') || '{}')
globalThis.__db.plan.read = plan.read || []
globalThis.__db.plan.write = plan.write || []
createRoot(document.getElementById('root')).render(
  <StoryAuthSourceContext.Provider value={auth}><ToastProvider><TextContentProvider value={ctx}><WorkspacePage params={{ id: 't1' }} /></TextContentProvider></ToastProvider></StoryAuthSourceContext.Provider>,
)
`

const NODE_BUILTIN_STUB = {
  name: 'node-builtin-stub',
  setup(b: { onResolve: (o: { filter: RegExp }, f: (a: { path: string }) => unknown) => void; onLoad: (o: { filter: RegExp; namespace?: string }, f: (a: { path: string }) => unknown) => void }) {
    b.onResolve({ filter: /^(node:)?(fs|path|url|crypto)$/ }, (a) => ({ path: a.path, namespace: 'stub' }))
    b.onLoad({ filter: /.*/, namespace: 'stub' }, () => ({ contents: 'export default {}; export const createHash = () => ({ update() { return this }, digest: () => "" }); export const fileURLToPath = (u) => String(u); export const join = (...p) => p.join("/"); export const dirname = (p) => p; export const resolve = (...p) => p.join("/"); export const existsSync = () => false; export const readFileSync = () => ""', loader: 'js' }))
  },
}
/** 기준 커밋 재현 — 같은 경로(같은 상대 import)에 기준 내용을 싣는다 */
const BASE_SWAP = {
  name: 'base-swap',
  setup(b: { onLoad: (o: { filter: RegExp }, f: (a: { path: string }) => unknown) => void }) {
    const show = (rel: string) => execFileSync('git', ['show', `bba2733c:apps/web/${rel}`], { cwd: web, encoding: 'utf8' })
    b.onLoad({ filter: /[\\/]text[\\/]\[id\][\\/]page\.tsx$/ }, () => ({ contents: show('src/app/(main)/text/[id]/page.tsx'), loader: 'tsx', resolveDir: path.dirname(PAGE_FILE) }))
    b.onLoad({ filter: /[\\/]text-viewer[\\/]bookmark\.ts$/ }, () => ({ contents: show('src/lib/text-viewer/bookmark.ts'), loader: 'ts', resolveDir: path.dirname(BOOKMARK_FILE) }))
  },
}

const SHOTS = process.env.T0398_SHOTS
const CSS = process.env.T0398_CSS
let browser: Browser
let server: http.Server
let url = ''

beforeAll(async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 't0398-'))
  fs.writeFileSync(path.join(dir, 'supabase.ts'), SUPABASE_DOUBLE)
  fs.writeFileSync(path.join(dir, 'nav.ts'), NAV_DOUBLE)
  fs.writeFileSync(path.join(dir, 'entry.tsx'), ENTRY)
  await esbuild.build({
    entryPoints: [path.join(dir, 'entry.tsx')],
    bundle: true,
    outfile: path.join(dir, 'app.js'),
    format: 'esm',
    jsx: 'automatic',
    logLevel: 'error',
    banner: { js: 'globalThis.process ??= { env: {} };' },
    define: { 'process.env.NODE_ENV': '"development"', 'process.env.NEXT_PUBLIC_SUPABASE_URL': '"http://127.0.0.1:9"', 'process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY': '"double"' },
    nodePaths: [path.join(web, 'node_modules')],
    loader: { '.css': 'empty', '.png': 'empty', '.svg': 'empty', '.webp': 'empty' },
    plugins: [NODE_BUILTIN_STUB, ...(BASE ? [BASE_SWAP] : [])],
    alias: {
      '@/lib/supabase/client': path.join(dir, 'supabase.ts'),
      'next/navigation': path.join(dir, 'nav.ts'),
      'server-only': path.join(web, 'src/test/server-only-stub.ts'),
      '@': path.join(web, 'src'),
    },
  })
  const css = CSS ? (fs.copyFileSync(CSS, path.join(dir, 'app.css')), '<link rel="stylesheet" href="app.css">') : ''
  fs.writeFileSync(path.join(dir, 'index.html'), `<!doctype html><html lang="ko"><head><meta charset="utf-8">${css}</head><body><div id="root"></div><script type="module" src="app.js"></script></body></html>`)
  server = http.createServer((q, s) => {
    const f = path.join(dir, new URL(q.url ?? '/', 'http://x').pathname.slice(1) || 'index.html')
    if (!f.startsWith(dir) || !fs.existsSync(f)) return void (s.writeHead(404), s.end())
    s.writeHead(200, { 'content-type': f.endsWith('.js') ? 'text/javascript' : f.endsWith('.css') ? 'text/css' : 'text/html; charset=utf-8' })
    fs.createReadStream(f).pipe(s)
  })
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r))
  url = `http://127.0.0.1:${(server.address() as { port: number }).port}/index.html`
  browser = await chromium.launch()
}, 180_000)

afterAll(async () => {
  await browser?.close()
  server?.close()
})

type Plan = { read?: unknown[]; write?: unknown[] }
async function open(plan: Plan, width = 1280): Promise<Page> {
  const page = await browser.newPage({ viewport: { width, height: 900 } })
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(String(e)))
  await page.route('**/*', (r) => (r.request().url().startsWith('http://127.0.0.1') ? r.continue() : r.abort()))
  await page.goto(`${url}?plan=${encodeURIComponent(JSON.stringify(plan))}`)
  await page.waitForSelector('button[aria-label^="북마크"]', { timeout: 15_000 }).catch((e) => {
    throw new Error(`mount failed: ${errors.join(' | ')} ${String(e)}`)
  })
  return page
}
const star = (p: Page) => p.locator('button[aria-label^="북마크"]').first()
const pressed = async (p: Page) => (await star(p).getAttribute('aria-pressed')) === 'true'
const db = (p: Page) => p.evaluate(() => (globalThis as unknown as { __db: { reads: number; writes: boolean[] } }).__db).then((d) => ({ reads: d.reads, writes: d.writes }))
const settle = (p: Page) => p.evaluate(() => new Promise((r) => setTimeout(r, 80)))
const release = (p: Page) => p.evaluate(() => (globalThis as unknown as { __release: () => void }).__release())
const shot = (p: Page, w: number, name: string) => (SHOTS ? p.screenshot({ path: path.join(SHOTS, `pc${w}-${name}.png`), fullPage: false }) : Promise.resolve())

describe('지문 화면 북마크 읽기 상태(마운트 · chromium)', () => {
  it('읽기 실패 → 누르면 쓰기 0 · 저장된 북마크를 지우지 않음 · 안내와 「불러오지 못했어요」 상태 표시', async () => {
    const p = await open({ read: [{ data: null, error: { message: 'down' } }] })
    await settle(p)
    await star(p).focus()
    await p.keyboard.press('Enter')
    await settle(p)
    expect((await db(p)).writes).toEqual([])
    expect(await p.locator('[data-testid="bookmark-unavailable"]').count()).toBe(1)
    expect(await p.textContent('body')).toContain('바꾸지 않았어요')
    await p.close()
  }, 60_000)

  it('읽는 중 누름 → 쓰기 0 · 늦게 온 읽기(true)가 그대로 보인다(사용자 토글이 덮이거나 북마크가 지워지지 않음)', async () => {
    const p = await open({ read: [{ hold: { data: { is_bookmarked: true }, error: null } }] })
    await star(p).click()
    await settle(p)
    expect((await db(p)).writes).toEqual([])
    expect(await p.textContent('body')).toContain('확인하는 중')
    await release(p)
    await settle(p)
    expect(await pressed(p)).toBe(true)
    expect((await db(p)).writes).toEqual([])
    await p.close()
  }, 60_000)

  it('알려진 false → 누르면 true 저장 · 표시 true / 거부된 쓰기는 되돌리고 안내', async () => {
    const p = await open({ read: [{ data: { is_bookmarked: false }, error: null }], write: [{ data: [{ id: 't1' }], error: null }, { data: [], error: null }] })
    await settle(p)
    expect(await pressed(p)).toBe(false)
    await star(p).click()
    await settle(p)
    expect(await pressed(p)).toBe(true)
    await star(p).click()
    await settle(p)
    expect((await db(p)).writes).toEqual([true, false])
    expect(await pressed(p)).toBe(true) // 두 번째(해제) 거부 → true 로 되돌림
    expect(await p.textContent('body')).toContain('북마크를 저장하지 못했어요')
    await p.close()
  }, 60_000)

  it('저장 왕복 중 연타는 하나만 보낸다 · 자동 재시도 없음', async () => {
    const p = await open({ read: [{ data: { is_bookmarked: false }, error: null }], write: [{ hold: { data: [], error: { message: 'x' } } }] })
    await settle(p)
    await star(p).click()
    await star(p).click()
    await release(p)
    await settle(p)
    expect((await db(p)).writes).toEqual([true])
    expect(await pressed(p)).toBe(false)
    expect((await db(p)).reads).toBe(1)
    await p.close()
  }, 60_000)

  it('PC 1280/1440 — 별 단추 44px · 초점 표시 · 가로 넘침 없음(상태 줄 포함)', async () => {
    for (const w of [1280, 1440]) {
      const p = await open({ read: [{ data: null, error: { message: 'down' } }] }, w)
      await settle(p)
      await star(p).focus()
      const box = await star(p).boundingBox()
      const overflow = await p.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth)
      await shot(p, w, 'bookmark-unavailable-focus')
      if (CSS) {
        expect(box && box.height >= 44 && box.width >= 44).toBe(true)
        expect(overflow).toBe(false)
      }
      await p.close()
    }
  }, 60_000)
})

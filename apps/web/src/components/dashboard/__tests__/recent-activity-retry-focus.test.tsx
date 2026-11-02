// apps/web/src/components/dashboard/__tests__/recent-activity-retry-focus.test.tsx
// T-0484 — RecentActivity 의 「다시 시도」(조회 실패 · 일부 실패 두 곳)는 다시 불러오는 동안에도 키보드 초점을 잃지 않는다.
//   예전에는 disabled 가 되며 브라우저가 초점을 <body> 로 떨어뜨렸다. 진행 중 다시 눌러도 새로 고침은 한 번뿐(자동 재시도 없음).
//   실제 RecentActivity 를 esbuild 로 묶어 chromium 에 마운트한다(기존 recent-activity-article-practice 와 같은 방식).
//   대역: next/navigation(refresh → 전환 안에서 보류되는 상태 갱신 — 실제 router.refresh 처럼 isPending 이 유지된다) ·
//   next/link · supabase 브라우저 클라이언트(차단) · 인증 원천(StoryAuthSourceContext). 실제 Auth · DB · 외부 요청 0.
//   RA_SOURCE=<경로> 를 주면 그 RecentActivity 파일로 묶는다(base 반례용) · RA_CSS / RA_SHOTS 를 주면 PC 측정 · 화면을 남긴다.
import { createRequire } from 'node:module'
import fs from 'node:fs'
import http from 'node:http'
import { resolve } from 'node:path'
import type { AddressInfo } from 'node:net'
import { chromium, type Browser, type Page } from '@playwright/test'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'

const WEB = resolve(__dirname, '../../../..')

interface Resolved { path: string; namespace?: string }
interface PluginBuild {
  onResolve(o: { filter: RegExp }, cb: (a: { path: string; kind: string }) => Resolved | Promise<Resolved>): void
  onLoad(o: { filter: RegExp; namespace: string }, cb: (a: { path: string }) => { contents: string; loader: string; resolveDir: string }): void
  resolve(p: string, o: { resolveDir: string; kind: string }): Promise<Resolved>
}
const vitestRequire = createRequire(createRequire(resolve(WEB, 'package.json')).resolve('vitest/package.json'))
const esbuild = createRequire(vitestRequire.resolve('vite'))('esbuild') as {
  build(o: Record<string, unknown> & { plugins: { name: string; setup(b: PluginBuild): void }[] }): Promise<{ outputFiles: { text: string }[] }>
}

const DOUBLES: Record<string, string> = {
  'next/navigation': `export function useRouter() { return window.__router }`,
  '@/lib/supabase/client': `export function createClient() { throw new Error('real supabase client blocked in harness') }`,
  'next/link': `import { createElement, forwardRef } from 'react'
export default forwardRef(function Link({ href, prefetch, ...rest }, ref) { return createElement('a', { ...rest, href, ref }) })`,
}

// refresh 는 전환(startTransition) 안에서 불린다 — 여기서 세대를 올리면 Hold 가 보류(throw promise)해
// 실제 router.refresh 처럼 isPending 이 true 로 남는다. __release() 가 보류를 푼다.
const ENTRY = `import { createElement, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { flushSync } from 'react-dom'
import { RecentActivity } from '@/components/dashboard/RecentActivity'
import { StoryAuthSourceContext } from '@/components/library/story/use-story-auth-guard'
window.__refresh = 0
let gate = null
let setGen = null
window.__router = { push() {}, replace() {}, prefetch() {}, back() {}, refresh: () => { window.__refresh += 1; gate = gate || new Promise((r) => { window.__release = () => { gate = null; r() } }); setGen((g) => g + 1) } }
function Hold({ gen }) { if (gen > 0 && gate) throw gate; return null }
window.__authSource = { subscribe() { return () => {} }, currentUserId: async () => 'user-A' }
function App({ data }) {
  const [gen, sg] = useState(0); setGen = sg
  return createElement(StoryAuthSourceContext.Provider, { value: window.__authSource },
    createElement('div', { style: { maxWidth: '1100px', padding: '24px' } },
      createElement('button', { id: 'before', type: 'button' }, 'before'),
      createElement(RecentActivity, { data }),
      createElement(Hold, { gen })))
}
let root = null
window.__mount = (data) => { if (!root) root = createRoot(document.getElementById('root')); flushSync(() => root.render(createElement(App, { data }))) }
window.__ready = true`

async function buildHarness(css: string): Promise<string> {
  const source = process.env.RA_SOURCE ? resolve(process.env.RA_SOURCE) : null
  const out = await esbuild.build({
    stdin: { contents: ENTRY, resolveDir: WEB, loader: 'jsx' },
    bundle: true, write: false, format: 'iife', jsx: 'automatic',
    define: { 'process.env.NODE_ENV': '"development"' },
    nodePaths: [resolve(WEB, 'node_modules')],
    loader: { '.tsx': 'tsx', '.ts': 'ts' },
    plugins: [{
      name: 'doubles',
      setup(b) {
        b.onResolve({ filter: /^(next\/navigation|next\/link|@\/lib\/supabase\/client)$/ }, (a) => ({ path: a.path, namespace: 'double' }))
        b.onLoad({ filter: /.*/, namespace: 'double' }, (a) => ({ contents: DOUBLES[a.path], loader: 'jsx', resolveDir: WEB }))
        b.onResolve({ filter: /^@\/components\/dashboard\/RecentActivity$/ }, async (a) =>
          source ? { path: source } : b.resolve('./src/components/dashboard/RecentActivity', { resolveDir: WEB, kind: a.kind }))
        b.onResolve({ filter: /^@\// }, async (a) => b.resolve('./src/' + a.path.slice(2), { resolveDir: WEB, kind: a.kind }))
      },
    }],
  })
  return `<!DOCTYPE html><html lang="ko"><head><meta charset="utf-8"><style>${css}</style></head><body><div id="root"></div><script>${out.outputFiles[0].text.replace(/<\/script/g, '<\\/script')}</script></body></html>`
}

const FAILED = { items: [], failed: true, partial: false, viewerId: 'user-A' }
const PARTIAL = {
  failed: false, partial: true, viewerId: 'user-A',
  items: [{ id: 'lr:1', source: 'record', module: 'flashcard', href: null, textTitle: 'Vocab T', score: null, isCorrect: true, relativeTime: '1분 전', createdAt: '2026-11-01T08:59:00Z' }],
}
const WIDTH = Number(process.env.RA_WIDTH ?? 1280)
const SHOTS = process.env.RA_SHOTS

let server: http.Server
let browser: Browser
let page: Page
let url = ''
let external = 0

beforeAll(async () => {
  const html = await buildHarness(process.env.RA_CSS ? fs.readFileSync(process.env.RA_CSS, 'utf8') : '')
  server = http.createServer((_q, s) => { s.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); s.end(html) })
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', () => r()))
  url = `http://127.0.0.1:${(server.address() as AddressInfo).port}/`
  browser = await chromium.launch()
  page = await browser.newPage({ viewport: { width: WIDTH, height: 900 } })
  await page.route('**/*', (r) => (r.request().url().startsWith(url) ? r.continue() : (external++, r.abort())))
}, 120_000)

afterAll(async () => {
  await browser?.close()
  server?.close()
  expect(external).toBe(0)
}, 60_000)

type W = Window & { __mount(d: unknown): void; __refresh: number; __release?: () => void }
const mount = (d: unknown) => page.evaluate((x) => (window as unknown as W).__mount(x), d)
const tick = (ms = 60) => page.evaluate((m) => new Promise((r) => setTimeout(r, m)), ms)
const refreshes = () => page.evaluate(() => (window as unknown as W).__refresh)
const activeIsRetry = () => page.evaluate(() => {
  const a = document.activeElement as HTMLElement | null
  return !!a && a.tagName === 'BUTTON' && (a.textContent ?? '').includes('다시 시도')
})

beforeEach(async () => {
  await page.goto(url)
  await page.waitForFunction(() => (window as unknown as { __ready?: boolean }).__ready)
}, 60_000)

async function pressRetryByKeyboard() {
  // 앞 단추에서 Tab 으로 「다시 시도」에 닿는다(키보드 경로)
  await page.focus('#before')
  for (let k = 0; k < 10 && !(await activeIsRetry()); k++) await page.keyboard.press('Tab')
  expect(await activeIsRetry()).toBe(true)
  await page.keyboard.press('Enter')
  await tick()
}

describe('RecentActivity 「다시 시도」 — 진행 중 초점 유지 (T-0484)', () => {
  for (const [name, data] of [['조회 실패', FAILED], ['일부 실패', PARTIAL]] as const) {
    it(`${name}: Enter → 새로 고침 1회 · 진행 중(aria-busy) 초점이 단추에 남음 · 다시 Enter 해도 추가 새로 고침 없음`, async () => {
      await mount(data)
      await tick(120) // 인증 원천 확인(same) 뒤 일부 실패 칸이 보인다
      await pressRetryByKeyboard()
      expect(await refreshes()).toBe(1)
      expect(await activeIsRetry()).toBe(true) // base: disabled 로 초점이 <body> 로 떨어진다
      const busy = await page.evaluate(() => (document.activeElement as HTMLElement | null)?.getAttribute('aria-busy') ?? null)
      expect(busy).toBe('true') // 진행 중임을 보조기술에 알린다
      await page.keyboard.press('Enter')
      await tick()
      expect(await refreshes()).toBe(1)
      expect(await activeIsRetry()).toBe(true)
      if (SHOTS && name === '조회 실패') {
        const m = await page.evaluate(() => {
          const b = document.activeElement as HTMLElement, r = b.getBoundingClientRect(), cs = getComputedStyle(b)
          return { buttonHeight: r.height, buttonWidth: r.width, focusVisible: b.matches(':focus-visible'), boxShadow: cs.boxShadow, opacity: cs.opacity, cursor: cs.cursor, overflowX: document.documentElement.scrollWidth - document.documentElement.clientWidth }
        })
        fs.writeFileSync(resolve(SHOTS, `pc-${WIDTH}-measure.json`), JSON.stringify({ viewportWidth: WIDTH, state: 'failed, retry pending (aria-busy)', ...m }, null, 2))
        await page.screenshot({ path: resolve(SHOTS, `pc-${WIDTH}-retry-pending-focus.png`), fullPage: false })
      }
      await page.evaluate(() => (window as unknown as W).__release?.())
      await tick()
    }, 60_000)
  }
})

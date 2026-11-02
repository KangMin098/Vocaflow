// apps/web/src/components/library/browse/__tests__/comics-catalog-retry.test.tsx
// T-0448 — /comics/adapted: 만화 목록을 못 읽었을 때 그 자리에서 같은 목록을 다시 읽는 단추가 있다.
//   실제 ComicsBrowser 를 esbuild 로 묶어 127.0.0.1 정적 서버 + Playwright chromium 에 마운트한다(node 환경에는 DOM 이 없다).
//   대역: next/navigation(refresh 횟수 기록) · next/link · next/image. 실제 Auth · DB · 네트워크 요청 없음.
//   COMICS_CSS(앱 CSS) · COMICS_SHOTS(저장 폴더)를 주면 PC 1280 · 1440 을 찍는다.
import fs from 'node:fs'
import http from 'node:http'
import path from 'node:path'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import type { AddressInfo } from 'node:net'
import type { Browser, Page } from '@playwright/test'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'

const here = path.dirname(fileURLToPath(import.meta.url))
const web = path.resolve(here, '../../../../..')
const req = createRequire(path.join(web, 'package.json'))
const { chromium } = req('@playwright/test') as typeof import('@playwright/test')
const esbuild = createRequire(req.resolve('vite'))('esbuild') as {
  build: (o: Record<string, unknown>) => Promise<{ outputFiles: { text: string }[] }>
}
const CSS = process.env.COMICS_CSS ? fs.readFileSync(path.resolve(process.env.COMICS_CSS), 'utf8') : ''
const SHOTS = process.env.COMICS_SHOTS ? path.resolve(process.env.COMICS_SHOTS) : null

const DOUBLES: Record<string, string> = {
  'next/navigation': `const w = window
w.__refresh = 0
const router = { push() {}, replace() {}, back() {}, prefetch() {}, refresh: () => { w.__refresh += 1 } }
export function useRouter() { return router }
export function useSearchParams() { return new URLSearchParams(window.location.search) }
export function usePathname() { return '/comics/adapted' }`,
  'next/link': `import { createElement } from 'react'
export default function Link({ href, children, prefetch, ...rest }) { return createElement('a', { href, ...rest }, children) }`,
  'next/image': `import { createElement } from 'react'
export default function Image({ src, alt, fill, priority, ...rest }) { return createElement('img', { src: typeof src === 'string' ? src : '', alt, ...rest }) }`,
}

const ENTRY = `import { createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { flushSync } from 'react-dom'
import { ComicsBrowser } from '__comics__'
let root = null
window.__mount = (props) => { root = createRoot(document.getElementById('root')); flushSync(() => root.render(createElement(ComicsBrowser, props))) }
window.__ready = true`

async function buildHtml(): Promise<string> {
  const out = await esbuild.build({
    stdin: { contents: ENTRY, resolveDir: web, loader: 'jsx' },
    bundle: true,
    write: false,
    format: 'iife',
    jsx: 'automatic',
    define: { 'process.env.NODE_ENV': '"development"' },
    banner: { js: 'var process = { env: { NODE_ENV: "development" } };' },
    nodePaths: [path.join(web, 'node_modules')],
    loader: { '.tsx': 'tsx', '.ts': 'ts', '.svg': 'dataurl', '.png': 'dataurl', '.webp': 'dataurl' },
    plugins: [{
      name: 'doubles',
      setup(b: {
        onResolve(o: { filter: RegExp }, cb: (a: { path: string; kind: string }) => unknown): void
        onLoad(o: { filter: RegExp; namespace: string }, cb: (a: { path: string }) => unknown): void
        resolve(p: string, o: { resolveDir: string; kind: string }): Promise<unknown>
      }) {
        b.onResolve({ filter: /^__comics__$/ }, () => ({ path: path.join(web, 'src/components/library/browse/ComicsBrowser.tsx') }))
        b.onResolve({ filter: /^next\/(navigation|link|image)$/ }, (a) => ({ path: a.path, namespace: 'double' }))
        b.onLoad({ filter: /.*/, namespace: 'double' }, (a) => ({ contents: DOUBLES[a.path]!, loader: 'jsx', resolveDir: web }))
        b.onResolve({ filter: /^@\// }, (a) => b.resolve('./src/' + a.path.slice(2), { resolveDir: web, kind: a.kind }))
      },
    }],
  })
  const js = out.outputFiles[0]!.text
  return `<!DOCTYPE html><html lang="ko"><head><meta charset="utf-8"><style>${CSS}</style></head><body><div id="root"></div><script>${js.replace(/<\/script/g, '<\\/script')}</script></body></html>`
}

const item = (id: string, vLevel: number) => ({
  bookId: id, title: `Comic ${id}`, author: null, vLevel, panelsTotal: 10, coverArt: null, href: `/comics/${id}`,
  ctaLabel: '보기', enrolled: false, progressPct: 0, completed: false,
})

type W = Window & { __ready?: boolean; __refresh: number; __mount: (p: unknown) => void }
let server: http.Server
let browser: Browser
let page: Page
let url = ''
let external = 0
const errors: string[] = []

const mount = async (props: unknown, search = '') => {
  await page.goto(url + search)
  await page.waitForFunction(() => (window as unknown as W).__ready, undefined, { timeout: 10_000 }).catch(() => { throw new Error('not ready: ' + errors.join(' | ')) })
  await page.evaluate((p) => (window as unknown as W).__mount(p), props)
}
const refreshes = () => page.evaluate(() => (window as unknown as W).__refresh)
const retryBtn = () => page.getByRole('button', { name: /다시 불러오/ })

beforeAll(async () => {
  const html = await buildHtml()
  server = http.createServer((_q, s) => { s.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); s.end(html) })
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', () => r()))
  url = `http://127.0.0.1:${(server.address() as AddressInfo).port}/`
  browser = await chromium.launch()
  page = await browser.newPage({ viewport: { width: 1280, height: 900 } })
  page.on('pageerror', (e) => errors.push(String(e)))
  await page.route('**/*', (r) => (r.request().url().startsWith(url) ? r.continue() : (external++, r.abort())))
}, 120_000)

afterAll(async () => {
  await browser?.close()
  server?.close()
  expect(external).toBe(0)
})

beforeEach(async () => {
  await page.setViewportSize({ width: 1280, height: 900 })
})

describe('ComicsBrowser — 목록을 못 읽었을 때', () => {
  it('(a) 「다시 불러오기」 단추 → 같은 목록을 다시 읽는다(Enter · 클릭 각 1회)', async () => {
    await mount({ items: [], loadError: true })
    const btn = retryBtn()
    expect(await btn.count()).toBe(1)
    await btn.focus()
    await page.keyboard.press('Enter')
    await page.waitForTimeout(30)
    expect(await refreshes()).toBe(1)
    await btn.click()
    await page.waitForTimeout(30)
    expect(await refreshes()).toBe(2)
  })

  it('(b) 오류 알림 · 도서로 가는 길은 그대로 · 단추 44px · 초점 표시 · 넘침 없음', async () => {
    await mount({ items: [], loadError: true })
    expect(await page.getByRole('alert').count()).toBe(1)
    expect(await page.getByText('지금 만화 목록을 불러오지 못했어요').isVisible()).toBe(true)
    expect(await page.getByRole('link', { name: '도서 보러 가기' }).getAttribute('href')).toBe('/library/books')
    for (const w of [1280, 1440]) {
      await page.setViewportSize({ width: w, height: 900 })
      // 키보드: 도서 링크 다음 Tab 이 다시 불러오기 단추에 닿는다
      await page.getByRole('link', { name: '도서 보러 가기' }).focus()
      await page.keyboard.press('Tab')
      const btn = retryBtn()
      expect(await btn.evaluate((el) => el === document.activeElement)).toBe(true)
      if (CSS) {
        expect((await btn.boundingBox())!.height).toBeGreaterThanOrEqual(44)
        const ring = await btn.evaluate((el) => { const c = getComputedStyle(el); return `${c.boxShadow} ${c.outlineStyle}` })
        expect(ring).not.toBe('none none')
      }
      // 넘침은 실제 앱 CSS 가 있을 때만 의미가 있다(CSS 없이는 삽화가 원래 크기로 그려진다)
      if (CSS) expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true)
      if (SHOTS) await page.screenshot({ path: path.join(SHOTS, `comics-error-retry-${w}.png`), fullPage: true })
      await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur())
    }
  })
})

describe('대조 — 확인된 결과는 그대로', () => {
  it('(c) 실패가 아닌 빈 서가에는 다시 불러오기 단추가 없다', async () => {
    await mount({ items: [], loadError: false })
    expect(await page.getByText('아직 준비된 만화가 없어요').isVisible()).toBe(true)
    expect(await retryBtn().count()).toBe(0)
  })

  it('(d) 걸러진 빈 결과(주소의 레벨에 맞는 편 없음)의 「필터 초기화」는 레벨을 풀어 전체를 보인다', async () => {
    // 입문(V1) · 고급(V9) 두 편 — 주소는 중급(intermediate): 칩은 있지만 맞는 편이 없다
    await mount({ items: [item('a', 1), item('b', 9)] }, '?band=intermediate')
    expect(await page.getByText('이 레벨의 만화가 아직 없어요').isVisible()).toBe(true)
    expect(await retryBtn().count()).toBe(0)
    await page.getByRole('button', { name: '필터 초기화' }).click()
    expect(await page.getByRole('listitem').count()).toBe(2)
    expect(await page.evaluate(() => new URLSearchParams(location.search).get('band'))).toBeNull()
  })
})

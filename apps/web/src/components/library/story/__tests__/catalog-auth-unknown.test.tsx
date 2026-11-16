// apps/web/src/components/library/story/__tests__/catalog-auth-unknown.test.tsx
// T-0467 — 이야기 서가: 로그인 확인이 일시 실패하면(signedIn=false · progressError) 「로그아웃」으로 보이지 않고, 확인하지 못했다고 말하고 다시 시도를 준다.
//   실제 StoryCatalog 를 esbuild 로 묶어(story.module.css 포함) 127.0.0.1 정적 서버 + Playwright chromium 에 마운트한다.
//   대역: next/navigation · next/link · @/lib/analytics/client. 신원 원천은 주입(testOnlyKnownUserId). 실제 Auth · DB · 네트워크 없음.
//   STORY_CSS(앱 CSS) · STORY_SHOTS(저장 폴더)를 주면 PC 1280 · 1440 을 찍는다.
import fs from 'node:fs'
import http from 'node:http'
import path from 'node:path'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import type { AddressInfo } from 'node:net'
import type { Browser, Page } from '@playwright/test'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'

import type { StoryCatalogPageState } from '@/lib/library/story/learner-types'

import { KEY_A, VIEWER, catalogGuidance, progressRow, release } from './fixtures'

const here = path.dirname(fileURLToPath(import.meta.url))
const web = path.resolve(here, '../../../../..')
const req = createRequire(path.join(web, 'package.json'))
const { chromium } = req('@playwright/test') as typeof import('@playwright/test')
const esbuild = createRequire(req.resolve('vite'))('esbuild') as {
  build: (o: Record<string, unknown>) => Promise<{ outputFiles: { path: string; text: string }[] }>
}
const CSS = process.env.STORY_CSS ? fs.readFileSync(path.resolve(process.env.STORY_CSS), 'utf8') : ''
const SHOTS = process.env.STORY_SHOTS ? path.resolve(process.env.STORY_SHOTS) : null

const DOUBLES: Record<string, string> = {
  'next/navigation': `const w = window
export function useRouter() { return { push() {}, replace() {}, prefetch() {}, back() {}, refresh() { w.__refresh = (w.__refresh || 0) + 1 } } }
export function usePathname() { return '/library/stories' }
export function useSearchParams() { return new URLSearchParams('') }`,
  'next/link': `import { createElement } from 'react'
export default function Link({ href, children, prefetch, ...rest }) { return createElement('a', { href, ...rest }, children) }`,
  '@/lib/analytics/client': `export function track() {}`,
}

const ENTRY = `import { createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { flushSync } from 'react-dom'
import { StoryCatalog } from '__catalog__'
window.__refresh = 0
window.__mount = (state, known) => {
  const authSource = { subscribe: () => () => {}, currentUserId: () => new Promise(() => {}), testOnlyKnownUserId: () => known }
  const root = createRoot(document.getElementById('root'))
  flushSync(() => root.render(createElement(StoryCatalog, { state, authSource })))
}
window.__ready = true`

async function buildHtml(): Promise<string> {
  const names = Object.keys(DOUBLES).map((k) => k.replace(/[/@.-]/g, (c) => `\\${c}`)).join('|')
  const out = await esbuild.build({
    stdin: { contents: ENTRY, resolveDir: web, loader: 'jsx' },
    bundle: true,
    write: false,
    outdir: path.join(web, '.tmp-story-harness'),
    format: 'iife',
    jsx: 'automatic',
    define: { 'process.env.NODE_ENV': '"development"' },
    banner: { js: 'var process = { env: { NODE_ENV: "development" } };' },
    nodePaths: [path.join(web, 'node_modules')],
    loader: { '.tsx': 'tsx', '.ts': 'ts', '.module.css': 'local-css', '.svg': 'dataurl', '.png': 'dataurl', '.webp': 'dataurl' },
    plugins: [{
      name: 'doubles',
      setup(b: {
        onResolve(o: { filter: RegExp }, cb: (a: { path: string; kind: string }) => unknown): void
        onLoad(o: { filter: RegExp; namespace: string }, cb: (a: { path: string }) => unknown): void
        resolve(p: string, o: { resolveDir: string; kind: string }): Promise<unknown>
      }) {
        b.onResolve({ filter: /^__catalog__$/ }, () => ({ path: path.join(web, 'src/components/library/story/StoryCatalog.tsx') }))
        b.onResolve({ filter: new RegExp(`^(${names})$`) }, (a) => ({ path: a.path, namespace: 'double' }))
        b.onLoad({ filter: /.*/, namespace: 'double' }, (a) => ({ contents: DOUBLES[a.path]!, loader: 'jsx', resolveDir: web }))
        b.onResolve({ filter: /^@\// }, (a) => b.resolve('./src/' + a.path.slice(2), { resolveDir: web, kind: a.kind }))
      },
    }],
  })
  const js = out.outputFiles.find((f) => f.path.endsWith('.js'))!.text
  const moduleCss = out.outputFiles.filter((f) => f.path.endsWith('.css')).map((f) => f.text).join('\n')
  return `<!DOCTYPE html><html lang="ko"><head><meta charset="utf-8"><style>${CSS}\n${moduleCss}</style></head><body><div id="root"></div><script>${js.replace(/<\/script/g, '<\\/script')}</script></body></html>`
}

const temporary = { ok: false as const, code: 'temporary' as const, message: '잠시 연결이 불안정해요.', retryable: true }
const ready = (over: Partial<Extract<StoryCatalogPageState, { status: 'ready' }>>): StoryCatalogPageState => ({
  status: 'ready', signedIn: false, viewerId: null, releases: [release()], progress: null, progressError: null, guidance: catalogGuidance(), ...over,
})

type W = Window & { __ready?: boolean; __refresh: number; __mount: (s: unknown, known: string | null) => void }
let server: http.Server
let browser: Browser
let page: Page
let url = ''
let external = 0
const errors: string[] = []

const mount = async (state: StoryCatalogPageState, known: string | null = null) => {
  await page.goto(url)
  await page.waitForFunction(() => (window as unknown as W).__ready, undefined, { timeout: 10_000 }).catch(() => { throw new Error('not ready: ' + errors.join(' | ')) })
  await page.evaluate(([s, k]) => (window as unknown as W).__mount(s, k as string | null), [state, known] as const)
  await page.waitForTimeout(30)
}
const unknownNotice = () => page.locator('[data-story-identity="unknown"]')
const retryBtn = () => unknownNotice().getByRole('button', { name: '다시 시도' })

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

describe('StoryCatalog — 로그인 확인 일시 실패', () => {
  it('(a) signedIn=false · progressError(temporary) → 「로그인 상태를 확인하지 못했어요」 상태 + 다시 시도', async () => {
    await mount(ready({ progressError: temporary }))
    expect(await unknownNotice().count()).toBe(1)
    expect(await unknownNotice().getAttribute('role')).toBe('status')
    expect(await unknownNotice().textContent()).toContain('로그인 상태를 확인하지 못했어요')
    expect(await retryBtn().count()).toBe(1)
    // 판본 단추는 그대로(범위 밖 — 독서 화면이 서버에서 다시 판정한다)
    expect(await page.locator(`[data-story-open="reader"]`).count()).toBe(1)
  })

  it('(b) 다시 시도: 키보드 Enter → 서가를 다시 읽는다(refresh 1회) · 44px · 초점 표시 · 넘침 없음', async () => {
    await mount(ready({ progressError: temporary }))
    for (const w of [1280, 1440]) {
      await page.setViewportSize({ width: w, height: 900 })
      await page.waitForTimeout(20)
      await retryBtn().focus()
      expect(await retryBtn().evaluate((el) => el === document.activeElement)).toBe(true)
      if (CSS) {
        expect((await retryBtn().boundingBox())!.height).toBeGreaterThanOrEqual(44)
        const ring = await retryBtn().evaluate((el) => { const c = getComputedStyle(el); return `${c.outlineStyle}|${c.boxShadow}` })
        expect(ring).not.toBe('none|none')
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true)
      }
      if (SHOTS) await page.screenshot({ path: path.join(SHOTS, `story-catalog-identity-unknown-${w}.png`), fullPage: true })
    }
    await page.keyboard.press('Enter')
    await page.waitForTimeout(20)
    expect(await page.evaluate(() => (window as unknown as W).__refresh)).toBe(1)
  })
})

describe('대조 — 그대로인 것', () => {
  it('(c) 확정된 로그아웃(progressError=null) → 안내 없음 · 「로그인하고 읽기」 그대로', async () => {
    await mount(ready({}))
    expect(await unknownNotice().count()).toBe(0)
    expect(await page.locator('[data-story-progress="error"]').count()).toBe(0)
    expect(await page.locator(`[data-story-open="reader"]`).count()).toBe(1)
  })

  it('(d) 로그인 · 같은 사람 · 진도 오류 → 기존 「내 진도를 불러오지 못했어요」 하나만', async () => {
    await mount(ready({ signedIn: true, viewerId: VIEWER, progressError: temporary }), VIEWER)
    expect(await page.locator('[data-story-progress="error"]').count()).toBe(1)
    expect(await unknownNotice().count()).toBe(0)
  })

  it('(e) 서가 조회 실패(status error) → 서가 오류 화면 · 이 안내 없음', async () => {
    await mount({ status: 'error', failure: temporary })
    expect(await page.locator('[data-story-catalog="error"]').count()).toBe(1)
    expect(await unknownNotice().count()).toBe(0)
  })

  it('로그인 · 진도 있음 → 이 안내 없음', async () => {
    await mount(ready({ signedIn: true, viewerId: VIEWER, progress: [progressRow({ releaseKey: KEY_A })] }), VIEWER)
    expect(await unknownNotice().count()).toBe(0)
  })
})

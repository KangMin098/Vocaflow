// apps/web/src/app/(main)/settings/__tests__/settings-signout-failure.test.tsx
//
// T-0491 R2 — 설정의 로그아웃: 세션을 끝내지 못하면(signOut → { ok: false }) 로그아웃된 척하지 않는다.
//   누르면 「로그아웃 중...」(중복 누름 막힘) → 실패 → 이 화면에 머물며 role=alert 안내 + 「다시 시도」(44px · 초점 링),
//   자동 재시도 없음 → 「다시 시도」 를 눌러 성공하면 안내가 사라진다.
// 실제 설정 페이지(app/(main)/settings/page.tsx)를 esbuild 로 묶어 chromium 에 마운트. 대역: signOut(시험이 끝내는 대기 약속) ·
//   next/link · next/image. 외부 요청 0. SETTINGS_SRC 로 기준 커밋 원본을 넣으면 같은 시나리오로 기준선을 잰다.
//   APP_CSS(컴파일된 앱 CSS)가 있으면 PC 1280 · 1440 에서 실패 안내를 재고 SHOTS 에 찍는다.
import fs from 'node:fs'
import http from 'node:http'
import type { AddressInfo } from 'node:net'
import { createRequire } from 'node:module'
import { resolve } from 'node:path'
import { chromium, type Browser, type Page } from '@playwright/test'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'

const WEB = resolve(__dirname, '../../../../..')
const TARGET = 'src/app/(main)/settings/page.tsx'
const vitestRequire = createRequire(createRequire(resolve(WEB, 'package.json')).resolve('vitest/package.json'))
interface Resolved { path: string; namespace?: string }
interface PluginBuild {
  onResolve(o: { filter: RegExp }, cb: (a: { path: string; kind: string }) => Resolved | Promise<Resolved>): void
  onLoad(o: { filter: RegExp; namespace: string }, cb: (a: { path: string }) => { contents: string; loader: string; resolveDir: string }): void
  resolve(p: string, o: { resolveDir: string; kind: string }): Promise<Resolved>
}
const esbuild = createRequire(vitestRequire.resolve('vite'))('esbuild') as {
  build(o: Record<string, unknown> & { plugins: { name: string; setup(b: PluginBuild): void }[] }): Promise<{ outputFiles: { text: string }[] }>
}
const DOUBLES: Record<string, string> = {
  '@/hooks/useAuth': `export function signOut() { window.__signOutCalls += 1; return new Promise((res) => { window.__finishSignOut = res }) }
export function useUser() { return { user: null, profile: null, role: null, isLoading: false, isAuthenticated: true } }`,
  'next/link': `import { createElement, forwardRef } from 'react'
export default forwardRef(function Link({ href, children, prefetch, ...rest }, ref) { return createElement('a', { ...rest, ref, href: typeof href === 'string' ? href : '#' }, children) })`,
  'next/image': `import { createElement } from 'react'
export default function Image({ src, alt, fill, priority, sizes, ...rest }) { return createElement('img', { ...rest, src: '', alt }) }`,
  'next/navigation': `export function useRouter() { return { push() {}, replace() {}, back() {}, refresh() {}, prefetch() {} } }
export function usePathname() { return '/settings' }
export function useSearchParams() { return new URLSearchParams('') }`,
}
const ENTRY = `import { createElement as h } from 'react'
import { createRoot } from 'react-dom/client'
import SettingsPage from '@/app/(main)/settings/page'
window.__signOutCalls = 0
createRoot(document.getElementById('root')).render(h(SettingsPage))
window.__ready = true`

async function build(css: string): Promise<string> {
  const override = process.env.SETTINGS_SRC
  const out = await esbuild.build({
    stdin: { contents: ENTRY, resolveDir: WEB, loader: 'jsx' },
    bundle: true, write: false, format: 'iife', jsx: 'automatic',
    define: { 'process.env.NODE_ENV': '"production"' },
    nodePaths: [resolve(WEB, 'node_modules')],
    loader: { '.tsx': 'tsx', '.ts': 'ts', '.css': 'empty' },
    logLevel: 'silent',
    plugins: [{
      name: 'doubles',
      setup(b) {
        const names = Object.keys(DOUBLES).map((n) => n.replace(/[/.@]/g, (c) => '\\' + c)).join('|')
        b.onResolve({ filter: new RegExp(`^(${names})$`) }, (a) => ({ path: a.path, namespace: 'double' }))
        b.onLoad({ filter: /.*/, namespace: 'double' }, (a) => ({ contents: DOUBLES[a.path]!, loader: 'jsx', resolveDir: WEB }))
        b.onResolve({ filter: /^@\// }, async (a) => {
          const rel = 'src/' + a.path.slice(2)
          if (override && (rel === TARGET || rel + '.tsx' === TARGET)) return { path: resolve(override) }
          return b.resolve('./' + rel, { resolveDir: WEB, kind: a.kind })
        })
      },
    }],
  })
  return `<!DOCTYPE html><html lang="ko" data-skin="tines"><head><meta charset="utf-8"><style>${css}</style></head><body><div id="root"></div><script>window.process={env:{NODE_ENV:'production'}}</script><script>${out.outputFiles[0]!.text.replace(/<\/script/g, '<\\/script')}</script></body></html>`
}

const CSS = process.env.APP_CSS ? fs.readFileSync(resolve(process.env.APP_CSS), 'utf8') : ''
const SHOTS = process.env.SHOTS ? resolve(process.env.SHOTS) : null
const LABEL = process.env.SHOT_LABEL ?? 'fixed'
type W = Window & { __ready?: boolean; __signOutCalls: number; __finishSignOut?: (v: unknown) => void }
let browser: Browser
let page: Page
let server: http.Server
let origin = ''
let external = 0
const errors: string[] = []

beforeAll(async () => {
  const html = await build(CSS)
  server = http.createServer((_q, s) => { s.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); s.end(html) })
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', () => r()))
  origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
  browser = await chromium.launch()
}, 120_000)
afterAll(async () => {
  await browser?.close()
  server?.close()
  expect(external).toBe(0)
})
beforeEach(async () => {
  errors.length = 0
  await page?.close()
  page = await browser.newPage({ viewport: { width: 1280, height: 900 } })
  page.on('pageerror', (e) => errors.push(String(e)))
  await page.route('**/*', (r) => (r.request().url().startsWith(origin) ? r.continue() : (external++, r.abort())))
  await page.goto(origin + '/settings')
  await page.waitForFunction(() => (window as unknown as W).__ready)
  await page.getByRole('button', { name: '로그아웃' }).waitFor()
})

const calls = () => page.evaluate(() => (window as unknown as W).__signOutCalls)
const finish = async (ok: boolean) => { await page.evaluate((v) => (window as unknown as W).__finishSignOut!({ ok: v }), ok); await page.waitForTimeout(50) }
const alertBox = () => page.getByTestId('settings-signout-failed')

describe('설정 로그아웃 — 실패를 로그아웃으로 위장하지 않는다', () => {
  it('누름 → 「로그아웃 중...」(중복 누름 막힘) → 실패 → role=alert 안내 + 다시 시도 · 이 화면 · 자동 재시도 없음', async () => {
    await page.getByRole('button', { name: '로그아웃' }).click()
    const pending = page.getByRole('button', { name: '로그아웃 중...' })
    expect(await pending.isDisabled()).toBe(true)
    await pending.click({ force: true }).catch(() => {})
    expect(await calls()).toBe(1)
    await finish(false)
    expect(await alertBox().count()).toBe(1)
    expect(await alertBox().getAttribute('role')).toBe('alert')
    expect(await alertBox().innerText()).toContain('로그아웃하지 못했어요')
    expect(page.url()).toBe(origin + '/settings')
    await page.waitForTimeout(300)
    expect(await calls()).toBe(1) // 자동 재시도 없음
    expect(errors).toEqual([])
  })

  it('「다시 시도」 → 대기 중 「다시 시도하는 중...」 → 성공하면 안내가 사라진다', async () => {
    await page.getByRole('button', { name: '로그아웃' }).click()
    await finish(false)
    await page.getByTestId('settings-signout-retry').click()
    expect(await page.getByTestId('settings-signout-retry').innerText()).toBe('다시 시도하는 중...')
    expect(await calls()).toBe(2)
    await finish(true)
    expect(await alertBox().count()).toBe(0)
    expect(errors).toEqual([])
  })

  it('성공(첫 누름)이면 안내가 생기지 않는다(회귀)', async () => {
    await page.getByRole('button', { name: '로그아웃' }).click()
    await finish(true)
    expect(await alertBox().count()).toBe(0)
  })
})

describe.skipIf(!CSS)('PC 1280 · 1440 — 실패 안내(실제 앱 CSS)', () => {
  it.each([1280, 1440])('%ipx: 다시 시도 ≥ 44 · Tab 초점 링 · 가로 넘침 0 · 페이지 오류 0', async (width) => {
    await page.setViewportSize({ width, height: 900 })
    await page.getByRole('button', { name: '로그아웃' }).click()
    await finish(false)
    const retry = page.getByTestId('settings-signout-retry')
    await page.getByRole('button', { name: '로그아웃' }).focus()
    await page.keyboard.press('Tab')
    const m = await retry.evaluate((el) => {
      const r = el.getBoundingClientRect(); const cs = getComputedStyle(el)
      return { focused: el === document.activeElement, w: r.width, h: r.height, shadow: cs.boxShadow }
    })
    const ov = await page.evaluate(() => ({ doc: document.documentElement.scrollWidth, vw: innerWidth }))
    if (SHOTS) {
      fs.mkdirSync(SHOTS, { recursive: true })
      await alertBox().scrollIntoViewIfNeeded()
      await page.screenshot({ path: resolve(SHOTS, `pc-${width}-${LABEL}-signout-failed.png`) })
      fs.writeFileSync(resolve(SHOTS, `measure-${LABEL}-${width}.json`), JSON.stringify({ ...m, ov, errors: [...errors] }, null, 2))
    }
    expect(m.focused).toBe(true)
    expect(m.h).toBeGreaterThanOrEqual(44)
    expect(m.w).toBeGreaterThanOrEqual(44)
    expect(m.shadow).not.toBe('none')
    expect(ov.doc).toBeLessThanOrEqual(ov.vw)
    expect(errors).toEqual([])
  })
})

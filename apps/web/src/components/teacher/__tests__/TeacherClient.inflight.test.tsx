// apps/web/src/components/teacher/__tests__/TeacherClient.inflight.test.tsx
// T-0404 — 실제 TeacherClient 를 chromium 에 마운트해 클래스 개설 · 초대코드 참여의 진행 중 잠금과 거부 처리를 본다.
// 선언한 대역: createClass · joinClassByCode(지연 Promise · 호출 기록) · noteInviteShared · next/navigation(router.refresh 기록) ·
//   next/link · @/lib/supabase/client(불리면 던짐). 실제 Auth · 서버 action · DB 0, 외부 요청 0.
// TEACHER_SRC 로 기준 커밋 원본을 넣으면 같은 시나리오로 기준선을 잰다.
import { createRequire } from 'node:module'
import http from 'node:http'
import { resolve } from 'node:path'
import type { AddressInfo } from 'node:net'
import { chromium, type Browser, type Page } from '@playwright/test'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'

const WEB = resolve(__dirname, '../../../..')
const SRC = process.env.TEACHER_SRC ? resolve(process.env.TEACHER_SRC) : resolve(WEB, 'src/components/teacher/TeacherClient.tsx')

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
  '@/lib/teacher/class-actions': `export function createClass(name) { return window.__act('create', name) }
export function joinClassByCode(code) { return window.__act('join', code) }
export function noteInviteShared() { return Promise.resolve() }`,
  'next/navigation': `export function useRouter() { return window.__router }
export function useSearchParams() { return new URLSearchParams('') }
export function usePathname() { return '/teacher' }`,
  'next/link': `import { createElement, forwardRef } from 'react'
export default forwardRef(function Link({ href, prefetch, ...rest }, ref) { return createElement('a', { ...rest, href, ref }) })`,
  '@/lib/supabase/client': `export function createClient() { window.__supabase = (window.__supabase || 0) + 1; throw new Error('no supabase in harness') }`,
}

export const ENTRY = `import { createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { flushSync } from 'react-dom'
import { TeacherClient } from '__src__'
window.__calls = []; window.__refresh = 0; window.__unhandled = 0
window.addEventListener('unhandledrejection', (e) => { window.__unhandled++; e.preventDefault() })
window.__act = (kind, arg) => new Promise((resolve, reject) => { window.__calls.push({ kind, arg, resolve, reject }) })
window.__router = { push() {}, replace() {}, prefetch() {}, back() {}, refresh: () => { window.__refresh++ } }
let root = null
window.__mount = (props) => {
  if (!root) root = createRoot(document.getElementById('root'))
  flushSync(() => root.render(createElement(TeacherClient, { classes: [], memberships: [], ...props })))
}
window.__unmount = () => { flushSync(() => root.unmount()); root = null }
window.__ready = true`

export async function buildHarness(css = ''): Promise<string> {
  const out = await esbuild.build({
    stdin: { contents: ENTRY, resolveDir: WEB, loader: 'jsx' },
    bundle: true, write: false, format: 'iife', jsx: 'automatic',
    define: { 'process.env.NODE_ENV': '"development"', 'process.env': '{}' },
    nodePaths: [resolve(WEB, 'node_modules')],
    loader: { '.tsx': 'tsx', '.ts': 'ts' },
    plugins: [{
      name: 'doubles',
      setup(b) {
        b.onResolve({ filter: /^__src__$/ }, () => ({ path: SRC }))
        b.onResolve({ filter: /^(next\/navigation|next\/link|@\/lib\/teacher\/class-actions|@\/lib\/supabase\/client)$/ }, (a) => ({ path: a.path, namespace: 'double' }))
        b.onLoad({ filter: /.*/, namespace: 'double' }, (a) => ({ contents: DOUBLES[a.path], loader: 'jsx', resolveDir: WEB }))
        b.onResolve({ filter: /^@\// }, async (a) => b.resolve('./src/' + a.path.slice(2), { resolveDir: WEB, kind: a.kind }))
      },
    }],
  })
  return `<!DOCTYPE html><html lang="ko"><head><meta charset="utf-8"><style>${css}</style></head><body><div id="top" tabindex="-1"></div><div id="root"></div><script>${out.outputFiles[0].text.replace(/<\/script/g, '<\\/script')}</script></body></html>`
}

let server: http.Server
let browser: Browser
let page: Page
let url = ''
let external = 0
const pageErrors: string[] = []

beforeAll(async () => {
  const html = await buildHarness()
  server = http.createServer((_q, s) => { s.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); s.end(html) })
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', () => r()))
  url = `http://127.0.0.1:${(server.address() as AddressInfo).port}/`
  browser = await chromium.launch()
  page = await browser.newPage({ viewport: { width: 1280, height: 900 } })
  page.on('pageerror', (e) => pageErrors.push(String(e)))
  await page.route('**/*', (r) => (r.request().url().startsWith(url) ? r.continue() : (external++, r.abort())))
}, 120_000)

afterAll(async () => {
  await browser?.close()
  server?.close()
  expect(external).toBe(0)
  expect(pageErrors).toEqual([])
})

beforeEach(async () => {
  await page.goto(url)
  await page.waitForFunction(() => (window as unknown as { __ready?: boolean }).__ready)
  await page.evaluate(() => (window as unknown as W).__mount({}))
})

type W = Window & { __calls: { kind: string; arg: string; resolve: (v: unknown) => void; reject: (e: unknown) => void }[]; __refresh: number; __unhandled: number; __mount: (p: object) => void; __unmount: () => void; __supabase?: number }
const calls = () => page.evaluate(() => (window as unknown as W).__calls.map((c) => `${c.kind}:${c.arg}`))
const settle = (i: number, v: unknown) => page.evaluate(([n, x]) => (window as unknown as W).__calls[n as number].resolve(x), [i, v] as const)
const reject = (i: number) => page.evaluate((n) => (window as unknown as W).__calls[n].reject(new Error('fetch failed: 503 upstream')), i)
const tick = (ms = 40) => page.evaluate((t) => new Promise((r) => setTimeout(r, t)), ms)
const nameInput = () => page.getByLabel('클래스 이름')
const codeInput = () => page.getByLabel('초대코드')
const createBtn = () => page.getByRole('button', { name: /개설/ })
const joinBtn = () => page.getByRole('button', { name: /참여하기|참여하는 중/ })
const text = () => page.locator('#root').innerText()
const refreshes = () => page.evaluate(() => (window as unknown as W).__refresh)
const unhandled = () => page.evaluate(() => (window as unknown as W).__unhandled)

describe('진행 중 잠금 — 응답이 올 때까지 한 번만', () => {
  it('개설: 응답 대기 중 다시 누르기 → createClass 1회(기준 bba2733c/ddd49ea2 에서는 2회)', async () => {
    await nameInput().fill('3-2반 영어')
    await createBtn().click()
    await tick()
    await createBtn().click({ force: true })
    await tick()
    expect(await calls()).toEqual(['create:3-2반 영어'])
  })

  it('개설: 같은 프레임 두 번 클릭 · Enter 반복 → 1회, 진행 중 aria-busy · 초점 유지', async () => {
    await nameInput().fill('3-2반 영어')
    await createBtn().evaluate((b) => { (b as HTMLButtonElement).click(); (b as HTMLButtonElement).click() })
    await createBtn().focus()
    await page.keyboard.press('Enter')
    await page.keyboard.press('Enter')
    await tick()
    expect(await calls()).toEqual(['create:3-2반 영어'])
    expect(await createBtn().getAttribute('aria-busy')).toBe('true')
    expect(await page.evaluate(() => document.activeElement?.textContent?.trim())).toMatch(/개설/)
  })

  it('참여: 응답 대기 중 다시 누르기 · Enter → joinClassByCode 1회', async () => {
    await codeInput().fill('abc123')
    await joinBtn().click()
    await tick()
    await joinBtn().click({ force: true })
    await joinBtn().focus()
    await page.keyboard.press('Enter')
    await tick()
    expect(await calls()).toEqual(['join:ABC123'])
    expect(await joinBtn().getAttribute('aria-busy')).toBe('true')
  })
})

describe('결과 처리', () => {
  it('개설 거부 → 「만들어졌을 수도」 alert · 처리 안 된 거부 0 · 버튼 다시 사용 · 입력 유지 · refresh 0 · 백엔드 문구 노출 0', async () => {
    await nameInput().fill('3-2반 영어')
    await createBtn().click()
    await tick()
    await reject(0)
    await tick()
    const alert = await page.getByRole('alert').innerText()
    expect(alert).toContain('결과를 확인하지 못했어요')
    expect(alert).toContain('만들어졌을 수도')
    expect(await text()).not.toMatch(/503|upstream|fetch failed/)
    expect(await unhandled()).toBe(0)
    expect(await createBtn().getAttribute('aria-busy')).toBeNull()
    expect(await createBtn().isEnabled()).toBe(true)
    expect(await nameInput().inputValue()).toBe('3-2반 영어')
    expect(await refreshes()).toBe(0)
    expect(await calls()).toEqual(['create:3-2반 영어'])
  })

  it('참여 거부 → 「참여됐을 수도」 alert · 처리 안 된 거부 0 · 버튼 다시 사용 · 자동 재시도 0', async () => {
    await codeInput().fill('ABC123')
    await joinBtn().click()
    await tick()
    await reject(0)
    await tick()
    const alert = await page.getByRole('alert').innerText()
    expect(alert).toContain('결과를 확인하지 못했어요')
    expect(alert).toContain('참여됐을 수도')
    expect(await unhandled()).toBe(0)
    expect(await joinBtn().isEnabled()).toBe(true)
    await tick(100)
    expect(await calls()).toEqual(['join:ABC123'])
  })

  it('ok:false → 기존 문구 그대로', async () => {
    await codeInput().fill('ABC123')
    await joinBtn().click()
    await settle(0, { ok: false, error: '초대코드를 찾을 수 없어요.' })
    await tick()
    expect(await page.getByRole('alert').innerText()).toBe('초대코드를 찾을 수 없어요.')
    await nameInput().fill('반')
    await createBtn().click()
    await settle(1, { ok: false })
    await tick()
    expect(await page.getByRole('alert').innerText()).toBe('개설에 실패했어요.')
  })

  it('ok → 입력 비움 · refresh 1회 · 다시 누를 수 있음', async () => {
    await nameInput().fill('3-2반 영어')
    await createBtn().click()
    await settle(0, { ok: true })
    await tick()
    expect(await nameInput().inputValue()).toBe('')
    expect(await refreshes()).toBe(1)
    await codeInput().fill('ABC123')
    await joinBtn().click()
    await settle(1, { ok: true })
    await tick()
    expect(await codeInput().inputValue()).toBe('')
    expect(await refreshes()).toBe(2)
  })

  it('개설과 참여는 서로의 잠금을 풀지 않는다 — 개설 대기 중 참여 거부 → 개설은 계속 진행 중', async () => {
    await nameInput().fill('반')
    await codeInput().fill('ABC123')
    await createBtn().click()
    await joinBtn().click()
    await tick()
    await reject(1)
    await tick()
    expect(await createBtn().getAttribute('aria-busy')).toBe('true')
    await settle(0, { ok: true })
    await tick()
    expect(await createBtn().getAttribute('aria-busy')).toBeNull()
  })

  it('언마운트 뒤 늦은 거부 · 성공 → 페이지 오류 · 처리 안 된 거부 0 · refresh 0', async () => {
    await nameInput().fill('반')
    await createBtn().click()
    await codeInput().fill('ABC123')
    await joinBtn().click()
    await page.evaluate(() => (window as unknown as W).__unmount())
    await reject(0)
    await settle(1, { ok: true })
    await tick()
    expect(await unhandled()).toBe(0)
    expect(await refreshes()).toBe(0)
    expect(await page.evaluate(() => (window as unknown as W).__supabase ?? 0)).toBe(0)
  })
})

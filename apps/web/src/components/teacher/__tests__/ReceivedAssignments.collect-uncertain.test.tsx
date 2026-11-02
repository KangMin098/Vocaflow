// apps/web/src/components/teacher/__tests__/ReceivedAssignments.collect-uncertain.test.tsx
// T-0386 — 실제 ReceivedAssignments(+ 실제 useStoryAuthGuard)를 chromium 에 마운트해 담기 요청이 **거부**됐을 때를 본다.
// 선언한 대역: markAssignmentCollected(지연 Promise · 호출 기록) · 인증 원천(StoryAuthSourceContext, 동기 신원) · next/link ·
//   @/lib/supabase/client(불리면 던짐). 실제 Auth · 서버 action · DB 0, 외부 요청 0.
import { createRequire } from 'node:module'
import http from 'node:http'
import { resolve } from 'node:path'
import type { AddressInfo } from 'node:net'
import { chromium, type Browser, type Page } from '@playwright/test'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'

const WEB = resolve(__dirname, '../../../..')
const SRC = process.env.RECEIVED_SRC ? resolve(process.env.RECEIVED_SRC) : resolve(WEB, 'src/components/teacher/ReceivedAssignments.tsx')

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
  '@/lib/teacher/assignment-actions': `export function markAssignmentCollected(id) { return window.__collect(id) }`,
  '@/lib/supabase/client': `export function createClient() { window.__supabase = (window.__supabase || 0) + 1; throw new Error('no supabase in harness') }`,
  'next/link': `import { createElement, forwardRef } from 'react'
export default forwardRef(function Link({ href, prefetch, ...rest }, ref) { return createElement('a', { ...rest, href, ref }) })`,
}

export const ENTRY = `import { createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { flushSync } from 'react-dom'
import { ReceivedAssignments } from '__src__'
import { StoryAuthSourceContext } from '@/components/library/story/use-story-auth-guard'
window.__calls = []; window.__unhandled = 0
window.addEventListener('unhandledrejection', () => { window.__unhandled++ })
window.__collect = (id) => new Promise((resolve, reject) => { window.__calls.push({ id, resolve, reject }) })
window.__uid = null
const listeners = new Set()
const source = { subscribe(l) { listeners.add(l); return () => listeners.delete(l) }, currentUserId: () => new Promise(() => {}), testOnlyKnownUserId: () => window.__uid }
window.__auth = (uid) => { window.__uid = uid; for (const l of [...listeners]) l({ event: uid ? 'SIGNED_IN' : 'SIGNED_OUT', userId: uid }) }
let root = null
window.__mount = ({ browserUid, ...props }) => {
  if (browserUid !== undefined) window.__uid = browserUid
  if (!root) root = createRoot(document.getElementById('root'))
  flushSync(() => root.render(createElement(StoryAuthSourceContext.Provider, { value: source }, createElement('div', { style: { maxWidth: '720px', margin: '0 auto', padding: '24px' } }, createElement(ReceivedAssignments, props)))))
}
window.__unmount = () => { flushSync(() => root.unmount()); root = null }
window.__ready = true`

export async function buildHarness(css = ''): Promise<string> {
  const out = await esbuild.build({
    stdin: { contents: ENTRY, resolveDir: WEB, loader: 'jsx' },
    bundle: true, write: false, format: 'iife', jsx: 'automatic',
    define: { 'process.env.NODE_ENV': '"development"' },
    nodePaths: [resolve(WEB, 'node_modules')],
    loader: { '.tsx': 'tsx', '.ts': 'ts' },
    plugins: [{
      name: 'doubles',
      setup(b) {
        b.onResolve({ filter: /^__src__$/ }, () => ({ path: SRC }))
        b.onResolve({ filter: /^(next\/link|@\/lib\/supabase\/client|@\/lib\/teacher\/assignment-actions)$/ }, (a) => ({ path: a.path, namespace: 'double' }))
        b.onLoad({ filter: /.*/, namespace: 'double' }, (a) => ({ contents: DOUBLES[a.path], loader: 'jsx', resolveDir: WEB }))
        b.onResolve({ filter: /^@\// }, async (a) => b.resolve('./src/' + a.path.slice(2), { resolveDir: WEB, kind: a.kind }))
      },
    }],
  })
  return `<!DOCTYPE html><html lang="ko"><head><meta charset="utf-8"><style>${css}</style></head><body><div id="top" tabindex="-1"></div><div id="root"></div><script>${out.outputFiles[0].text.replace(/<\/script/g, '<\\/script')}</script></body></html>`
}

export const U1 = 'aaaaaaaa-0000-4000-8000-00000000000a'
export const U2 = 'bbbbbbbb-0000-4000-8000-00000000000b'
export const A1 = { id: 'a1', classId: 'c', className: '1반', title: '7과 어휘', words: [{ w: 'harbour', m: '항구' }, { w: 'tide', m: '조수' }], createdAt: '2026-10-29T00:00:00Z' }
export const A2 = { id: 'a2', classId: 'c', className: '1반', title: '8과 어휘', words: [{ w: 'anchor', m: '닻' }], createdAt: '2026-10-30T00:00:00Z' }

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
})

type W = Window & { __calls: { id: string; resolve: (v: unknown) => void; reject: (e: unknown) => void }[]; __unhandled: number; __mount: (p: object) => void; __unmount: () => void; __auth: (u: string | null) => void; __supabase?: number }
const mount = (p: object) => page.evaluate((x) => (window as unknown as W).__mount(x), p)
const calls = () => page.evaluate(() => (window as unknown as W).__calls.map((c) => c.id))
const settle = (i: number, v: unknown) => page.evaluate(([n, x]) => (window as unknown as W).__calls[n as number].resolve(x), [i, v] as const)
const reject = (i: number) => page.evaluate((n) => (window as unknown as W).__calls[n].reject(new Error('fetch failed: 502 upstream detail')), i)
const tick = () => page.evaluate(() => new Promise((r) => setTimeout(r, 40)))
const text = () => page.locator('#root').innerText()
const collectBtn = (n = 0) => page.locator('li button').filter({ hasText: /단어장에 담기|담았어요/ }).nth(n)
const UNCERTAIN = '담기 결과를 확인하지 못했어요'
const unhandled = () => page.evaluate(() => (window as unknown as W).__unhandled)

describe('담기 거부(응답 유실) — 결과를 단정하지 않는다', () => {
  it('거부 → 일반 「확인하지 못했어요」 alert · 버튼 다시 사용 가능 · 담음 표시 없음 · 미처리 거부 0 · 백엔드 오류 문구 노출 0', async () => {
    await mount({ assignments: [A1], viewerId: U1, browserUid: U1 })
    await collectBtn().click()
    await tick()
    expect(await collectBtn().getAttribute('aria-disabled')).toBe('true')
    expect(await collectBtn().getAttribute('aria-busy')).toBe('true')
    await collectBtn().click({ force: true })
    await collectBtn().evaluate((b) => { (b as HTMLButtonElement).click() })
    expect(await calls()).toEqual(['a1'])
    await reject(0)
    await tick()
    const t = await text()
    expect(t).toContain(UNCERTAIN)
    expect(t).toContain('담겼을 수도, 아직 안 담겼을 수도 있어요')
    expect(t).not.toMatch(/담았어요|기록하지 못했어요|502|upstream|fetch failed|게임에는 나오지 않아요/)
    expect(await page.getByRole('alert').count()).toBe(1)
    expect(await collectBtn().isEnabled()).toBe(true)
    expect(await collectBtn().getAttribute('aria-disabled')).toBeNull()
    expect(await collectBtn().innerText()).toBe('단어장에 담기')
    expect(await unhandled()).toBe(0)
    expect(await calls()).toEqual(['a1'])
  })

  it('다시 그려도(같은 props) · catch · finally 에서 새 호출 0, 자동 재전송 없음', async () => {
    await mount({ assignments: [A1], viewerId: U1, browserUid: U1 })
    await collectBtn().click()
    await reject(0)
    await tick()
    await mount({ assignments: [A1], viewerId: U1 })
    await tick()
    expect(await calls()).toEqual(['a1'])
    expect(await text()).toContain(UNCERTAIN)
  })

  it('키보드: Enter 로 담기 → 거부 → alert 를 읽을 수 있고 초점은 다시 쓸 수 있는 버튼에 남는다', async () => {
    await mount({ assignments: [A1], viewerId: U1, browserUid: U1 })
    await collectBtn().focus()
    await page.keyboard.press('Enter')
    await page.keyboard.press('Enter')
    await tick()
    expect(await calls()).toEqual(['a1'])
    expect(await page.evaluate(() => document.activeElement?.textContent?.trim())).toBe('단어장에 담기')
    await reject(0)
    await tick()
    expect(await page.evaluate(() => document.activeElement?.textContent?.trim())).toBe('단어장에 담기')
    expect(await page.getByRole('alert').innerText()).toContain(UNCERTAIN)
  })
})

describe('정상 흐름은 그대로', () => {
  it('ok:true → 담았어요 · 게임 제외 수 안내 · uncertain 없음', async () => {
    await mount({ assignments: [A1], viewerId: U1, browserUid: U1 })
    await collectBtn().click()
    await settle(0, { ok: true, unplayable: 2 })
    await tick()
    const t = await text()
    expect(t).toContain('담았어요')
    expect(t).toContain('2개')
    expect(t).not.toContain(UNCERTAIN)
  })

  it('ok:false → 서버가 준 오류 그대로(기존 문구) · uncertain 없음', async () => {
    await mount({ assignments: [A1], viewerId: U1, browserUid: U1 })
    await collectBtn().click()
    await settle(0, { ok: false, error: '학급 구성원만 담을 수 있어요.' })
    await tick()
    const t = await text()
    expect(t).toContain('학급 구성원만 담을 수 있어요.')
    expect(t).not.toContain(UNCERTAIN)
    expect(await collectBtn().isEnabled()).toBe(true)
  })

  it('ok:false 오류 문구가 없으면 기존 기본 문구', async () => {
    await mount({ assignments: [A1], viewerId: U1, browserUid: U1 })
    await collectBtn().click()
    await settle(0, { ok: false })
    await tick()
    expect(await text()).toContain('기록하지 못했어요.')
  })

  it('거부 뒤 다시 눌러 ok → uncertain 사라지고 담았어요', async () => {
    await mount({ assignments: [A1], viewerId: U1, browserUid: U1 })
    await collectBtn().click()
    await reject(0)
    await tick()
    await collectBtn().click()
    await settle(1, { ok: true })
    await tick()
    expect(await text()).not.toContain(UNCERTAIN)
    expect(await text()).toContain('담았어요')
  })
})

describe('늦은 옛 거부는 지금 화면을 덮지 않는다', () => {
  it('보는 사람 U1 → U2 로 바뀐 뒤 옛 거부 → uncertain 0', async () => {
    await mount({ assignments: [A1], viewerId: U1, browserUid: U1 })
    await collectBtn().click()
    await mount({ assignments: [A1], viewerId: U2, browserUid: U2 })
    await reject(0)
    await tick()
    expect(await text()).not.toContain(UNCERTAIN)
  })

  it('브라우저 인증이 바뀐 뒤(인증 세대 증가) 옛 거부 → uncertain 0', async () => {
    await mount({ assignments: [A1], viewerId: U1, browserUid: U1 })
    await collectBtn().click()
    await page.evaluate((u) => (window as unknown as W).__auth(u), U2)
    await reject(0)
    await tick()
    expect(await text()).not.toContain(UNCERTAIN)
  })

  it('그 과제가 목록에서 빠진 뒤 옛 거부 → uncertain 0', async () => {
    await mount({ assignments: [A1, A2], viewerId: U1, browserUid: U1 })
    await collectBtn(0).click()
    await mount({ assignments: [A2], viewerId: U1 })
    await reject(0)
    await tick()
    expect(await text()).not.toContain(UNCERTAIN)
  })

  it('A2 의 지금 오류(ok:false)를 A1 의 늦은 거부가 덮지 않는다(과제 목록 교체)', async () => {
    await mount({ assignments: [A1], viewerId: U1, browserUid: U1 })
    await collectBtn().click()
    await mount({ assignments: [A2], viewerId: U1 })
    await collectBtn().click()
    await settle(1, { ok: false, error: '지금 과제의 오류' })
    await tick()
    await reject(0)
    await tick()
    const t = await text()
    expect(t).toContain('지금 과제의 오류')
    expect(t).not.toContain(UNCERTAIN)
  })

  it('이미 보이던 uncertain 은 보는 사람이 바뀌면 첫 렌더부터 숨는다', async () => {
    await mount({ assignments: [A1], viewerId: U1, browserUid: U1 })
    await collectBtn().click()
    await reject(0)
    await tick()
    expect(await text()).toContain(UNCERTAIN)
    await mount({ assignments: [A1], viewerId: U2, browserUid: U2 })
    expect(await text()).not.toContain(UNCERTAIN)
  })

  it('언마운트 뒤 늦은 거부 → 페이지 오류 · 미처리 거부 0', async () => {
    await mount({ assignments: [A1], viewerId: U1, browserUid: U1 })
    await collectBtn().click()
    await page.evaluate(() => (window as unknown as W).__unmount())
    await reject(0)
    await tick()
    expect(await unhandled()).toBe(0)
  })
})

describe('기존 회귀 보존', () => {
  it('same 이면 단어장 검색 링크 유지 · 인증 바뀌면 링크 0 · supabase 실제 클라이언트 0', async () => {
    await mount({ assignments: [A1], viewerId: U1, browserUid: U1 })
    expect(await page.locator('[data-testid="received-word-vault-link"]').count()).toBeGreaterThan(0)
    await page.evaluate((u) => (window as unknown as W).__auth(u), U2)
    expect(await page.locator('[data-testid="received-word-vault-link"]').count()).toBe(0)
    expect(await page.evaluate(() => (window as unknown as W).__supabase ?? 0)).toBe(0)
  })
})

describe('Root P2-LATE-FINALLY-BUSY — 옛 요청의 finally 는 지금 요청의 진행 중 표시를 지우지 못한다', () => {
  it('A1 대기 → 목록 A2 로 교체 · A2 대기 → A1 거부: A2 는 계속 aria-busy/aria-disabled, A2 가 끝나야 풀린다', async () => {
    await mount({ assignments: [A1], viewerId: U1, browserUid: U1 })
    await collectBtn().click()
    await mount({ assignments: [A2], viewerId: U1 })
    await collectBtn().click()
    await tick()
    expect(await calls()).toEqual(['a1', 'a2'])
    expect(await collectBtn().getAttribute('aria-busy')).toBe('true')
    await reject(0)
    await tick()
    expect(await collectBtn().getAttribute('aria-busy')).toBe('true')
    expect(await collectBtn().getAttribute('aria-disabled')).toBe('true')
    expect(await text()).not.toContain(UNCERTAIN)
    await settle(1, { ok: true })
    await tick()
    expect(await collectBtn().getAttribute('aria-busy')).toBeNull()
    expect(await text()).toContain('담았어요')
  })

  it('같은 과제 id 로 수명만 바뀜(U1 → U2): 옛 U1 요청의 거부가 U2 의 진행 중 표시를 지우지 못한다', async () => {
    await mount({ assignments: [A1], viewerId: U1, browserUid: U1 })
    await collectBtn().click()
    await mount({ assignments: [A1], viewerId: U2, browserUid: U2 })
    expect(await collectBtn().getAttribute('aria-busy')).toBeNull()
    await collectBtn().click()
    await tick()
    expect(await calls()).toEqual(['a1', 'a1'])
    await reject(0)
    await tick()
    expect(await collectBtn().getAttribute('aria-busy')).toBe('true')
    await settle(1, { ok: false, error: '지금 계정의 결과' })
    await tick()
    expect(await collectBtn().getAttribute('aria-busy')).toBeNull()
    expect(await text()).toContain('지금 계정의 결과')
  })
})

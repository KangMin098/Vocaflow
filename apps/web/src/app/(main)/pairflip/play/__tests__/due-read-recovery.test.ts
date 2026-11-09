// apps/web/src/app/(main)/pairflip/play/__tests__/due-read-recovery.test.ts
//
// PAIRFLIP-DUE-READ-RECOVERY (T-0391) — 실제 /pairflip/play 페이지를 브라우저(chromium)에 마운트해
//   일반 복습 큐 읽기 실패가 「계정 바뀜 · mock 판」이 아니라 읽기 오류 + 같은 설정 수동 재시도가 되는지 본다.
// 이중(double)은 명시적이다: next/navigation 라우터 · supabase 브라우저 클라이언트(getUser) · fetchDuePairs · fetchScopedPairs ·
//   PairFlipGameScreen(받은 props 만 표시 — 게임 · 점수 · Auth 가드는 이 시험 범위 밖, 바꾸지 않는다). 실제 Auth · DB 요청 0.
// PAGE_SRC 로 기준 커밋 원본을 넣으면 같은 시나리오로 기준선을 잰다. PAGE_CSS · PAGE_SHOTS 를 주면 PC 1280 · 1440 화면을 찍는다.
import { createRequire } from 'node:module'
import fs from 'node:fs'
import http from 'node:http'
import { resolve } from 'node:path'
import type { AddressInfo } from 'node:net'
import { chromium, type Browser, type Page } from '@playwright/test'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'

const WEB = resolve(__dirname, '../../../../../..')
const SRC = process.env.PAGE_SRC ? resolve(process.env.PAGE_SRC) : resolve(WEB, 'src/app/(main)/pairflip/play/page.tsx')
const CSS = process.env.PAGE_CSS ? fs.readFileSync(resolve(process.env.PAGE_CSS), 'utf8') : ''
const SHOTS = process.env.PAGE_SHOTS ? resolve(process.env.PAGE_SHOTS) : null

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
  'next/navigation': `export function useRouter() { return window.__router }`,
  'next/link': `import { createElement, forwardRef } from 'react'
export default forwardRef(function Link({ href, prefetch, ...rest }, ref) { return createElement('a', { ...rest, href, ref, onClick: (e) => e.preventDefault() }) })`,
  '@/lib/supabase/client': `export function createClient() { window.__log.push('createClient'); return { auth: { getUser: () => window.__defer('getUser') } } }`,
  '@/lib/pairflip/due-pairs': `export const PAIRFLIP_MAX_PAIRS = 10
export function fetchDuePairs(client, userId, limit) { return window.__defer('fetchDue:' + userId + ':' + limit) }`,
  '@/lib/pairflip/scoped-pairs': `export function fetchScopedPairs(client, o) { return window.__defer('fetchScoped:' + (o.set || '') + ':' + (o.userId || '')) }`,
  '@/components/pairflip/PairFlipGameScreen': `import { createElement } from 'react'
export function PairFlipGameScreen(p) {
  window.__mounts.push({ config: p.config, pairs: p.pairs, viewerId: p.viewerId })
  return createElement('div', { 'data-testid': 'game', 'data-props': JSON.stringify({ config: p.config, pairs: p.pairs, viewerId: p.viewerId }) }, 'GAME')
}`,
}

const ENTRY = `import { createElement, StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { flushSync } from 'react-dom'
import Page from '__page__'
window.__log = []; window.__mounts = []; window.__pending = []; window.__replaced = []
window.__router = { push() {}, replace: (u) => window.__replaced.push(u), refresh() {}, prefetch() {}, back() {} }
window.__defer = (name) => new Promise((resolve, reject) => { window.__log.push(name); window.__pending.push({ name, resolve, reject }) })
let root = null
window.__mount = (strict) => { root = createRoot(document.getElementById('root')); flushSync(() => root.render(strict ? createElement(StrictMode, null, createElement(Page)) : createElement(Page))) }
window.__unmount = () => { flushSync(() => root.unmount()); root = null }
window.__ready = true`

async function buildHarness(): Promise<string> {
  const out = await esbuild.build({
    stdin: { contents: ENTRY, resolveDir: WEB, loader: 'jsx' },
    bundle: true,
    write: false,
    format: 'iife',
    jsx: 'automatic',
    define: { 'process.env.NODE_ENV': '"development"' },
    nodePaths: [resolve(WEB, 'node_modules')],
    loader: { '.tsx': 'tsx', '.ts': 'ts' },
    plugins: [{
      name: 'doubles',
      setup(b) {
        b.onResolve({ filter: /^__page__$/ }, () => ({ path: SRC }))
        b.onResolve({ filter: /^(next\/navigation|next\/link|@\/lib\/supabase\/client|@\/lib\/pairflip\/due-pairs|@\/lib\/pairflip\/scoped-pairs|@\/components\/pairflip\/PairFlipGameScreen)$/ }, (a) => ({ path: a.path, namespace: 'double' }))
        b.onLoad({ filter: /.*/, namespace: 'double' }, (a) => ({ contents: DOUBLES[a.path], loader: 'jsx', resolveDir: WEB }))
        b.onResolve({ filter: /^@\// }, async (a) => b.resolve('./src/' + a.path.slice(2), { resolveDir: WEB, kind: a.kind }))
      },
    }],
  })
  const js = out.outputFiles[0].text
  return `<!DOCTYPE html><html lang="ko"><head><meta charset="utf-8"><style>${CSS}</style></head><body><div id="root"></div><script>${js.replace(/<\/script/g, '<\\/script')}</script></body></html>`
}

let server: http.Server
let browser: Browser
let page: Page
let origin = ''
let external = 0

beforeAll(async () => {
  const html = await buildHarness()
  server = http.createServer((_q, s) => { s.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); s.end(html) })
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', () => r()))
  origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
  browser = await chromium.launch()
  page = await browser.newPage({ viewport: { width: 1280, height: 900 } })
  await page.route('**/*', (r) => (r.request().url().startsWith(origin) ? r.continue() : (external++, r.abort())))
}, 120_000)

afterAll(async () => {
  await browser?.close()
  server?.close()
  expect(external).toBe(0)
})

const A = 'aaaaaaaa-0000-4000-8000-00000000000a'
const B = 'bbbbbbbb-0000-4000-8000-00000000000b'
const CONFIG = { level: 'hard', mode: 'word_meaning' }
const PAIRS_A = [{ pairId: 'pa', word: 'alpha', meaning: '알파' }]
const PAIRS_B = [{ pairId: 'pb', word: 'beta', meaning: '베타' }]

type W = Window & {
  __ready?: boolean
  __log: string[]
  __mounts: Array<{ config: unknown; pairs: unknown; viewerId: unknown }>
  __pending: Array<{ name: string; resolve: (v: unknown) => void; reject: (e: unknown) => void }>
  __replaced: string[]
  __mount: (strict?: boolean) => void
  __unmount: () => void
}
const log = () => page.evaluate(() => [...(window as unknown as W).__log])
const mounts = () => page.evaluate(() => (window as unknown as W).__mounts.map((m) => JSON.parse(JSON.stringify(m))))
const tick = () => page.evaluate(() => new Promise((r) => setTimeout(r, 30)))
/** 이름으로 대기 중인 n 번째 호출을 끝낸다 */
async function settle(name: string, how: { value?: unknown; reject?: string }, nth = 0) {
  await page.evaluate(([n, h, k]) => {
    const all = (window as unknown as W).__pending.filter((p) => p.name === n)
    const p = all[k as number]
    if (!p) throw new Error('no pending ' + n + ' #' + k)
    if ((h as { reject?: string }).reject) p.reject(new Error((h as { reject: string }).reject))
    else p.resolve((h as { value: unknown }).value)
  }, [name, how, nth] as const)
  await tick()
}
const userOk = (id: string) => ({ value: { data: { user: { id } }, error: null } })
const sessionMissing = { value: { data: { user: null }, error: { name: 'AuthSessionMissingError', message: 'Auth session missing!', status: 400 } } }
const authOutage = { value: { data: { user: null }, error: { name: 'AuthRetryableFetchError', message: 'Failed to fetch', status: 0 } } }
const retryBtn = () => page.getByRole('button', { name: '다시 불러오기' })
const alertText = () => page.getByRole('alert').innerText()

async function open(search = '', config: unknown = CONFIG, strict = false) {
  await page.goto(`${origin}/pairflip/play${search}`)
  await page.waitForFunction(() => (window as unknown as W).__ready)
  await page.evaluate((c) => { sessionStorage.clear(); if (c) sessionStorage.setItem('pairflip-config', JSON.stringify(c)) }, config)
  await page.evaluate((s) => (window as unknown as W).__mount(s), strict)
  await tick()
}

beforeEach(async () => {
  await page.setViewportSize({ width: 1280, height: 900 })
})

describe('일반 복습 큐 읽기 실패 → 읽기 오류(계정 바뀜 · mock 아님)', () => {
  it('복습 단어 읽기 거부 → 경고 + 재시도, 게임(=mock 판) 마운트 0', async () => {
    await open()
    await settle('getUser', userOk(A))
    await settle(`fetchDue:${A}:10`, { reject: 'PGRST network' })
    expect(await mounts()).toEqual([])
    expect(await alertText()).toContain('복습 단어를 불러오지 못했어요')
    expect(await alertText()).not.toMatch(/PGRST|network/)
    expect(await retryBtn().isVisible()).toBe(true)
  })

  it('getUser 가 세션 없음이 아닌 오류를 돌려주면 읽기 오류(로그인 안 됨으로 확정하지 않는다)', async () => {
    await open()
    await settle('getUser', authOutage)
    expect(await mounts()).toEqual([])
    expect(await retryBtn().isVisible()).toBe(true)
    expect(await log()).not.toContain(`fetchDue:${A}:10`)
  })

  it('getUser 자체가 거부돼도 읽기 오류', async () => {
    await open()
    await settle('getUser', { reject: 'boom' })
    expect(await mounts()).toEqual([])
    expect(await retryBtn().isVisible()).toBe(true)
  })

  it('수동 재시도: 새 클라이언트로 현재 사용자 → 같은 읽기 한 번 → 같은 레벨 · 모드로 게임', async () => {
    await open()
    await settle('getUser', userOk(A))
    await settle(`fetchDue:${A}:10`, { reject: 'x' })
    const before = (await log()).length
    await retryBtn().focus()
    await page.keyboard.press('Enter')
    await tick()
    await settle('getUser', userOk(A), 1)
    await settle(`fetchDue:${A}:10`, { value: PAIRS_A }, 1)
    expect((await log()).slice(before)).toEqual(['createClient', 'getUser', `fetchDue:${A}:10`])
    expect(await mounts()).toEqual([{ config: CONFIG, pairs: PAIRS_A, viewerId: A }])
  })

  it('재시도 → 진짜 빈 결과는 기존 정책 그대로(그 사용자 · 빈 배열로 게임)', async () => {
    await open()
    await settle('getUser', userOk(A))
    await settle(`fetchDue:${A}:10`, { reject: 'x' })
    await retryBtn().click()
    await settle('getUser', userOk(A), 1)
    await settle(`fetchDue:${A}:10`, { value: [] }, 1)
    expect(await mounts()).toEqual([{ config: CONFIG, pairs: [], viewerId: A }])
  })

  it('재시도가 또 실패하면 다시 읽기 오류 · 자동 재시도 0 · 재시도 버튼 유지', async () => {
    await open()
    await settle('getUser', userOk(A))
    await settle(`fetchDue:${A}:10`, { reject: 'x' })
    await retryBtn().click()
    await settle('getUser', userOk(A), 1)
    await settle(`fetchDue:${A}:10`, { reject: 'y' }, 1)
    await page.waitForTimeout(150)
    expect((await log()).filter((x) => x === 'getUser')).toHaveLength(2)
    expect(await mounts()).toEqual([])
    expect(await retryBtn().isVisible()).toBe(true)
  })

  it('재시도 때 사용자가 B 로 바뀌었으면 B 로 읽는다(A 의 판을 다시 쓰지 않는다)', async () => {
    await open()
    await settle('getUser', userOk(A))
    await settle(`fetchDue:${A}:10`, { reject: 'x' })
    await retryBtn().click()
    await settle('getUser', userOk(B), 1)
    await settle(`fetchDue:${B}:10`, { value: PAIRS_B })
    expect(await mounts()).toEqual([{ config: CONFIG, pairs: PAIRS_B, viewerId: B }])
  })

  it('대기 중 재시도 버튼 연타 · Enter 반복 → 읽기 한 번', async () => {
    await open()
    await settle('getUser', userOk(A))
    await settle(`fetchDue:${A}:10`, { reject: 'x' })
    await page.evaluate(() => {
      const b = [...document.querySelectorAll('button')].find((x) => x.textContent?.includes('다시 불러오기'))!
      b.click(); b.click(); b.click()
    })
    await page.keyboard.press('Enter')
    await tick()
    expect((await log()).filter((x) => x === 'getUser')).toHaveLength(2)
  })

  it('늦은 옛 응답(StrictMode 이중 effect): 옛 세대 A 응답이 뒤늦게 와도 현재 세대 B 의 판을 덮지 않는다', async () => {
    await open('', CONFIG, true)
    const gets = (await log()).filter((x) => x === 'getUser').length
    expect(gets).toBe(2)
    await settle('getUser', userOk(B), 1)
    await settle(`fetchDue:${B}:10`, { value: PAIRS_B })
    await settle('getUser', userOk(A), 0)
    await tick()
    // 옛 세대는 getUser 뒤 멈추거나 읽어도 버려진다
    const pendingA = (await log()).includes(`fetchDue:${A}:10`)
    if (pendingA) await settle(`fetchDue:${A}:10`, { value: PAIRS_A })
    const ms = await mounts()
    expect(ms.at(-1)).toEqual({ config: CONFIG, pairs: PAIRS_B, viewerId: B })
    expect(ms.some((m) => m.viewerId === A)).toBe(false)
  })

  it('언마운트 뒤 응답 · 거부는 아무것도 마운트하지 않는다', async () => {
    await open()
    await page.evaluate(() => (window as unknown as W).__unmount())
    await settle('getUser', userOk(A))
    expect(await mounts()).toEqual([])
  })
})

describe('계획 launch(?set=) 자료 읽기 실패 → 읽기 오류(계정 바뀜 · mock 아님)', () => {
  const SCOPED = { level: 'normal', mode: 'word_meaning' }

  it('로그인한 사용자의 자료 읽기 거부 → 게임(= null 주인 mock 판) 마운트 0 · 경고 · 재시도', async () => {
    await open('?set=s2')
    await settle('getUser', userOk(A))
    await settle(`fetchScoped:s2:${A}`, { reject: 'x' })
    expect(await mounts()).toEqual([])
    expect(await alertText()).toContain('이 자료의 단어를 불러오지 못했어요')
    expect(await retryBtn().isVisible()).toBe(true)
  })

  it('getUser 장애(세션 없음 아님) → 읽기 오류 · 자료 읽기 0', async () => {
    await open('?set=s2')
    await settle('getUser', authOutage)
    expect(await mounts()).toEqual([])
    expect(await retryBtn().isVisible()).toBe(true)
    expect((await log()).some((x) => x.startsWith('fetchScoped:'))).toBe(false)
  })

  it('수동 재시도: 새 클라이언트 → 현재 사용자 → 같은 자료 읽기 한 번 → 그 사용자의 판', async () => {
    await open('?set=s2')
    await settle('getUser', userOk(A))
    await settle(`fetchScoped:s2:${A}`, { reject: 'x' })
    const before = (await log()).length
    await retryBtn().focus()
    await page.keyboard.press('Enter')
    await tick()
    await settle('getUser', userOk(A), 1)
    await settle(`fetchScoped:s2:${A}`, { value: PAIRS_A }, 1)
    expect((await log()).slice(before)).toEqual(['createClient', 'getUser', `fetchScoped:s2:${A}`])
    expect(await mounts()).toEqual([{ config: SCOPED, pairs: PAIRS_A, viewerId: A }])
  })

  it('늦은 옛 응답(StrictMode 이중 effect) 은 현재 세대의 판을 덮지 않는다', async () => {
    await open('?set=s2', CONFIG, true)
    expect((await log()).filter((x) => x === 'getUser')).toHaveLength(2)
    await settle('getUser', userOk(B), 1)
    await settle(`fetchScoped:s2:${B}`, { value: PAIRS_B })
    await settle('getUser', userOk(A), 0)
    await tick()
    if ((await log()).includes(`fetchScoped:s2:${A}`)) await settle(`fetchScoped:s2:${A}`, { value: PAIRS_A })
    const ms = await mounts()
    expect(ms.at(-1)).toEqual({ config: SCOPED, pairs: PAIRS_B, viewerId: B })
    expect(ms.some((m) => m.viewerId === A)).toBe(false)
  })
})

describe('그대로 지키는 것', () => {
  it('세션 없음으로 확정된 로그아웃 → 기존 정책(viewerId null · 빈 배열로 게임)', async () => {
    await open()
    await settle('getUser', sessionMissing)
    expect(await mounts()).toEqual([{ config: CONFIG, pairs: [], viewerId: null }])
  })

  it('config 없으면 /pairflip 로', async () => {
    await open('', null)
    expect(await page.evaluate(() => (window as unknown as W).__replaced)).toEqual(['/pairflip'])
  })

  it('계획 launch(?set=) 성공은 기존 그대로 — 그 사용자 · 그 자료 단어 · default config', async () => {
    await open('?set=s1')
    await settle('getUser', userOk(A))
    await settle(`fetchScoped:s1:${A}`, { value: PAIRS_A })
    expect(await mounts()).toEqual([{ config: { level: 'normal', mode: 'word_meaning' }, pairs: PAIRS_A, viewerId: A }])
  })

  it('계획 launch 로그아웃(세션 없음 확정) → 기존 그대로 로그인 없이 그 자료로(viewerId null)', async () => {
    await open('?set=s1')
    await settle('getUser', sessionMissing)
    await settle('fetchScoped:s1:', { value: PAIRS_A })
    expect(await mounts()).toEqual([{ config: { level: 'normal', mode: 'word_meaning' }, pairs: PAIRS_A, viewerId: null }])
  })

  it('재시도 버튼은 44px 이상 · 초점 링 · 가로 넘침 0', async () => {
    await open()
    await settle('getUser', userOk(A))
    await settle(`fetchDue:${A}:10`, { reject: 'x' })
    const cls = await retryBtn().getAttribute('class')
    expect(cls).toContain('focus-visible:ring-2')
    if (CSS) expect((await retryBtn().boundingBox())!.height).toBeGreaterThanOrEqual(44)
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true)
  })

  it.skipIf(!SHOTS)('PC 1280 · 1440 읽기 오류 → 키보드 재시도', async () => {
    fs.mkdirSync(SHOTS!, { recursive: true })
    for (const width of [1280, 1440]) {
      await page.setViewportSize({ width, height: 900 })
      await open()
      await settle('getUser', userOk(A))
      await settle(`fetchDue:${A}:10`, { reject: 'x' })
      await page.keyboard.press('Tab')
      expect(await page.evaluate(() => document.activeElement?.textContent ?? '')).toContain('다시 불러오기')
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true)
      await page.screenshot({ path: resolve(SHOTS!, `pc${width}-read-error-focus.png`) })
      await page.keyboard.press('Enter')
      await tick()
      await page.screenshot({ path: resolve(SHOTS!, `pc${width}-retry-pending.png`) })
      await settle('getUser', userOk(A), 1)
      await settle(`fetchDue:${A}:10`, { value: PAIRS_A }, 1)
      expect(await mounts()).toEqual([{ config: CONFIG, pairs: PAIRS_A, viewerId: A }])
    }
  })
})

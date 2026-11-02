// apps/web/src/components/library/browse/__tests__/SavedReadingGoals.test.tsx
// T-0379 — 실제 SavedReadingGoals + 실제 ReadingGoalController + 실제 useStoryAuthGuard 를 chromium 에 마운트한다.
// 선언한 대역: ReadingGoalPort(load · append · statusByRequestKey — 결정적 지연 Promise, 호출 기록) · 요청 키 생성기(순번 uuid) ·
//   인증 원천(동기 신원 주입) · @/lib/supabase/client(불리면 던짐). 실제 Auth · RLS · DB · Next 0, 외부 요청 0.
import { createRequire } from 'node:module'
import http from 'node:http'
import { resolve } from 'node:path'
import type { AddressInfo } from 'node:net'
import { chromium, type Browser, type Page } from '@playwright/test'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'

const WEB = resolve(__dirname, '../../../../..')
const SRC = resolve(WEB, 'src/components/library/browse/SavedReadingGoals.tsx')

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
  '@/lib/supabase/client': `export function createClient() { window.__supabase = (window.__supabase || 0) + 1; throw new Error('no supabase in harness') }`,
}

export const ENTRY = `import { createElement, useLayoutEffect } from 'react'
import { createRoot } from 'react-dom/client'
import { flushSync } from 'react-dom'
import { SavedReadingGoals } from '__src__'
window.__calls = []; window.__keyN = 0
const rec = (kind, arg, owner) => new Promise((resolve, reject) => { window.__calls.push({ kind, owner, arg: arg === undefined ? null : JSON.parse(JSON.stringify(arg)), resolve, reject }) })
// 포트 대역은 주인마다 하나(같은 객체 유지) — 주인 교체는 viewerId 로
const ports = {}
window.__port = (name) => (ports[name] ||= { load: (o) => rec('load:' + name, undefined, o), append: (o, r) => rec('append:' + name, r, o), statusByRequestKey: (o, k) => rec('status:' + name, k, o) })
// 붙잡아 둔 핸들러 — 지금 그 버튼의 React props.onClick 을 보관했다가 화면 · 인증이 바뀐 뒤 직접 부른다
window.__keep = (label) => { const el = [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === label); const k = Object.keys(el).find((x) => x.startsWith('__reactProps$')); window.__kept = el[k].onClick }
window.__callKept = () => window.__kept({ preventDefault() {} })
const newRequestKey = () => { window.__keyN++; return '00000000-0000-4000-8000-' + String(window.__keyN).padStart(12, '0') }
window.__uid = null
const listeners = new Set()
const authSource = { subscribe(l) { listeners.add(l); return () => listeners.delete(l) }, currentUserId: () => new Promise(() => {}), testOnlyKnownUserId: () => window.__uid }
window.__auth = (uid) => { window.__uid = uid; for (const l of [...listeners]) l({ event: uid ? 'SIGNED_IN' : 'SIGNED_OUT', userId: uid }) }
// 부모 layout effect — 자식 커밋 직후 · 자식 passive effect(dispose) 전에 한 번 __onLayout 을 부른다
function Parent({ children }) { useLayoutEffect(() => { const f = window.__onLayout; window.__onLayout = null; if (f) f() }); return children }
let root = null
window.__mount = ({ viewerId, port, browserUid }) => {
  if (browserUid !== undefined) window.__uid = browserUid
  if (!root) root = createRoot(document.getElementById('root'))
  flushSync(() => root.render(createElement(Parent, null, createElement('div', { style: { maxWidth: '720px', margin: '0 auto', padding: '24px' } }, createElement(SavedReadingGoals, { viewerId, port: window.__port(port), newRequestKey, authSource })))))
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
        b.onResolve({ filter: /^@\/lib\/supabase\/client$/ }, (a) => ({ path: a.path, namespace: 'double' }))
        b.onLoad({ filter: /.*/, namespace: 'double' }, (a) => ({ contents: DOUBLES[a.path], loader: 'jsx', resolveDir: WEB }))
        b.onResolve({ filter: /^@\// }, async (a) => b.resolve('./src/' + a.path.slice(2), { resolveDir: WEB, kind: a.kind }))
      },
    }],
  })
  return `<!DOCTYPE html><html lang="ko"><head><meta charset="utf-8"><style>${css}</style></head><body><div id="top" tabindex="-1"></div><div id="root"></div><script>${out.outputFiles[0].text.replace(/<\/script/g, '<\\/script')}</script></body></html>`
}

// ── 합성 고정값 ──
export const A = 'aaaaaaaa-0000-4000-8000-00000000000a'
export const B = 'bbbbbbbb-0000-4000-8000-00000000000b'
export const G = '99999999-0000-4000-8000-000000000001'
export const key = (n: number) => '00000000-0000-4000-8000-' + String(n).padStart(12, '0')
export const rev = (revision: number, action: 'create' | 'pause' | 'resume', requestKey: string, at: string, goalId = G) => ({
  goalId, revision, previousRevision: revision === 1 ? null : revision - 1, templateId: 'C-RD1', templateVersion: 1, action,
  lifecycle: action === 'pause' ? 'paused' : 'active', recordedAt: at, requestKey,
})
export const R1 = rev(1, 'create', key(901), '2026-11-01T01:00:00.000Z')
export const R2 = rev(2, 'pause', key(902), '2026-11-01T02:00:00.000Z')
export const own = (ownerId: string, goals: unknown[], history: unknown[]) => ({ state: 'own', ownerId, goals, history })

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

interface Call { kind: string; arg: unknown; resolve: (v: unknown) => void; reject: (e: unknown) => void }
type W = Window & { __calls: Call[]; __mount: (p: object) => void; __unmount: () => void; __auth: (u: string | null) => void; __supabase?: number }
const calls = () => page.evaluate(() => (window as unknown as W).__calls.map(({ kind, arg }) => ({ kind, arg })))
const kinds = async () => (await calls()).map((c) => c.kind)
const mount = (viewerId: string | null, port = 'a', browserUid: string | null | undefined = viewerId) => page.evaluate((x) => (window as unknown as W).__mount(x), { viewerId, port, browserUid })
const settle = (i: number, v: unknown) => page.evaluate(([n, x]) => (window as unknown as W).__calls[n as number].resolve(x), [i, v] as const)
const fail = (i: number) => page.evaluate((n) => (window as unknown as W).__calls[n].reject(new Error('net')), i)
const tick = () => page.evaluate(() => new Promise((r) => setTimeout(r, 30)))
const text = () => page.locator('#root').innerText()
const btn = (name: string | RegExp) => page.getByRole('button', { name })
const lastIndex = async () => (await calls()).length - 1

async function loaded(load: unknown, viewer = A, port = 'a') {
  await mount(viewer, port)
  await tick()
  await settle(await lastIndex(), load)
  await tick()
}

describe('읽기 — own · signed_out · unavailable 구분', () => {
  it('own 빈 목록 → 목표 고르기 · 의미 표지(수준 측정 안 함)', async () => {
    await loaded(own(A, [], []))
    const t = await text()
    expect(t).toContain('학습자가 고른 목표 · 수준은 측정하지 않았어요')
    expect(t).toContain('짧은 영어 글의 요지를 이해하고')
    expect(await btn('이 목표 저장하기').count()).toBe(1)
    expect(t).not.toMatch(/점수|실력|능력|레벨/)
  })

  it('unavailable · 던짐 · 모양 불일치는 「불러오지 못했어요」(빈 목록 아님) → 다시 불러오기', async () => {
    for (const how of ['unavailable', 'throw', 'bad'] as const) {
      await page.goto(url)
      await mount(A)
      await tick()
      if (how === 'throw') await fail(0)
      else await settle(0, how === 'unavailable' ? { state: 'unavailable' } : { state: 'own', ownerId: A, goals: 'x', history: [] })
      await tick()
      const t = await text()
      expect(t).toContain('목표를 불러오지 못했어요')
      expect(t).toContain('없다는 뜻은 아니에요')
      expect(await btn('이 목표 저장하기').count()).toBe(0)
    }
    await btn('다시 불러오기').click()
    await tick()
    await settle(1, own(A, [R1], [R1]))
    await tick()
    expect(await text()).toContain('진행 중 · 개정 1')
  })

  it('signed_out · 로그인 전(viewerId null) → 안내만, 포트 호출은 signed_out load 1회 · 0회', async () => {
    await loaded({ state: 'signed_out' })
    expect(await text()).toContain('로그인하면 읽기 목표를 저장해 두고')
    await page.goto(url)
    await mount(null)
    await tick()
    expect(await calls()).toEqual([])
  })
})

describe('만들기 · 멈춤 · 다시 시작 · 기록', () => {
  it('만들기: 확인 → 저장(같은 키) → 서버 개정 그대로, 기록에 원래 문구 · 행위 · 시각', async () => {
    await loaded(own(A, [], []))
    await btn('이 목표 저장하기').click()
    await btn('저장').click()
    await tick()
    const c = (await calls())[1]
    expect(c).toEqual({ kind: 'append:a', arg: { requestKey: key(1), action: 'create', goalId: null, expectedPreviousRevision: null, templateId: 'C-RD1', templateVersion: 1 } })
    expect(await text()).toContain('저장 요청을 보내는 중')
    await settle(1, { status: 'appended', ownerId: A, revision: rev(1, 'create', key(1), '2026-11-02T00:00:00.000Z') })
    await tick()
    const t = await text()
    expect(t).toContain('진행 중 · 개정 1 · 2026. 11. 02. 09:00')
    expect(t).toContain('바뀐 기록')
    expect(t).toMatch(/2026\. 11\. 02\. 09:00 · 저장 · 개정 1 · 짧은 영어 글의 요지/)
  })

  it('멈춤 → 다시 시작: expectedPreviousRevision 은 보이는 개정, 결과는 서버 개정 · 기록 3줄', async () => {
    await loaded(own(A, [R1], [R1]))
    await btn('잠시 멈추기').click()
    await tick()
    expect((await calls())[1].arg).toMatchObject({ action: 'pause', goalId: G, expectedPreviousRevision: 1, requestKey: key(1) })
    await settle(1, { status: 'appended', ownerId: A, revision: rev(2, 'pause', key(1), '2026-11-02T01:00:00.000Z') })
    await tick()
    expect(await text()).toContain('멈춤 · 개정 2')
    await btn('다시 시작하기').click()
    await tick()
    expect((await calls())[2].arg).toMatchObject({ action: 'resume', expectedPreviousRevision: 2, requestKey: key(2) })
    await settle(2, { status: 'appended', ownerId: A, revision: rev(3, 'resume', key(2), '2026-11-02T02:00:00.000Z') })
    await tick()
    const t = await text()
    expect(t).toContain('진행 중 · 개정 3')
    expect((await page.locator('ol li').allInnerTexts()).map((x) => x.split(' · ')[1])).toEqual(['저장', '멈춤', '다시 시작'])
  })

  it('기록은 옛 판본 문구를 그대로 · 모르는 판본은 지어내지 않는다', async () => {
    const odd = { ...R1, goalId: '88888888-0000-4000-8000-000000000001', templateVersion: 7, requestKey: key(950) }
    await loaded(own(A, [R1, odd], [R1, odd]))
    expect(await text()).toContain('알 수 없는 목표 판본(C-RD1 v7)')
  })

  it('replayed(같은 키 · 같은 본문) → 같은 개정으로 확인', async () => {
    await loaded(own(A, [], []))
    await btn('이 목표 저장하기').click()
    await btn('저장').click()
    await tick()
    await settle(1, { status: 'replayed', ownerId: A, revision: rev(1, 'create', key(1), '2026-11-02T00:00:00.000Z') })
    await tick()
    expect(await text()).toContain('진행 중 · 개정 1')
  })

  it('다른 요청의 개정이 돌아오면 저장으로 보지 않고 확인 안 됨', async () => {
    await loaded(own(A, [R1], [R1]))
    await btn('잠시 멈추기').click()
    await tick()
    await settle(1, { status: 'appended', ownerId: A, revision: rev(2, 'pause', key(77), '2026-11-02T01:00:00.000Z') })
    await tick()
    expect(await text()).toContain('저장됐는지 확인하지 못했어요')
    expect(await text()).toContain('진행 중 · 개정 1')
  })
})

describe('충돌 · 취소', () => {
  it('pause 충돌(더 새 개정) → 덮어쓰지 않고 새 개정 표시 · 의도 유지 → 새 개정에 적용(새 키 · 새 기준)', async () => {
    await loaded(own(A, [R1], [R1]))
    await btn('잠시 멈추기').click()
    await tick()
    const newer = rev(2, 'resume', key(903), '2026-11-02T01:30:00.000Z')
    // resume 은 create 다음에 올 수 없지만 충돌 표시는 서버 개정 그대로 — 여기서는 생애 active 인 개정 2
    await settle(1, { status: 'conflict', ownerId: A, current: { ...newer, action: 'resume' } })
    await tick()
    const t = await text()
    expect(t).toContain('다른 곳에서 먼저 바뀌었어요(개정 2')
    expect(t).toContain('덮어쓰지 않았어요')
    await btn('새 개정에 멈춤 적용').click()
    await tick()
    expect((await calls())[2].arg).toMatchObject({ action: 'pause', expectedPreviousRevision: 2, requestKey: key(2) })
  })

  it('changed-body 충돌(같은 키에 다른 본문)도 같은 처리 · 그대로 두기는 확인된 상태를 바꾸지 않는다', async () => {
    await loaded(own(A, [R1], [R1]))
    await btn('잠시 멈추기').click()
    await tick()
    await settle(1, { status: 'conflict', ownerId: A, current: R2 })
    await tick()
    expect(await text()).toContain('이미 원하던 상태예요')
    expect(await btn(/새 개정에/).count()).toBe(0)
    await btn('그대로 두기').click()
    await tick()
    expect(await text()).toContain('멈춤 · 개정 2')
    expect(await kinds()).toEqual(['load:a', 'append:a'])
  })

  it('만들기 취소 → 포트 호출 0, 다시 열면 같은 흐름', async () => {
    await loaded(own(A, [], []))
    await btn('이 목표 저장하기').click()
    await btn('취소').click()
    await tick()
    expect(await kinds()).toEqual(['load:a'])
    expect(await btn('이 목표 저장하기').count()).toBe(1)
  })
})

describe('응답 유실 → 같은 키 상태 읽기 먼저', () => {
  it('던짐 → 상태 확인(같은 키) → found → 저장으로 확인, 새 append 0', async () => {
    await loaded(own(A, [], []))
    await btn('이 목표 저장하기').click()
    await btn('저장').click()
    await tick()
    await fail(1)
    await tick()
    expect(await text()).toContain('같은 요청의 상태를 먼저 확인해 주세요')
    expect(await btn(/다시 보내기/).count()).toBe(0)
    await btn('같은 요청 상태 확인').click()
    await tick()
    expect((await calls())[2]).toEqual({ kind: 'status:a', arg: key(1) })
    await settle(2, { status: 'found', ownerId: A, revision: rev(1, 'create', key(1), '2026-11-02T00:00:00.000Z') })
    await tick()
    expect(await text()).toContain('진행 중 · 개정 1')
    expect(await kinds()).toEqual(['load:a', 'append:a', 'status:a'])
  })

  it('상태 읽기 실패 → 「아직 확인하지 못했어요」(성공 · 실패로 단정 안 함) → absent → 같은 키로 명시적 다시 보내기', async () => {
    await loaded(own(A, [], []))
    await btn('이 목표 저장하기').click()
    await btn('저장').click()
    await tick()
    await settle(1, { status: 'unconfirmed' })
    await tick()
    await btn('같은 요청 상태 확인').click()
    await tick()
    await settle(2, { status: 'unavailable' })
    await tick()
    expect(await text()).toContain('아직 확인하지 못했어요')
    await btn('같은 요청 상태 확인').click()
    await tick()
    await settle(3, { status: 'absent', ownerId: A })
    await tick()
    expect(await text()).toContain('저장되지 않았어요')
    await btn('같은 요청 다시 보내기').click()
    await tick()
    const cs = await calls()
    expect(cs[4]).toEqual({ kind: 'append:a', arg: cs[1].arg })
    expect(await page.evaluate(() => (window as unknown as { __keyN: number }).__keyN)).toBe(1)
  })
})

describe('같은 프레임 · 키보드 반복', () => {
  it('저장 버튼 같은 프레임 두 번 · Enter · Space 반복 → append 1회', async () => {
    await loaded(own(A, [], []))
    await btn('이 목표 저장하기').click()
    await btn('저장').evaluate((b) => { (b as HTMLButtonElement).click(); (b as HTMLButtonElement).click() })
    await tick()
    expect((await kinds()).filter((k) => k.startsWith('append'))).toEqual(['append:a'])
  })

  it('멈추기 Enter 3번 → append 1회', async () => {
    await loaded(own(A, [R1], [R1]))
    await btn('잠시 멈추기').focus()
    await page.keyboard.press('Enter')
    await page.keyboard.press('Enter')
    await page.keyboard.press('Space')
    await tick()
    expect((await kinds()).filter((k) => k.startsWith('append'))).toEqual(['append:a'])
  })

  it('상태 확인 같은 프레임 두 번 → status 1회', async () => {
    await loaded(own(A, [], []))
    await btn('이 목표 저장하기').click()
    await btn('저장').click()
    await tick()
    await settle(1, { status: 'unconfirmed' })
    await tick()
    await btn('같은 요청 상태 확인').evaluate((b) => { (b as HTMLButtonElement).click(); (b as HTMLButtonElement).click() })
    await tick()
    expect((await kinds()).filter((k) => k.startsWith('status'))).toEqual(['status:a'])
  })
})

describe('계정 경계 · 늦은 응답', () => {
  it('A 표시 중 viewer B 로 바뀌면 첫 렌더부터 A 숨김', async () => {
    await loaded(own(A, [R1], [R1]))
    expect(await text()).toContain('개정 1')
    await mount(B, 'b')
    expect(await text()).not.toContain('짧은 영어 글의 요지')
    expect(await text()).not.toContain('개정 1')
  })

  it('브라우저 인증이 B 로 바뀌면 A 숨김', async () => {
    await loaded(own(A, [R1], [R1]))
    await page.evaluate((b) => (window as unknown as W).__auth(b), B)
    expect(await text()).toContain('로그인 상태가 바뀌어 목표를 숨겼어요')
    expect(await text()).not.toContain('개정 1')
  })

  it('load 가 다른 주인을 돌려주면 그리지 않는다', async () => {
    await loaded(own(B, [R1], [R1]))
    expect(await text()).not.toContain('개정 1')
  })

  it('A→B→A: 옛 A 의 늦은 load · append 응답은 새 A 에 나타나지 않는다', async () => {
    await loaded(own(A, [R1], [R1]))
    await btn('잠시 멈추기').click()
    await tick()
    await mount(B, 'b')
    await tick()
    await mount(A, 'a')
    await tick()
    // 새 A 의 load 는 아직 대기 — 옛 A 의 append 를 늦게 성공시킨다
    const all = await kinds()
    const oldAppend = all.indexOf('append:a')
    const newLoad = all.lastIndexOf('load:a')
    await settle(oldAppend, { status: 'appended', ownerId: A, revision: rev(2, 'pause', key(1), '2026-11-02T01:00:00.000Z') })
    await tick()
    expect(await text()).toContain('목표를 불러오는 중')
    await settle(newLoad, own(A, [R1], [R1]))
    await tick()
    const t = await text()
    expect(t).toContain('진행 중 · 개정 1')
    expect(t).not.toContain('개정 2')
  })

  it('언마운트 뒤 늦은 응답 무시 · supabase 실제 클라이언트 생성 0', async () => {
    await loaded(own(A, [R1], [R1]))
    await btn('잠시 멈추기').click()
    await page.evaluate(() => (window as unknown as W).__unmount())
    await settle(1, { status: 'appended', ownerId: A, revision: rev(2, 'pause', key(1), '2026-11-02T01:00:00.000Z') })
    await tick()
    expect(await page.evaluate(() => (window as unknown as W).__supabase ?? 0)).toBe(0)
  })
})

describe('Root — 관문 · 주인 결속 반례', () => {
  const keep = (label: string) => page.evaluate((l) => (window as unknown as { __keep: (s: string) => void }).__keep(l), label)
  const callKept = () => page.evaluate(() => (window as unknown as { __callKept: () => void }).__callKept())
  const appends = async () => (await kinds()).filter((k) => k.startsWith('append'))
  const owners = () => page.evaluate(() => (window as unknown as { __calls: { owner: string }[] }).__calls.map((c) => c.owner))

  it('포트의 모든 호출은 expectedOwnerId(=viewer)를 별도 인자로 받는다', async () => {
    await loaded(own(A, [R1], [R1]))
    await btn('잠시 멈추기').click()
    await tick()
    await fail(1)
    await tick()
    await btn('같은 요청 상태 확인').click()
    await tick()
    expect(await kinds()).toEqual(['load:a', 'append:a', 'status:a'])
    expect(await owners()).toEqual([A, A, A])
    expect(JSON.stringify((await calls())[1].arg)).not.toContain(A)
  })

  it('stale viewer props 인 채 브라우저 인증이 B 로 바뀌면 붙잡힌 핸들러도 dispatch 0', async () => {
    await loaded(own(A, [R1], [R1]))
    await keep('잠시 멈추기')
    await page.evaluate((b) => (window as unknown as W).__auth(b), B)
    await callKept()
    await tick()
    expect(await appends()).toEqual([])
  })

  it('effect 뒤 붙잡은 A 핸들러 → viewer B 로 다시 그린 뒤 호출 → 포트 0', async () => {
    await loaded(own(A, [R1], [R1]))
    await keep('잠시 멈추기')
    await mount(B, 'b')
    await callKept()
    await tick()
    expect(await appends()).toEqual([])
  })

  it('A1 핸들러 → B → A2(새 세대): A1 핸들러는 A2 에서도 포트 0', async () => {
    await loaded(own(A, [R1], [R1]))
    await keep('잠시 멈추기')
    await mount(B, 'b')
    await tick()
    await mount(A, 'a')
    await tick()
    await settle((await kinds()).lastIndexOf('load:a'), own(A, [R1], [R1]))
    await tick()
    await callKept()
    await tick()
    expect(await appends()).toEqual([])
    await btn('잠시 멈추기').click()
    await tick()
    expect(await appends()).toEqual(['append:a'])
  })

  it('effect 전에 인증이 이미 B(첫 렌더 KNOWN B) → load 를 포함해 포트 0', async () => {
    await mount(A, 'a', B)
    await tick()
    expect(await calls()).toEqual([])
    expect(await text()).toContain('로그인 상태가 바뀌어 목표를 숨겼어요')
  })

  it('effect 전 · 인증 확인 중(checking) 컨트롤러 — 붙잡힌 다시 불러오기 핸들러는 인증이 B 로 정해진 뒤 포트 0', async () => {
    await loaded({ state: 'unavailable' })
    await keep('다시 불러오기')
    await page.evaluate((b) => (window as unknown as W).__auth(b), B)
    await callKept()
    await tick()
    expect(await kinds()).toEqual(['load:a'])
  })

  it('append 응답의 ownerId 가 다르면 표시 · 상태 갱신 없이 숨기고 이후 요청 0', async () => {
    await loaded(own(A, [R1], [R1]))
    await btn('잠시 멈추기').click()
    await tick()
    await settle(1, { status: 'appended', ownerId: B, revision: rev(2, 'pause', key(1), '2026-11-02T01:00:00.000Z') })
    await tick()
    const t = await text()
    expect(t).toContain('다른 계정의 응답이 와서 목표를 숨겼어요')
    expect(t).not.toMatch(/개정 [12]/)
    expect(await btn(/멈추기|다시 시작|상태 확인|다시 불러오기/).count()).toBe(0)
  })

  it('load 응답 ownerId 가 다르면 그리지 않는다 · status 응답 ownerId 누락도 거부', async () => {
    await loaded(own(A, [], []))
    await btn('이 목표 저장하기').click()
    await btn('저장').click()
    await tick()
    await fail(1)
    await tick()
    await btn('같은 요청 상태 확인').click()
    await tick()
    await settle(2, { status: 'found', revision: rev(1, 'create', key(1), '2026-11-02T00:00:00.000Z') })
    await tick()
    expect(await text()).toContain('다른 계정의 응답이 와서 목표를 숨겼어요')
    expect(await text()).not.toContain('개정 1')
  })
})

describe('SQL 동작(T-0380 ffe31169)', () => {
  it('남의 · 없는 goalId 로 pause → invalid: 바뀐 것 없음 · 존재를 추측하지 않음', async () => {
    await loaded(own(A, [R1], [R1]))
    await btn('잠시 멈추기').click()
    await tick()
    await settle(1, { status: 'invalid' })
    await tick()
    const t = await text()
    expect(t).toContain('요청을 받을 수 없었어요. 바뀐 것은 없어요')
    expect(t).toContain('진행 중 · 개정 1')
    await btn('닫기').click()
    expect(await btn('잠시 멈추기').count()).toBe(1)
  })

  it('두 번째 create(같은 템플릿 · 판본) → 기존 목표 최신 개정의 conflict: 그 목표를 보이고 새로 만들지 않음', async () => {
    await loaded(own(A, [], []))
    await btn('이 목표 저장하기').click()
    await btn('저장').click()
    await tick()
    await settle(1, { status: 'conflict', ownerId: A, current: R2 })
    await tick()
    const t = await text()
    expect(t).toContain('다른 곳에서 먼저 바뀌었어요(개정 2')
    expect(t).toContain('멈춤 · 개정 2')
    expect(await btn('이 목표 저장하기').count()).toBe(0)
    expect(await btn(/새 개정에/).count()).toBe(0)
    await btn('그대로 두기').click()
    expect((await kinds()).filter((k) => k.startsWith('append'))).toEqual(['append:a'])
  })
})

describe('Root F01 — 부모 layout effect(커밋 뒤 · passive dispose 전)', () => {
  it('B 가 커밋되고 A 의 passive dispose 전에 붙잡힌 A 멈추기 핸들러를 부르면 append 0', async () => {
    await loaded(own(A, [R1], [R1]))
    await page.evaluate(() => (window as unknown as { __keep: (s: string) => void }).__keep('잠시 멈추기'))
    await page.evaluate(() => {
      const w = window as unknown as { __onLayout: (() => void) | null; __callKept: () => void; __layoutRan: boolean }
      w.__layoutRan = false
      w.__onLayout = () => { w.__layoutRan = true; w.__callKept() }
    })
    await mount(B, 'b')
    await tick()
    expect(await page.evaluate(() => (window as unknown as { __layoutRan: boolean }).__layoutRan)).toBe(true)
    expect((await kinds()).filter((k) => k.startsWith('append') || k.startsWith('status'))).toEqual([])
  })
})

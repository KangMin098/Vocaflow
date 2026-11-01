// apps/web/src/components/practice/r0-single-mc-shell/__tests__/R0SingleMcShell.test.tsx
// T-0376 — 실제 R0SingleMcShell + 실제 R0SingleMcTask + 실제 createR0McAdapter + 실제 useStoryAuthGuard 를 chromium 에 마운트한다.
// 선언한 대역(double): 서버 action(submit · readStatus — 지연 Promise) · 라우터(replace · refresh 기록) · 인증 원천(주입, 동기 신원) ·
//   새 시도 ID 생성기 · next/link · @/lib/supabase/client(불리면 던짐). 실제 Auth · 서버 · DB 호출 0, 외부 요청 0.
// 합성 서술(SYNTHETIC) — 실제 자료 · 자격 승인 아님. ready 는 현재 runtime 에서 도달하지 않는다(주입 load 로만).
import { createRequire } from 'node:module'
import http from 'node:http'
import { resolve } from 'node:path'
import type { AddressInfo } from 'node:net'
import { chromium, type Browser, type Page } from '@playwright/test'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'

const WEB = resolve(__dirname, '../../../../..')
const SRC = resolve(WEB, 'src/components/practice/r0-single-mc-shell/R0SingleMcShell.tsx')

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
  'next/link': `import { createElement, forwardRef } from 'react'
export default forwardRef(function Link({ href, prefetch, ...rest }, ref) { return createElement('a', { ...rest, href, ref }) })`,
  '@/lib/supabase/client': `export function createClient() { window.__supabase = (window.__supabase || 0) + 1; throw new Error('supabase client must not be used in harness') }`,
}

export const ENTRY = `import { createElement, Suspense, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { flushSync } from 'react-dom'
import { R0SingleMcShell } from '__src__'
window.__calls = []; window.__nav = []; window.__ids = 0
const call = (kind) => (owner, req) => new Promise((resolve, reject) => { window.__calls.push({ kind, owner, req: JSON.parse(JSON.stringify(req)), resolve, reject }) })
const actions = { submit: call('submit'), readStatus: call('read') }
// 라우터 refresh 대역 — __suspendRefresh 면 전환 안에서 Suspense 문을 걸어 실제 router.refresh 처럼 전환을 붙잡는다.
// __settleRefresh() 가 문을 열면 전환이 끝난다(새 load 없음 = 변화 없음). 실패는 그 뒤 새 unavailable load 로 다시 마운트해 만든다.
let setGate = null; let openGate = null
function Gate() { const [g, sg] = useState(null); setGate = sg; if (g && !g.done) throw g.p; return null }
const navigate = { replace: (h) => window.__nav.push(['replace', h]), refresh: () => {
  window.__nav.push(['refresh'])
  if (window.__suspendRefresh) { let res; const g = { done: false, p: new Promise((x) => { res = x }) }; openGate = () => { g.done = true; res() }; setGate(g) }
} }
window.__settleRefresh = () => openGate && openGate()
const newAttemptId = () => { window.__ids++; return '0f0e0d0c-0b0a-4908-8706-05040302010' + (window.__ids % 10) }
// 인증 원천 대역 — 동기 신원(testOnlyKnownUserId) + 이벤트 송출
window.__uid = 'aaaaaaaa-0000-4000-8000-00000000000a'
const listeners = new Set()
const authSource = {
  subscribe(l) { listeners.add(l); return () => listeners.delete(l) },
  currentUserId: () => new Promise(() => {}),
  testOnlyKnownUserId: () => window.__uid,
}
window.__auth = (uid) => { window.__uid = uid; for (const l of [...listeners]) l({ event: uid ? 'SIGNED_IN' : 'SIGNED_OUT', userId: uid }) }
let root = null
window.__mount = ({ unknownAuth = false, ...props }) => {
  if (!root) root = createRoot(document.getElementById('root'))
  const src = unknownAuth ? { ...authSource, testOnlyKnownUserId: () => undefined } : authSource
  flushSync(() => root.render(createElement(Suspense, { fallback: null }, createElement(Gate), createElement(R0SingleMcShell, { actions, navigate, newAttemptId, authSource: src, ...props }))))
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
        b.onResolve({ filter: /^(next\/link|@\/lib\/supabase\/client)$/ }, (a) => ({ path: a.path, namespace: 'double' }))
        b.onLoad({ filter: /.*/, namespace: 'double' }, (a) => ({ contents: DOUBLES[a.path], loader: 'jsx', resolveDir: WEB }))
        b.onResolve({ filter: /^@\// }, async (a) => b.resolve('./src/' + a.path.slice(2), { resolveDir: WEB, kind: a.kind }))
      },
    }],
  })
  return `<!DOCTYPE html><html lang="ko"><head><meta charset="utf-8"><style>${css}</style></head><body><div id="root"></div><script>${out.outputFiles[0].text.replace(/<\/script/g, '<\\/script')}</script></body></html>`
}

// ── 합성 고정값 ──
export const OWNER_A = 'aaaaaaaa-0000-4000-8000-00000000000a'
export const OWNER_B = 'bbbbbbbb-0000-4000-8000-00000000000b'
export const MAT_A = 'synthetic-mat-a'
export const MAT_B = 'synthetic-mat-b'
export const ATT = '11111111-2222-4333-8444-555555555555'
export const ATT2 = '66666666-7777-4888-8999-aaaaaaaaaaaa'
export const desc = (materialId: string, tag = 'a') => ({
  schema: 'r0.single-mc.public/1', materialId,
  draftId: `draft-${tag}`, sourceId: `source-${tag}`, excerptId: `excerpt-${tag}`, promptVersion: `prompt-${tag}`, rubricRevision: `rubric-${tag}`,
  qualificationRevision: `qual-${tag}`, contentHash: `hash-${tag}`,
  qualificationStatus: 'HOLD', installation: 'NOT_INSTALLED', personExposure: 'UNKNOWN', materialStatus: 'CANDIDATE_MATERIAL_ONLY',
  passage: `SYNTHETIC passage ${tag}: tides shaped where harbours grew.`,
  stemKo: 'What is the main idea?',
  choices: ['Tides shaped harbours.', 'Ships are fast.', 'Shores are shallow.', 'Harbours are new.', 'Trade fell.'],
  attribution: { credit: 'Synthetic fixture', publisher: 'Fixture Press', publisherHome: 'https://example.invalid/', media: 'excluded' },
})
export const storedEnv = (materialId: string, attemptSessionId: string, choice = 2, correct = false, tag = 'a') => ({
  status: 'stored', contentHash: `hash-${tag}`,
  receipt: { attemptSessionId, materialId, revisions: { draft: `draft-${tag}`, source: `source-${tag}`, excerpt: `excerpt-${tag}`, prompt: `prompt-${tag}`, rubric: `rubric-${tag}` }, qualificationRevision: `qual-${tag}`, choice, correct, answeredAt: '2026-11-01T00:00:00.000Z', phase: 'practice', help: 'independent', stored: true },
})
const BINDING = { materialId: MAT_A, draftId: 'draft-a', sourceId: 'source-a', excerptId: 'excerpt-a', promptVersion: 'prompt-a', rubricRevision: 'rubric-a', qualificationRevision: 'qual-a', contentHash: 'hash-a' }
const READY = (materialId = MAT_A, attemptId: string | null = ATT, ownerId = OWNER_A, tag = 'a') => ({ load: { state: 'ready', ownerId, attemptId, materialId, descriptor: desc(materialId, tag) }, material: materialId, attempt: attemptId })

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

interface Call { kind: string; owner: string; req: Record<string, unknown>; resolve: (v: unknown) => void; reject: (e: unknown) => void }
type W = Window & { __calls: Call[]; __nav: unknown[]; __ids: number; __supabase?: number; __mount: (p: object) => void; __unmount: () => void; __auth: (u: string | null) => void }
const calls = () => page.evaluate(() => (window as unknown as W).__calls.map(({ kind, owner, req }) => ({ kind, owner, req })))
const nav = () => page.evaluate(() => (window as unknown as W).__nav)
const ids = () => page.evaluate(() => (window as unknown as W).__ids)
const mount = (p: object) => page.evaluate((x) => (window as unknown as W).__mount(x), p)
const auth = (u: string | null) => page.evaluate((x) => (window as unknown as W).__auth(x), u)
const resolveCall = (i: number, v: unknown) => page.evaluate(([n, x]) => (window as unknown as W).__calls[n as number].resolve(x), [i, v] as const)
const rejectCall = (i: number) => page.evaluate((n) => (window as unknown as W).__calls[n].reject(new Error('net')), i)
const tick = () => page.evaluate(() => new Promise((r) => setTimeout(r, 30)))
const text = () => page.locator('#root').innerText()
const radios = () => page.getByRole('radio')
const submitBtn = () => page.getByRole('button', { name: '제출' })
async function answer(n: number) {
  await radios().nth(n - 1).click()
  await submitBtn().click()
  await tick()
}

describe('닫힌 상태 — 지문 · 선택지 · 호출 0', () => {
  for (const load of [
    { state: 'invalid' },
    { state: 'signed_out' },
    { state: 'hold', ownerId: OWNER_A, attemptId: ATT, materialId: MAT_A },
    { state: 'hold', ownerId: OWNER_A, attemptId: null, materialId: MAT_A },
    { state: 'unknown', ownerId: OWNER_A, attemptId: ATT, materialId: MAT_A },
    { state: 'mismatched', ownerId: OWNER_A, attemptId: ATT, materialId: MAT_A },
    { state: 'off' },
  ] as const) {
    it(`${load.state}${'attemptId' in load && load.attemptId === null ? ' (시도 없음)' : ''}`, async () => {
      await mount({ load, material: MAT_A, attempt: 'attemptId' in load ? load.attemptId : ATT })
      expect(await radios().count()).toBe(0)
      expect(await text()).not.toContain('SYNTHETIC')
      expect(await page.getByRole('link', { name: '개발 화면 목록으로' }).getAttribute('href')).toBe('/dev')
      await tick()
      expect(await calls()).toEqual([])
      expect(await nav()).toEqual([])
    })
  }
})

describe('stored — 읽기 전용 · 제출 0', () => {
  it('새로 고침으로 다시 와도 저장된 결과만, 문항 · 제출 없음', async () => {
    await mount({ load: { state: 'stored', ownerId: OWNER_A, attemptId: ATT, materialId: MAT_A, envelope: storedEnv(MAT_A, ATT, 2, false), binding: BINDING }, material: MAT_A, attempt: ATT })
    const t = await text()
    expect(t).toContain('이 시도에는 이미 응답했어요')
    expect(t).toContain('2번')
    expect(t).toContain('충족하지 못했어요')
    expect(t).toContain('전체 실력에 대한 판정이 아니에요')
    expect(t).not.toContain('SYNTHETIC')
    expect(await radios().count()).toBe(0)
    expect(await submitBtn().count()).toBe(0)
    expect(await calls()).toEqual([])
  })

  for (const [name, env] of [
    ['다른 시도', storedEnv(MAT_A, ATT2)],
    ['다른 자료', storedEnv(MAT_B, ATT)],
    ['해시 없음', { ...storedEnv(MAT_A, ATT), contentHash: '' }],
    ['개정 빠짐', { ...storedEnv(MAT_A, ATT), receipt: { ...storedEnv(MAT_A, ATT).receipt, revisions: { draft: 'd' } } }],
  ] as const) {
    it(`검증 실패(${name}) → 결과 없이 닫힘`, async () => {
      await mount({ load: { state: 'stored', ownerId: OWNER_A, attemptId: ATT, materialId: MAT_A, envelope: env, binding: BINDING }, material: MAT_A, attempt: ATT })
      expect(await text()).toContain('저장된 응답이 지금 과제와 맞지 않아요')
      expect(await text()).not.toMatch(/충족|번을 골랐/)
    })
  }
})

describe('인증 경계(C1) — same 일 때만', () => {
  it('확인 전(checking)은 ready 문항 · stored 결과를 첫 렌더부터 숨긴다', async () => {
    await mount({ ...READY(), unknownAuth: true })
    expect(await radios().count()).toBe(0)
    expect(await text()).not.toContain('SYNTHETIC')
    expect(await text()).toContain('로그인한 계정을 확인하고 있어요')
    await mount({ load: { state: 'stored', ownerId: OWNER_A, attemptId: ATT, materialId: MAT_A, envelope: storedEnv(MAT_A, ATT), binding: BINDING }, material: MAT_A, attempt: ATT, unknownAuth: true })
    expect(await text()).not.toContain('번을 골랐')
  })

  it('브라우저가 이미 B 인데 A 의 서버 결과 → 첫 렌더부터 숨김(깜박임 없음)', async () => {
    await page.evaluate((b) => { (window as unknown as { __uid: string }).__uid = b }, OWNER_B)
    await mount(READY())
    expect(await radios().count()).toBe(0)
    expect(await text()).toContain('로그인 상태가 바뀌었어요')
  })

  it('ready 중 B 로 바뀌면 즉시 숨기고, 붙잡힌 늦은 A 응답은 표시되지 않는다', async () => {
    await mount(READY())
    await answer(1)
    expect((await calls())[0]).toMatchObject({ kind: 'submit', owner: OWNER_A, req: { attemptSessionId: ATT, materialId: MAT_A, choice: 1 } })
    await auth(OWNER_B)
    expect(await radios().count()).toBe(0)
    await resolveCall(0, storedEnv(MAT_A, ATT, 1, true))
    await tick()
    expect(await text()).not.toMatch(/충족했어요|SYNTHETIC/)
  })

  it('로그아웃 → 숨김', async () => {
    await mount(READY())
    await auth(null)
    expect(await radios().count()).toBe(0)
  })
})

describe('ready — 실제 문항 · 실제 어댑터', () => {
  it('제출은 expectedOwner + 닫힌 4필드, 맞는 영수증만 결과', async () => {
    await mount(READY())
    expect(await text()).toContain('SYNTHETIC passage a')
    expect(await text()).toContain('Fixture Press')
    await radios().nth(2).click()
    await submitBtn().evaluate((b) => { (b as HTMLButtonElement).click(); (b as HTMLButtonElement).click() })
    await tick()
    const cs = await calls()
    expect(cs).toEqual([{ kind: 'submit', owner: OWNER_A, req: { attemptSessionId: ATT, materialId: MAT_A, revisions: { draft: 'draft-a', source: 'source-a', excerpt: 'excerpt-a', prompt: 'prompt-a', rubric: 'rubric-a' }, choice: 3 } }])
    await resolveCall(0, storedEnv(MAT_A, ATT, 3, true))
    await tick()
    expect(await text()).toContain('이 문항의 기준을 충족했어요')
  })

  it('미확정 제출 → 같은 시도 상태 읽기만(새 제출 · 새 ID 없음)', async () => {
    await mount(READY())
    await answer(4)
    await rejectCall(0)
    await tick()
    await page.getByRole('button', { name: '이 응답의 상태 확인' }).click()
    await tick()
    const cs = await calls()
    expect(cs.map((c) => c.kind)).toEqual(['submit', 'read'])
    expect(cs[1]).toEqual({ kind: 'read', owner: OWNER_A, req: { attemptSessionId: ATT } })
    expect(await ids()).toBe(0)
    expect(await nav()).toEqual([])
  })

  it('영수증 불일치(다른 해시) → 결과 없음', async () => {
    await mount(READY())
    await answer(2)
    await resolveCall(0, { ...storedEnv(MAT_A, ATT, 2, true), contentHash: 'hash-other' })
    await tick()
    expect(await text()).toContain('결과를 이 과제에 맞춰 확인할 수 없어요')
    expect(await text()).not.toContain('충족했어요')
  })

  it('서술 자료가 요청 자료와 다르면 문항을 그리지 않는다', async () => {
    await mount({ load: { state: 'ready', ownerId: OWNER_A, attemptId: ATT, materialId: MAT_A, descriptor: desc(MAT_B) }, material: MAT_A, attempt: ATT })
    expect(await radios().count()).toBe(0)
  })
})

describe('세대 — 자료 · 시도 · 주인 교체, A→B→A', () => {
  for (const [name, next] of [
    ['자료 A→B', READY(MAT_B, ATT, OWNER_A, 'b')],
    ['시도 교체', READY(MAT_A, ATT2)],
  ] as const) {
    it(`${name}: 첫 렌더에 옛 선택 숨김 · 늦은 옛 응답 무시`, async () => {
      await mount(READY())
      await answer(3)
      await mount(next)
      expect(await page.evaluate(() => [...document.querySelectorAll('[role=radio]')].some((e) => e.getAttribute('aria-checked') === 'true'))).toBe(false)
      expect(await text()).not.toContain('보내는 중')
      await resolveCall(0, storedEnv(MAT_A, ATT, 3, true))
      await tick()
      expect(await text()).not.toContain('충족')
    })
  }

  it('A→B→A: 옛 A 의 늦은 응답은 새 A 에 살아나지 않는다', async () => {
    await mount(READY())
    await answer(3)
    await mount(READY(MAT_B, ATT, OWNER_A, 'b'))
    await mount(READY())
    await resolveCall(0, storedEnv(MAT_A, ATT, 3, true))
    await tick()
    expect(await text()).not.toContain('충족')
    expect(await submitBtn().isDisabled()).toBe(true)
    await answer(1)
    expect((await calls()).length).toBe(2)
  })

  it('주인 교체(서버 load 의 owner 가 B) → 새 경계 · 브라우저가 A 면 숨김', async () => {
    await mount(READY())
    await mount(READY(MAT_A, ATT, OWNER_B))
    expect(await radios().count()).toBe(0)
  })

  it('ready → hold 로 바뀌면 첫 렌더부터 지문 없음', async () => {
    await mount(READY())
    await mount({ load: { state: 'hold', ownerId: OWNER_A, attemptId: ATT, materialId: MAT_A }, material: MAT_A, attempt: ATT })
    expect(await text()).not.toContain('SYNTHETIC')
  })
})

describe('시작 · 다시 읽기 — 같은 프레임 잠금', () => {
  it('ready(시도 없음): 같은 프레임 두 번 → 새 ID 1개 · replace 1회 · 소문자 UUID', async () => {
    await mount({ ...READY(MAT_A, null), attempt: null })
    expect(await ids()).toBe(0)
    await page.getByRole('button', { name: '시작' }).evaluate((b) => { (b as HTMLButtonElement).click(); (b as HTMLButtonElement).click() })
    expect(await ids()).toBe(1)
    const n = await nav()
    expect(n.length).toBe(1)
    expect((n[0] as string[])[1]).toMatch(/^\/dev\/r0-single-mc\?material=synthetic-mat-a&attempt=[0-9a-f-]{36}$/)
  })

  it('ready(시도 없음): Enter · Space 반복도 1회, 다시 렌더(같은 load)로 새 ID 없음', async () => {
    await mount(READY(MAT_A, null))
    await mount({ ...READY(MAT_A, null), attempt: null })
    expect(await ids()).toBe(0)
    await page.getByRole('button', { name: '시작' }).focus()
    await page.keyboard.press('Enter')
    await page.keyboard.press('Space')
    await page.keyboard.press('Enter')
    expect(await ids()).toBe(1)
  })

  it('ready(시도 없음): 인증 확인 전이면 시작 버튼 자체가 없다', async () => {
    await mount({ ...READY(MAT_A, null), attempt: null, unknownAuth: true })
    expect(await page.getByRole('button', { name: '시작' }).count()).toBe(0)
  })

  it('unavailable: 같은 시도 다시 읽기는 같은 프레임 1회 · 새 ID · 제출 0, 새 load 가 오면 다시 가능', async () => {
    await mount({ load: { state: 'unavailable', ownerId: OWNER_A, attemptId: ATT, materialId: MAT_A }, material: MAT_A, attempt: ATT })
    const btn = page.getByRole('button', { name: '같은 시도 다시 읽기' })
    await btn.evaluate((b) => { (b as HTMLButtonElement).click(); (b as HTMLButtonElement).click() })
    expect(await nav()).toEqual([['refresh']])
    await mount({ load: { state: 'unavailable', ownerId: OWNER_A, attemptId: ATT, materialId: MAT_A }, material: MAT_A, attempt: ATT })
    await page.getByRole('button', { name: '같은 시도 다시 읽기' }).click()
    expect(await nav()).toEqual([['refresh'], ['refresh']])
    expect(await ids()).toBe(0)
    expect(await calls()).toEqual([])
  })

  it('언마운트 뒤 늦은 응답 무시 · supabase 실제 클라이언트 생성 0', async () => {
    await mount(READY())
    await answer(2)
    await page.evaluate(() => (window as unknown as W).__unmount())
    await resolveCall(0, storedEnv(MAT_A, ATT, 2, true))
    await tick()
    expect(await page.evaluate(() => (window as unknown as W).__supabase ?? 0)).toBe(0)
  })
})

describe('Root 조기 수정 (a) — 다시 읽기는 실제 전환 · 반응형 대기 · 정착 뒤 잠금 해제', () => {
  const UNAV = { load: { state: 'unavailable', ownerId: OWNER_A, attemptId: ATT, materialId: MAT_A }, material: MAT_A, attempt: ATT }
  const retryBtn = () => page.getByRole('button', { name: /같은 시도 다시 읽기|다시 읽는 중/ })
  const suspend = () => page.evaluate(() => { (window as unknown as { __suspendRefresh: boolean }).__suspendRefresh = true })
  const settle = () => page.evaluate(() => (window as unknown as { __settleRefresh: () => void }).__settleRefresh())

  it('retry-pending-then-no-change: 진행 중 aria-busy · 라벨 · 상태 문구 · 추가 클릭 0 → 변화 없이 정착하면 다시 눌러 두 번째 refresh', async () => {
    await suspend()
    await mount(UNAV)
    await retryBtn().click()
    await tick()
    expect(await retryBtn().getAttribute('aria-busy')).toBe('true')
    expect(await retryBtn().isDisabled()).toBe(true)
    expect(await retryBtn().innerText()).toBe('다시 읽는 중')
    expect(await text()).toContain('같은 시도를 다시 읽고 있어요')
    await retryBtn().click({ force: true })
    await retryBtn().evaluate((b) => (b as HTMLButtonElement).click())
    expect(await nav()).toEqual([['refresh']])
    await settle()
    await tick()
    expect(await retryBtn().isEnabled()).toBe(true)
    expect(await retryBtn().getAttribute('aria-busy')).toBeNull()
    expect(await text()).toContain('다시 시도할 수 있어요')
    await retryBtn().focus()
    await page.keyboard.press('Enter')
    await tick()
    expect(await nav()).toEqual([['refresh'], ['refresh']])
    expect(await ids()).toBe(0)
    expect(await calls()).toEqual([])
  })

  it('retry-failure-then-second-retry: 정착 뒤 서버가 다시 unavailable(새 load) → 두 번째 다시 읽기가 실제로 간다', async () => {
    await suspend()
    await mount(UNAV)
    await retryBtn().click()
    await settle()
    await mount({ ...UNAV, load: { ...UNAV.load } })
    await tick()
    expect(await retryBtn().isEnabled()).toBe(true)
    await retryBtn().click()
    await tick()
    expect(await nav()).toEqual([['refresh'], ['refresh']])
    expect(await ids()).toBe(0)
  })

  it('retry-same-frame-guard: 같은 프레임 두 번 클릭은 전환 1번', async () => {
    await suspend()
    await mount(UNAV)
    await retryBtn().evaluate((b) => { (b as HTMLButtonElement).click(); (b as HTMLButtonElement).click() })
    await tick()
    expect(await nav()).toEqual([['refresh']])
    await settle()
  })
})

describe('Root 조기 수정 (b) — stored 는 load.binding 과 정확히 대조', () => {
  const B0 = { materialId: MAT_A, draftId: 'draft-a', sourceId: 'source-a', excerptId: 'excerpt-a', promptVersion: 'prompt-a', rubricRevision: 'rubric-a', qualificationRevision: 'qual-a', contentHash: 'hash-a' }
  const storedWith = (binding: object) => ({ load: { state: 'stored', ownerId: OWNER_A, attemptId: ATT, materialId: MAT_A, envelope: storedEnv(MAT_A, ATT, 2, true), binding }, material: MAT_A, attempt: ATT })

  it('stored-binding-exact-match: 같은 결속이면 읽기 전용 결과', async () => {
    await mount(storedWith(B0))
    expect(await text()).toContain('이 시도에는 이미 응답했어요')
  })

  for (const [field, value] of [
    ['materialId', MAT_B],
    ['draftId', 'draft-x'],
    ['sourceId', 'source-x'],
    ['excerptId', 'excerpt-x'],
    ['promptVersion', 'prompt-x'],
    ['rubricRevision', 'rubric-x'],
    ['qualificationRevision', 'qual-x'],
    ['contentHash', 'hash-x'],
  ] as const) {
    it(`stored-binding-mismatch-${field}: 봉투는 비어 있지 않아도 결속과 다르면 결과 없이 닫힘`, async () => {
      await mount(storedWith({ ...B0, [field]: value }))
      expect(await text()).toContain('저장된 응답이 지금 과제와 맞지 않아요')
      expect(await text()).not.toMatch(/충족|번을 골랐/)
      expect(await submitBtn().count()).toBe(0)
    })
  }

  it('stored-binding-missing: 결속이 없으면 닫힘', async () => {
    await mount(storedWith(null as unknown as object))
    expect(await text()).toContain('저장된 응답이 지금 과제와 맞지 않아요')
  })
})

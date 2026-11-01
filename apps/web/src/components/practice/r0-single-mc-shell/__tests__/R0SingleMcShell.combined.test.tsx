// apps/web/src/components/practice/r0-single-mc-shell/__tests__/R0SingleMcShell.combined.test.tsx
// T-0376 × T-0375 결합 — 실제 runtime(loadR0SingleMc · readR0McStatusAction · submitR0McAction)이 실제 목록 · 서버 · 저장소 ·
//   봉투로 만든 결과를 실제 셸(+ R0SingleMcTask · createR0McAdapter · useStoryAuthGuard)에 넣고, 브라우저의 action 호출을
//   page.exposeFunction 으로 같은 runtime action 에 되돌린다.
// 선언한 대역: Supabase 클라이언트(아래 FakeDb — rpc learning_attempt_submit 유일성 · 표 읽기 필터만 흉내) · getUser(주입 신원) ·
//   자격 정책(기본은 실제 conservativeEligibility, 명시 시험만 'eligible') · 목록 자격(기본 실제 HOLD, 명시 시험만 qualified 덮어쓰기) ·
//   라우터 · 브라우저 인증 원천 · next/link · @/lib/supabase/client(던짐). 실제 Auth · RLS · DB 0, 외부 요청 0.
import { createRequire } from 'node:module'
import http from 'node:http'
import { resolve } from 'node:path'
import type { AddressInfo } from 'node:net'
import type { SupabaseClient } from '@supabase/supabase-js'
import { chromium, type Browser, type Page } from '@playwright/test'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'

import { lookupR0McManifest, r0McPublicDescriptor, type R0McManifestEntryShape } from '@/lib/learner/r0-single-mc-material'
import {
  conservativeEligibility,
  loadR0SingleMc,
  readR0McStatusAction,
  submitR0McAction,
  type R0McLoadResult,
  type R0McRuntimeDeps,
  type R0McVerifiedUser,
} from '@/lib/learner/r0-single-mc-runtime'

const WEB = resolve(__dirname, '../../../../..')
const SHELL = resolve(WEB, 'src/components/practice/r0-single-mc-shell/R0SingleMcShell.tsx')
const A = '11111111-1111-4111-8111-111111111111'
const B = '22222222-2222-4222-8222-222222222222'
const ATT = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
const MAT = 'r0-grass-main-01'

type Row = Record<string, unknown>
class FakeDb {
  rows: Row[] = []
  rpc = 0
  client(): SupabaseClient {
    // eslint-disable-next-line @typescript-eslint/no-this-alias
    const self = this
    return {
      async rpc(fn: string, args: Row) {
        self.rpc++
        if (fn !== 'learning_attempt_submit') return { data: null, error: { message: 'unexpected' } }
        const prior = self.rows.find((r) => r.user_id === args.p_user && r.client_mutation_id === args.p_mutation)
        let outcome = 'inserted'
        if (prior) outcome = JSON.stringify(prior.response) === JSON.stringify(args.p_response) && prior.content_hash === args.p_content_hash ? 'duplicate' : 'conflict'
        else
          self.rows.push({
            user_id: args.p_user, client_mutation_id: args.p_mutation, item_ref: args.p_item_ref, task_key: args.p_task_key,
            content_hash: args.p_content_hash, phase: args.p_phase, help_level: args.p_help_level, is_correct: args.p_is_correct,
            answered_at: args.p_answered_at, synthetic: args.p_synthetic, application_id: args.p_application_id, response: structuredClone(args.p_response),
          })
        return { data: [{ session_id: 's', attempt_id: 'a', outcome }], error: null }
      },
      from(table: string) {
        const eq: Array<[string, unknown]> = []
        const inn: Array<[string, unknown]> = []
        let limit = Infinity
        const pick = () =>
          (table === 'learning_task_attempts' ? self.rows : [])
            .filter((r) => eq.every(([k, v]) => r[k] === v) && inn.every(([k, v]) => (v as unknown[]).includes(r[k])))
            .slice(0, limit)
            .map((r) => ({ ...r }))
        const b = {
          select: () => b,
          eq: (k: string, v: unknown) => (eq.push([k, v]), b),
          in: (k: string, v: unknown) => (inn.push([k, v]), b),
          order: () => b,
          limit: (n: number) => ((limit = n), Promise.resolve({ data: pick(), error: null })),
          maybeSingle: () => Promise.resolve({ data: pick()[0] ?? null, error: null }),
        }
        return b
      },
    } as unknown as SupabaseClient
  }
}

const qualified = async (id: string): Promise<R0McManifestEntryShape | null> => {
  const e = await lookupR0McManifest(id)
  return e ? { ...e, qualification: { ...e.qualification, status: 'qualified' } } : null
}

interface World { db: FakeDb; user: R0McVerifiedUser | null; service: number; open: boolean }
function deps(w: World): R0McRuntimeDeps {
  const d: R0McRuntimeDeps = {
    env: { R0_SINGLE_MC_DEV: '1', NODE_ENV: 'test' },
    getUser: async () => w.user,
    sessionDb: () => w.db.client(),
    serviceDb: () => (w.service++, w.db.client()),
    lookupManifest: (id) => (w.open ? qualified(id) : lookupR0McManifest(id)),
    descriptor: r0McPublicDescriptor,
    eligibility: async (a) => (w.open ? 'eligible' : conservativeEligibility({ ...a, getUser: d.getUser })),
    now: (() => {
      let t = Date.parse('2026-11-02T00:00:00.000Z')
      return () => new Date((t += 1000)).toISOString()
    })(),
  }
  return d
}

// ── 브라우저 하네스 ──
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
  '@/lib/supabase/client': `export function createClient() { throw new Error('no supabase in harness') }`,
}
const ENTRY = `import { createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { flushSync } from 'react-dom'
import { R0SingleMcShell } from '__src__'
window.__nav = []
// 브라우저의 server action = 노드의 실제 runtime action(exposeFunction)
const actions = { submit: (owner, dto) => window.__srv('submit', owner, dto), readStatus: (owner, dto) => window.__srv('read', owner, dto) }
const navigate = { replace: (h) => window.__nav.push(['replace', h]), refresh: () => window.__nav.push(['refresh']) }
let uid = null
const authSource = { subscribe() { return () => {} }, currentUserId: () => new Promise(() => {}), testOnlyKnownUserId: () => uid }
let root = null
window.__mount = ({ browserUid, ...props }) => {
  uid = browserUid
  if (!root) root = createRoot(document.getElementById('root'))
  flushSync(() => root.render(createElement(R0SingleMcShell, { actions, navigate, newAttemptId: () => '0f0e0d0c-0b0a-4908-8706-050403020100', authSource, ...props })))
}
window.__ready = true`

let server: http.Server
let browser: Browser
let page: Page
let url = ''
let external = 0
let world: World
const actionLog: Array<{ kind: string; owner: string; status: string }> = []

beforeAll(async () => {
  const out = await esbuild.build({
    stdin: { contents: ENTRY, resolveDir: WEB, loader: 'jsx' },
    bundle: true, write: false, format: 'iife', jsx: 'automatic',
    define: { 'process.env.NODE_ENV': '"development"' },
    nodePaths: [resolve(WEB, 'node_modules')],
    loader: { '.tsx': 'tsx', '.ts': 'ts' },
    plugins: [{
      name: 'doubles',
      setup(b) {
        b.onResolve({ filter: /^__src__$/ }, () => ({ path: SHELL }))
        b.onResolve({ filter: /^(next\/link|@\/lib\/supabase\/client)$/ }, (a) => ({ path: a.path, namespace: 'double' }))
        b.onLoad({ filter: /.*/, namespace: 'double' }, (a) => ({ contents: DOUBLES[a.path], loader: 'jsx', resolveDir: WEB }))
        b.onResolve({ filter: /^@\// }, async (a) => b.resolve('./src/' + a.path.slice(2), { resolveDir: WEB, kind: a.kind }))
      },
    }],
  })
  const html = `<!DOCTYPE html><html lang="ko"><head><meta charset="utf-8"></head><body><div id="root"></div><script>${out.outputFiles[0].text.replace(/<\/script/g, '<\\/script')}</script></body></html>`
  server = http.createServer((_q, s) => { s.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); s.end(html) })
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', () => r()))
  url = `http://127.0.0.1:${(server.address() as AddressInfo).port}/`
  browser = await chromium.launch()
  page = await browser.newPage({ viewport: { width: 1280, height: 900 } })
  await page.route('**/*', (r) => (r.request().url().startsWith(url) ? r.continue() : (external++, r.abort())))
  await page.exposeFunction('__srv', async (kind: string, owner: string, dto: unknown) => {
    const res = kind === 'submit' ? await submitR0McAction(owner, dto, deps(world)) : await readR0McStatusAction(owner, dto, deps(world))
    actionLog.push({ kind, owner, status: (res as { status: string }).status })
    return res
  })
}, 120_000)

afterAll(async () => {
  await browser?.close()
  server?.close()
  expect(external).toBe(0)
})

beforeEach(async () => {
  world = { db: new FakeDb(), user: { id: A, email: 'learner@school.kr' }, service: 0, open: false }
  actionLog.length = 0
  await page.goto(url)
  await page.waitForFunction(() => (window as unknown as { __ready?: boolean }).__ready)
})

const mountLoad = (load: R0McLoadResult, attempt: string | null, browserUid: string | null = A) =>
  page.evaluate((x) => (window as unknown as { __mount: (p: object) => void }).__mount(x), { load, material: MAT, attempt, browserUid })
const text = () => page.locator('#root').innerText()
const tick = () => page.evaluate(() => new Promise((r) => setTimeout(r, 60)))
const load = (attempt?: string) => loadR0SingleMc(attempt === undefined ? { material: MAT } : { material: MAT, attempt }, deps(world))

async function seedStored(choice = 2) {
  world.open = true
  const rev = (await lookupR0McManifest(MAT))!.revisions
  const r = await submitR0McAction(A, { attemptSessionId: ATT, materialId: MAT, revisions: rev, choice }, deps(world))
  world.open = false
  world.service = 0
  return r
}

describe('A+B 결합 — 실제 runtime 결과 → 실제 셸', () => {
  it('현재 목록(HOLD) + 보수 자격 → hold, 지문 · 선택지 0 · 제출 0 · 서비스 쓰기 클라이언트 0', async () => {
    const l = await load(ATT)
    expect(l.state).toBe('hold')
    await mountLoad(l, ATT)
    expect(await page.getByRole('radio').count()).toBe(0)
    expect(await text()).toContain('보류')
    expect(world.db.rpc).toBe(0)
    expect(world.service).toBe(0)
    expect(actionLog).toEqual([])
  })

  it('저장된 자기 시도 → 새로 고침해도 stored 최소 결과(실제 binding 대조) · 문항 · 제출 0', async () => {
    expect((await seedStored(3)).status).toBe('stored')
    const rpcBefore = world.db.rpc
    for (let i = 0; i < 2; i++) {
      const l = await load(ATT)
      expect(l.state).toBe('stored')
      expect(JSON.stringify(l)).not.toMatch(/passage|choices/)
      await mountLoad(l, ATT)
      expect(await text()).toContain('이 시도에는 이미 응답했어요')
      expect(await text()).toContain('3번')
      expect(await page.getByRole('button', { name: '제출' }).count()).toBe(0)
    }
    expect(world.db.rpc).toBe(rpcBefore)
    expect(world.service).toBe(0)
  })

  it('시도 없음 → runtime 은 attemptId null, 현재 목록은 hold(시작 없음)', async () => {
    const l = await load()
    expect(l).toMatchObject({ state: 'hold', attemptId: null })
    await mountLoad(l, null)
    expect(await page.getByRole('button', { name: '시작' }).count()).toBe(0)
  })

  it('명시적 qualified + eligible(시험 전용) → ready → 실제 제출이 runtime 을 지나 저장 · 결과, 다시 load 하면 stored', async () => {
    world.open = true
    const l = await load(ATT)
    expect(l.state).toBe('ready')
    await mountLoad(l, ATT)
    await page.getByRole('radio').nth(1).click()
    await page.getByRole('button', { name: '제출' }).click()
    await page.waitForFunction(() => /기준을 충족|기준에는 닿지/.test(document.getElementById('root')!.innerText))
    expect(actionLog).toEqual([{ kind: 'submit', owner: A, status: 'stored' }])
    expect(world.db.rows.length).toBe(1)
    const again = await load(ATT)
    expect(again.state).toBe('stored')
    await mountLoad(again, ATT)
    expect(await page.getByRole('radio').count()).toBe(0)
    expect(world.db.rows.length).toBe(1)
  })

  it('A 가 그린 ready 에서 서버 신원이 B 로 바뀐 뒤 제출 → runtime 이 signed_out(읽기 · 쓰기 0), 셸은 결과 없음', async () => {
    world.open = true
    const l = await load(ATT)
    await mountLoad(l, ATT)
    world.user = { id: B, email: 'b@school.kr' }
    await page.getByRole('radio').nth(0).click()
    await page.getByRole('button', { name: '제출' }).click()
    await tick()
    expect(actionLog).toEqual([{ kind: 'submit', owner: A, status: 'signed_out' }])
    expect(world.db.rpc).toBe(0)
    expect(world.db.rows).toEqual([])
    expect(await text()).not.toMatch(/기준을 충족|기준에는 닿지/)
  })

  it('브라우저가 이미 B 면 A 의 ready 는 첫 렌더부터 숨기고 action 0', async () => {
    world.open = true
    const l = await load(ATT)
    await mountLoad(l, ATT, B)
    expect(await page.getByRole('radio').count()).toBe(0)
    expect(actionLog).toEqual([])
  })

  it('저장 뒤 목록 개정이 바뀌면 runtime mismatched → 셸 닫힘(재채점 · 덮어쓰기 0)', async () => {
    await seedStored(2)
    const rpcBefore = world.db.rpc
    const d = deps(world)
    const l = await loadR0SingleMc({ material: MAT, attempt: ATT }, { ...d, lookupManifest: async (id) => { const e = (await lookupR0McManifest(id))!; return { ...e, revisions: { ...e.revisions, rubric: 'r9' } } } })
    expect(l.state).toBe('mismatched')
    await mountLoad(l, ATT)
    expect(await text()).toContain('저장된 응답이 지금 과제와 맞지 않아요')
    expect(world.db.rpc).toBe(rpcBefore)
  })
})

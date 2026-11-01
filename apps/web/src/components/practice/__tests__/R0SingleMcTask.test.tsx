// apps/web/src/components/practice/__tests__/R0SingleMcTask.test.tsx
// R0-SOURCE-BOUND-SINGLE-MC — 실제 R0SingleMcTask(+ 실제 DcpChoiceItem)를 chromium 에 마운트한다.
// 어댑터는 명시적 이중(지연 Promise)이다 — 서버 · 네트워크 · Auth · DB 호출 0, 외부 요청 0.
import { createRequire } from 'node:module'
import http from 'node:http'
import { resolve } from 'node:path'
import type { AddressInfo } from 'node:net'
import { chromium, type Browser, type Page } from '@playwright/test'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'

const WEB = resolve(__dirname, '../../../..')
const SRC = process.env.R0_TASK_SRC ? resolve(process.env.R0_TASK_SRC) : resolve(WEB, 'src/components/practice/R0SingleMcTask.tsx')

const vitestRequire = createRequire(createRequire(resolve(WEB, 'package.json')).resolve('vitest/package.json'))
interface Resolved { path: string; namespace?: string }
interface PluginBuild {
  onResolve(o: { filter: RegExp }, cb: (a: { path: string; kind: string }) => Resolved | Promise<Resolved>): void
  resolve(p: string, o: { resolveDir: string; kind: string }): Promise<Resolved>
}
const esbuild = createRequire(vitestRequire.resolve('vite'))('esbuild') as {
  build(o: Record<string, unknown> & { plugins: { name: string; setup(b: PluginBuild): void }[] }): Promise<{ outputFiles: { text: string }[] }>
}

export const ENTRY = `import { createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { flushSync } from 'react-dom'
import { R0SingleMcTask } from '__src__'
window.__calls = []
const call = (kind) => (req) => new Promise((resolve, reject) => { window.__calls.push({ kind, req: JSON.parse(JSON.stringify(req)), resolve, reject }) })
let root = null
// syncThrow: 어댑터 호출 자체가 동기로 던진다(호출 기록은 남긴다)
const thrower = (kind) => (req) => { window.__calls.push({ kind, req: JSON.parse(JSON.stringify(req)), resolve() {}, reject() {} }); throw new Error('transport unavailable') }
window.__mount = ({ routed = true, read = true, noAdapter = false, syncThrow = null, ...props }) => {
  if (!root) root = createRoot(document.getElementById('root'))
  const adapter = noAdapter ? undefined : {
    routed,
    submit: routed ? (syncThrow === 'submit' ? thrower('submit') : call('submit')) : undefined,
    readStatus: read ? (syncThrow === 'read' ? thrower('read') : call('read')) : undefined,
  }
  flushSync(() => root.render(createElement('div', { style: { maxWidth: '720px', margin: '0 auto', padding: '32px 24px' } }, createElement(R0SingleMcTask, { ...props, adapter }))))
}
// 붙잡아 둔 핸들러 — 지금 그 요소의 React props.onClick 을 보관했다가 화면이 바뀐 뒤 직접 부른다
window.__keep = (sel) => { const el = [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === sel); const k = Object.keys(el).find((x) => x.startsWith('__reactProps$')); window.__kept = el[k].onClick }
window.__callKept = () => window.__kept({ preventDefault() {} })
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
      name: 'alias',
      setup(b) {
        b.onResolve({ filter: /^__src__$/ }, () => ({ path: SRC }))
        b.onResolve({ filter: /^@\// }, async (a) => b.resolve('./src/' + a.path.slice(2), { resolveDir: WEB, kind: a.kind }))
      },
    }],
  })
  return `<!DOCTYPE html><html lang="ko"><head><meta charset="utf-8"><style>${css}</style></head><body><div id="root"></div><script>${out.outputFiles[0].text.replace(/<\/script/g, '<\\/script')}</script></body></html>`
}

const ITEM_A = {
  draftId: 'draft-A', sourceId: 'src-A', excerptId: 'ex-A', promptVersion: 'pv-1', rubricRevision: 'rubric-opaque-1',
  passage: 'Harbours grew where tides were gentle and the shore was deep enough for ships.',
  stemKo: '글의 요지로 가장 적절한 것은?',
  choices: ['Tides shaped harbours.', 'Ships are fast.', 'Shores are shallow.', 'Harbours are new.', 'Trade fell.'],
}
const ITEM_B = { ...ITEM_A, draftId: 'draft-B', sourceId: 'src-B', excerptId: 'ex-B', passage: 'Bees carry pollen from flower to flower.', stemKo: '글의 주제는?' }
const BASE = { item: ITEM_A, viewerContext: 'ctx-1', attemptId: 'att-1', eligibility: 'eligible' }
const receipt = (p: { item?: typeof ITEM_A; viewerContext?: string; attemptId?: string; chosen: number; result?: string }, over: object = {}) => {
  const it0 = p.item ?? ITEM_A
  return { status: 'settled', draftId: it0.draftId, sourceId: it0.sourceId, excerptId: it0.excerptId, promptVersion: it0.promptVersion, rubricRevision: it0.rubricRevision, viewerContext: p.viewerContext ?? 'ctx-1', attemptId: p.attemptId ?? 'att-1', chosen: p.chosen, result: p.result ?? 'met', ...over }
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
})

interface Call { kind: string; req: { binding: Record<string, string>; chosen: number }; resolve: (v: unknown) => void; reject: (e: unknown) => void }
type W = Window & { __calls: Call[]; __mount: (p: object) => void; __unmount: () => void }
const calls = () => page.evaluate(() => (window as unknown as W).__calls.map(({ kind, req }) => ({ kind, req })))
const mount = (p: object) => page.evaluate((x) => (window as unknown as W).__mount(x), p)
const resolveCall = (i: number, v: unknown) => page.evaluate(([n, x]) => (window as unknown as W).__calls[n as number].resolve(x), [i, v] as const)
const rejectCall = (i: number) => page.evaluate((n) => (window as unknown as W).__calls[n].reject(new Error('net')), i)
const tick = () => page.evaluate(() => new Promise((r) => setTimeout(r, 30)))
const choice = (n: number) => page.getByRole('radio').nth(n - 1)
const submitBtn = () => page.getByRole('button', { name: '제출' })
const text = () => page.locator('#root').innerText()
const checked = () => page.evaluate(() => [...document.querySelectorAll('[role=radio]')].map((e) => e.getAttribute('aria-checked') === 'true'))

async function answer(n: number) {
  await choice(n).click()
  await submitBtn().click()
  await tick()
}

describe('보류 · 차단 상태 — 어댑터 호출 0', () => {
  for (const [name, props] of [
    ['eligibility hold', { ...BASE, eligibility: 'hold' }],
    ['eligibility unknown', { ...BASE, eligibility: 'unknown' }],
    ['기본 어댑터(연결 안 됨)', { ...BASE, noAdapter: true }],
    ['routed=false', { ...BASE, routed: false }],
    ['빈 attemptId', { ...BASE, attemptId: '' }],
    ['빈 viewerContext', { ...BASE, viewerContext: ' ' }],
    ['빈 rubricRevision', { ...BASE, item: { ...ITEM_A, rubricRevision: '' } }],
    ['선택지 4개', { ...BASE, item: { ...ITEM_A, choices: ITEM_A.choices.slice(0, 4) } }],
  ] as const) {
    it(`${name} → 문항 · 제출 없음, 보류 안내`, async () => {
      await mount(props)
      expect(await page.getByRole('radio').count()).toBe(0)
      expect(await submitBtn().count()).toBe(0)
      expect(await page.getByRole('status').count()).toBe(1)
      expect(await calls()).toEqual([])
    })
  }

  it('아무것도 고르지 않으면 제출이 막혀 있다(빈 응답 0)', async () => {
    await mount(BASE)
    expect(await submitBtn().isDisabled()).toBe(true)
    await submitBtn().click({ force: true })
    await tick()
    expect(await calls()).toEqual([])
  })
})

describe('첫 응답 한 번', () => {
  it('같은 프레임 이중 클릭 → submit 1회, 결속 전체와 chosen 이 그대로 간다', async () => {
    await mount(BASE)
    await choice(2).click()
    await submitBtn().evaluate((b) => { (b as HTMLButtonElement).click(); (b as HTMLButtonElement).click() })
    await tick()
    expect(await calls()).toEqual([{ kind: 'submit', req: { binding: { draftId: 'draft-A', sourceId: 'src-A', excerptId: 'ex-A', promptVersion: 'pv-1', rubricRevision: 'rubric-opaque-1', viewerContext: 'ctx-1', attemptId: 'att-1' }, chosen: 2 } }])
    expect(await text()).toContain('2번 응답을 보내는 중')
  })

  it('Enter · Space 거듭 → submit 1회, 대기 중 선택지 잠김(첫 응답 불변)', async () => {
    await mount(BASE)
    await choice(4).focus()
    await page.keyboard.press('Space')
    await submitBtn().focus()
    await page.keyboard.press('Enter')
    await page.keyboard.press('Enter')
    await page.keyboard.press('Space')
    await tick()
    expect((await calls()).length).toBe(1)
    expect(await choice(1).isDisabled()).toBe(true)
    await choice(1).click({ force: true })
    expect(await checked()).toEqual([false, false, false, true, false])
  })

  it('맞는 영수증 → 이 과제 하나의 결과만, 정답 · 해설은 보이지 않고 재제출 없음', async () => {
    await mount(BASE)
    await answer(3)
    await resolveCall(0, receipt({ chosen: 3, result: 'unmet' }, { answer: 1, rationale: 'SECRET-RATIONALE' }))
    await tick()
    const t = await text()
    expect(t).toContain('이 문항의 기준에는 닿지 않았어요')
    expect(t).toContain('영어 실력 전체에 대한 판정이 아니에요')
    expect(t).not.toContain('SECRET-RATIONALE')
    expect(t).not.toMatch(/정답|점수|저장/)
    expect(await submitBtn().isDisabled()).toBe(true)
    expect(await checked()).toEqual([false, false, true, false, false])
    expect((await calls()).length).toBe(1)
  })

  it('met 영수증 → 충족 문구', async () => {
    await mount(BASE)
    await answer(1)
    await resolveCall(0, receipt({ chosen: 1 }))
    await tick()
    expect(await text()).toContain('이 문항의 기준을 충족했어요')
  })
})

describe('미확정 · 상태 확인', () => {
  it('던짐 → 첫 응답 유지, 같은 시도의 readStatus 만(새 시도 · 재제출 없음) → 성공', async () => {
    await mount(BASE)
    await answer(5)
    await rejectCall(0)
    await tick()
    expect(await text()).toContain('확인하지 못했어요')
    expect(await text()).not.toMatch(/실패|오답/)
    expect(await submitBtn().isDisabled()).toBe(true)
    await page.getByRole('button', { name: '이 응답의 상태 확인' }).click()
    await page.getByRole('button', { name: /확인하는 중/ }).click({ force: true })
    await tick()
    const cs = await calls()
    expect(cs.map((c) => c.kind)).toEqual(['submit', 'read'])
    expect(cs[1].req).toEqual(cs[0].req)
    await resolveCall(1, receipt({ chosen: 5 }))
    await tick()
    expect(await text()).toContain('이 문항의 기준을 충족했어요')
  })

  it('영수증 없음({status:unknown}) → readStatus 실패 → 「아직도 확인하지 못했어요」, 다시 확인 가능', async () => {
    await mount(BASE)
    await answer(2)
    await resolveCall(0, { status: 'unknown' })
    await tick()
    await page.getByRole('button', { name: '이 응답의 상태 확인' }).click()
    await rejectCall(1)
    await tick()
    expect(await text()).toContain('아직도 확인하지 못했어요')
    expect(await page.getByRole('button', { name: '이 응답의 상태 확인' }).isEnabled()).toBe(true)
    expect((await calls()).map((c) => c.kind)).toEqual(['submit', 'read'])
  })

  it('readStatus 어댑터가 없으면 확인 버튼도 없다', async () => {
    await mount({ ...BASE, read: false })
    await answer(2)
    await resolveCall(0, undefined)
    await tick()
    expect(await text()).toContain('확인하지 못했어요')
    expect(await page.getByRole('button', { name: '이 응답의 상태 확인' }).count()).toBe(0)
  })
})

describe('맞지 않는 영수증 → 보류', () => {
  for (const [name, r] of [
    ['다른 attemptId', receipt({ chosen: 3, attemptId: 'att-9' })],
    ['다른 viewerContext', receipt({ chosen: 3, viewerContext: 'ctx-9' })],
    ['다른 rubricRevision', receipt({ chosen: 3 }, { rubricRevision: 'rubric-opaque-2' })],
    ['다른 chosen', receipt({ chosen: 4 })],
    ['partial 결과', receipt({ chosen: 3, result: 'partial' })],
    ['형식 아님', 'ok'],
  ] as const) {
    it(`${name} → 결과 · 해설 없이 보류 안내`, async () => {
      await mount(BASE)
      await answer(3)
      await resolveCall(0, r)
      await tick()
      const t = await text()
      expect(t).toContain('결과를 이 과제에 맞춰 확인할 수 없어요')
      expect(t).not.toMatch(/충족|닿지 않았/)
      expect(await submitBtn().isDisabled()).toBe(true)
    })
  }
})

describe('결속 교체 · 늦은 응답', () => {
  for (const [name, next] of [
    ['출처(B)', { ...BASE, item: ITEM_B }],
    ['루브릭 개정', { ...BASE, item: { ...ITEM_A, rubricRevision: 'rubric-opaque-2' } }],
    ['프롬프트 판본', { ...BASE, item: { ...ITEM_A, promptVersion: 'pv-2' } }],
    ['시도', { ...BASE, attemptId: 'att-2' }],
    ['보는 맥락', { ...BASE, viewerContext: 'ctx-2' }],
  ] as const) {
    it(`${name} 교체 → 첫 렌더에 옛 선택 · 대기 · 결과 숨김, 늦은 옛 영수증 무시`, async () => {
      await mount(BASE)
      await answer(3)
      await mount(next)
      const t = await text()
      expect(t).not.toContain('보내는 중')
      expect(await checked()).toEqual([false, false, false, false, false])
      expect(await choice(1).isEnabled()).toBe(true)
      await resolveCall(0, receipt({ chosen: 3 }))
      await tick()
      expect(await text()).not.toMatch(/충족|확인할 수 없어요|확인하지 못했어요/)
      await answer(1)
      const cs = await calls()
      expect(cs.length).toBe(2)
      expect(cs[1].req.chosen).toBe(1)
    })
  }

  it('A → B → A: 옛 A 의 늦은 성공 · 실패는 새 A 세대에 살아나지 않는다', async () => {
    await mount(BASE)
    await answer(3)
    await mount({ ...BASE, item: ITEM_B })
    await mount(BASE)
    expect(await checked()).toEqual([false, false, false, false, false])
    expect(await text()).not.toContain('보내는 중')
    await resolveCall(0, receipt({ chosen: 3 }))
    await tick()
    expect(await text()).not.toContain('충족')
    expect(await submitBtn().isDisabled()).toBe(true) // 아직 고르지 않음
    await answer(2)
    await rejectCall(0)
    await tick()
    expect(await text()).toContain('2번 응답을 보내는 중')
    await resolveCall(1, receipt({ chosen: 2, result: 'unmet' }))
    await tick()
    expect(await text()).toContain('닿지 않았어요')
  })

  it('언마운트 뒤 늦은 영수증 · 던짐은 무시(오류 없음)', async () => {
    await mount(BASE)
    await answer(3)
    await page.evaluate(() => (window as unknown as W).__unmount())
    await resolveCall(0, receipt({ chosen: 3 }))
    await tick()
    await mount(BASE)
    await answer(4)
    await page.evaluate(() => (window as unknown as W).__unmount())
    await rejectCall(1)
    await tick()
    expect((await calls()).length).toBe(2)
  })
})

describe('F01 — 동기 throw 도 미확정으로', () => {
  it('submit 이 동기로 던지면 대기에 갇히지 않고 첫 응답 유지 · 미확정 · 같은 시도 상태 확인', async () => {
    await mount({ ...BASE, syncThrow: 'submit' })
    await answer(4)
    expect(await text()).not.toContain('보내는 중')
    expect(await text()).toContain('4번 응답이 처리됐는지 확인하지 못했어요')
    expect(await checked()).toEqual([false, false, false, true, false])
    expect(await submitBtn().isDisabled()).toBe(true)
    await page.getByRole('button', { name: '이 응답의 상태 확인' }).click()
    await tick()
    const cs = await calls()
    expect(cs.map((c) => c.kind)).toEqual(['submit', 'read'])
    expect(cs[1].req).toEqual(cs[0].req)
    await resolveCall(1, receipt({ chosen: 4 }))
    await tick()
    expect(await text()).toContain('이 문항의 기준을 충족했어요')
  })

  it('readStatus 가 동기로 던지면 reading 이 풀리고 다시 확인할 수 있다', async () => {
    await mount({ ...BASE, syncThrow: 'read' })
    await answer(2)
    await rejectCall(0)
    await tick()
    await page.getByRole('button', { name: '이 응답의 상태 확인' }).click()
    await tick()
    expect(await text()).toContain('아직도 확인하지 못했어요')
    const again = page.getByRole('button', { name: '이 응답의 상태 확인' })
    expect(await again.isEnabled()).toBe(true)
    expect(await again.getAttribute('aria-busy')).toBeNull()
    await again.click()
    await tick()
    expect((await calls()).map((c) => c.kind)).toEqual(['submit', 'read', 'read'])
  })
})

describe('F02 — 붙잡힌 옛 핸들러는 진입에서 막힌다', () => {
  const keep = (label: string) => page.evaluate((l) => (window as unknown as { __keep: (s: string) => void }).__keep(l), label)
  const callKept = () => page.evaluate(() => (window as unknown as { __callKept: () => void }).__callKept())

  for (const [name, next] of [
    ['A→B 출처 교체', { ...BASE, item: ITEM_B }],
    ['A→시도 교체', { ...BASE, attemptId: 'att-2' }],
    ['A→보는 맥락 교체', { ...BASE, viewerContext: 'ctx-2' }],
    ['A→hold', { ...BASE, eligibility: 'hold' }],
    ['A→unknown 적격', { ...BASE, eligibility: 'unknown' }],
    ['A→연결 안 됨', { ...BASE, routed: false }],
    ['A→언마운트', null],
  ] as const) {
    it(`제출 핸들러: ${name} 뒤 호출 → 어댑터 0 · 상태 변화 0`, async () => {
      await mount(BASE)
      await choice(3).click()
      await keep('제출')
      if (next) await mount(next)
      else await page.evaluate(() => (window as unknown as W).__unmount())
      const before = next ? await text() : ''
      await callKept()
      await tick()
      expect(await calls()).toEqual([])
      if (next) expect(await text()).toBe(before)
    })
  }

  for (const [name, next] of [
    ['A→B 출처 교체', { ...BASE, item: ITEM_B }],
    ['A→hold', { ...BASE, eligibility: 'hold' }],
    ['A→연결 안 됨', { ...BASE, routed: false }],
    ['A→언마운트', null],
  ] as const) {
    it(`상태 확인 핸들러: ${name} 뒤 호출 → readStatus 0`, async () => {
      await mount(BASE)
      await answer(3)
      await rejectCall(0)
      await tick()
      await keep('이 응답의 상태 확인')
      if (next) await mount(next)
      else await page.evaluate(() => (window as unknown as W).__unmount())
      await callKept()
      await tick()
      expect((await calls()).map((c) => c.kind)).toEqual(['submit'])
    })
  }
})

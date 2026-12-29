// @vitest-environment happy-dom
// apps/web/src/components/csat/bundle/__tests__/all-flows.test.tsx
//
// 묶음 전부 · 단독 문항 전부를 **실제 자료**로 시작부터 마침까지 넘겨 본다.
// 서버 라우트가 부르는 함수(bundles/load.ts)를 그대로 써서 응답을 만든다 — 자료 모양이 화면과 어긋나 중간에 멈추는 문항을 잡는다.
// 문항 797개를 다 돌리면 4분쯤 걸려 평소에는 유형마다 두 문항만 돈다. 자료나 화면을 크게 고쳤으면 `CSAT_ALL_FLOWS=1` 로 전부 돌린다.
// 길은 둘: 강의와 같이 가는 길(guided) · 오답을 골라 대조하는 길(wrong). 문항마다 고르는 오답 번호를 돌려 가며 쓴다.
import { act, type ReactElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))
vi.mock('@/lib/analytics/client', () => ({ track: vi.fn() }))
vi.mock('@/lib/csat/session/store', () => ({
  updateDissectionRecord: async (fn: (r: { formulas: unknown[]; updatedAt: number }) => unknown) => ({ record: fn({ formulas: [], updatedAt: 0 }), saved: true }),
}))
vi.mock('@/components/csat/theater/ItemPaper', () => ({ warmExamPaper: async () => true, ItemPaper: () => null }))

import { bundleItemOf, BUNDLE_IDS, contrastRevealOf, getBundle, getBundleLecture, gradeTask, itemRevealOf, pickFragment, publicBundleOf } from '@/lib/csat/bundles/load'
import type { BundleDef, FragmentKind } from '@/lib/csat/bundles/model'
import { itemFlowDef, itemFlowId, itemFlowIds } from '@/lib/csat/items/flow'
import type { TtsAdapter } from '@/lib/csat/lecture/tts'
import { getGateLecture } from '@/lib/csat/method/gate-lectures'
import { lureBundleOf } from '@/lib/csat/method/reveal-ledger'

import { BundleFlow } from '../BundleFlow'
import { ItemFlow } from '../ItemFlow'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

type Mode = 'guided' | 'wrong'
const defOf = (id: string): BundleDef => (getBundle(id) ?? itemFlowDef(id))!

/** 정답 번호 — 자료에 따로 없다. 오답 강의가 없는 번호가 정답이다(전이 문항은 오답 자리 자료로) */
function answerOf(def: BundleDef, itemId: string): number {
  const lures = Object.keys(getBundleLecture(def.id)?.items[itemId]?.lures ?? def.itemNotes[itemId]?.lureHow ?? {}).map(Number)
  const left = [1, 2, 3, 4, 5].filter((n) => !lures.includes(n))
  return left[0] ?? 1
}

const json = (b: object, status = 200) => new Response(JSON.stringify(b), { status, headers: { 'content-type': 'application/json' } })
function serve(def: BundleDef, url: string, init?: RequestInit): Response {
  const u = new URL(url, 'http://x')
  const body = init?.body ? (JSON.parse(String(init.body)) as Record<string, unknown>) : {}
  const q = u.searchParams
  if (u.pathname.endsWith('/task')) return json({ ok: true, ...gradeTask(def, Number(body.pick)) })
  const m = /\/api\/csat\/item\/([^/]+)\/(\w+)/.exec(u.pathname)
  if (m) {
    const ref = bundleItemOf(def, m[1]!)
    if (!ref) return json({}, 404)
    const answer = answerOf(def, ref.id)
    const evidence = def.itemNotes[ref.id]?.evidence ?? []
    const reveal = { gate: { answer, evidence, selection: null, transform_note: null }, blocks: [] }
    if (m[2] === 'reveal') return json({ ok: true, outcome: 'applied' })
    if (m[2] === 'judgment') return json({ ok: true, reveal })
    if (m[2] === 'answer') return json({ ok: true, stored: true, isCorrect: body.choice === answer, choice: body.choice, evidenceSentence: body.evidenceSentence, evidenceMatch: evidence.includes(Number(body.evidenceSentence)), reveal })
  }
  const ref = bundleItemOf(def, q.get('item') ?? '')
  if (u.pathname.endsWith('/reveal')) return q.get('part') === 'contrast' ? json({ ok: true, contrast: contrastRevealOf(def) }) : json({ ok: true, reveal: { ...itemRevealOf(def, ref!.id), ledger: lureBundleOf(def.typeId) } })
  if (u.pathname.endsWith('/lecture')) {
    const f = pickFragment(getBundleLecture(def.id)!, { kind: q.get('kind') as FragmentKind, itemId: ref?.id ?? null, choice: q.get('choice') ? Number(q.get('choice')) : null, size: q.get('size') as 'long' | 'short' | null, reveal: true })
    return f ? json({ ok: true, fragment: f }) : json({}, 404)
  }
  return json({}, 404)
}

const instant = async (): Promise<TtsAdapter> => ({
  kind: 'silent', leadMs: 0,
  speak: async () => ({ completed: true, cancelled: false, errors: [], spoken: 1, planned: 1 }),
  pause() {}, resume() {}, cancel() {}, setRate() {},
})

let root: Root | null = null
let host: HTMLDivElement
let errors: string[]
beforeEach(() => {
  errors = []
  vi.spyOn(console, 'error').mockImplementation((...a: unknown[]) => void errors.push(a.map(String).join(' ').slice(0, 300)))
})
afterEach(() => {
  act(() => root?.unmount())
  host?.remove()
  root = null
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

const q = (id: string) => host.querySelector<HTMLButtonElement>(`[data-testid="${id}"]`)
const all = (prefix: string) => [...host.querySelectorAll<HTMLButtonElement>(`[data-testid^="${prefix}"]`)].filter((b) => !b.disabled)
const live = (id: string) => { const b = q(id); return b && !b.disabled ? b : null }

/** 채울 조각 — 미끼 하나를 먼저 눌러 보고(되돌아오는 설명도 그려진다) 빈칸 차례대로 */
function piece(def: BundleDef, once: (b: HTMLButtonElement | null | undefined, key: string) => HTMLButtonElement | null): HTMLButtonElement | null {
  const open = all('bundle-take-piece-')
  if (!open.length) return null
  const fill = lureBundleOf(def.typeId)?.takeaway?.fill
  const of = (t: string) => open.find((b) => b.dataset.testid === `bundle-take-piece-${t}`)
  const at = `${q('bundle-item-1') ? 1 : 0}${q('bundle-recall') ? 'r' : ''}`
  for (const d of fill?.decoys ?? []) { const b = once(of(d.text), `decoy${at}`); if (b) return b }
  for (const h of fill?.holes ?? []) { const b = once(of(h), `hole${at}${h}`); if (b) return b }
  return null
}

/** 지금 누를 단추 하나 — 앞선 것이 우선 */
function next(def: BundleDef, mode: Mode, wrongAt: number, seen: Set<string>): HTMLButtonElement | null {
  const once = (b: HTMLButtonElement | null | undefined, key = b?.dataset.testid ?? '') => {
    if (!b || seen.has(key)) return null
    seen.add(key)
    return b
  }
  const submit = q('judge-submit')
  if (submit) {
    if (mode === 'guided' && live('bundle-recommend-guided')) return q('bundle-recommend-guided')
    if (submit.disabled) {
      const itemIdx = host.querySelector('[data-testid^="bundle-item-"]')?.getAttribute('data-testid')?.slice(12)
      const ref = q('bundle-transfer') ? def.items.find((x) => x.role === 'transfer')! : def.items[Number(itemIdx ?? 0)]!
      const a = answerOf(def, ref.id)
      const pool = [1, 2, 3, 4, 5].filter((n) => n !== a)
      const pick = mode === 'wrong' && !q('bundle-transfer') ? pool[wrongAt % 4]! : a
      const c = q(`judge-choice-${pick}`)
      if (c && c.getAttribute('aria-checked') !== 'true') return c
      return all('judge-sentence-')[0] ?? null
    }
    return submit
  }
  return (
    once(live('type-gate-skip')) ??
    live('ledger-skip') ??
    (mode === 'guided' ? live('bundle-recommend-guided') : null) ??
    (all('bundle-task-').length === def.task.options.length && !q('bundle-task-feedback') ? all('bundle-task-')[0]! : null) ??
    live('bundle-start') ?? live('bundle-no-paper-go') ??
    live('bundle-lecture-continue') ??
    (q('bundle-lecture-pause') ? all('bundle-lecture-pause-opt-')[0] ?? all('bundle-lecture-pause-map-s')[0] ?? null : null) ??
    once(live('bundle-lecture-start'), `lec${host.querySelector('[data-testid^="bundle-item-"]')?.getAttribute('data-testid')}${q('bundle-contrast-reveal') ? 'r' : ''}${q('bundle-overlay') ? 'o' : ''}`) ??
    live('bundle-lecture-skip') ??
    live('bundle-scene-answer') ??
    (q('bundle-contrast-ask') ? once(all('bundle-contrast-map-s')[0], `spot${q('bundle-item-1') ? 1 : 0}`) : null) ??
    once(live('bundle-scene-others'), `others${q('bundle-item-1') ? 1 : 0}`) ??
    all('bundle-lure-other-').find((b) => b.getAttribute('aria-expanded') !== 'true' && !seen.has(b.dataset.testid! + (q('bundle-item-1') ? 1 : 0)) && seen.add(b.dataset.testid! + (q('bundle-item-1') ? 1 : 0))) ??
piece(def, once) ??
    live('bundle-recall-go') ?? live('bundle-take-save') ?? live('bundle-take-next') ??
    live('bundle-overlay-go') ?? live('bundle-criterion-save') ?? live('bundle-to-transfer') ??
    live('bundle-finish-go') ?? live('bundle-next')
  )
}

async function walk(def: BundleDef, el: ReactElement, mode: Mode, wrongAt: number, goal: string) {
  vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => serve(def, url, init)))
  host = document.createElement('div')
  document.body.appendChild(host)
  root = createRoot(host)
  await act(async () => root!.render(el))
  const seen = new Set<string>()
  const trail: string[] = []
  let idle = 0
  for (let i = 0; i < 400 && !q(goal); i++) {
    const text = host.textContent ?? ''
    const leak = /undefined|\bNaN\b|\[object|(?<!\d)0개 자리/.exec(text)
    if (leak) throw new Error(`빈 값이 샜다: …${text.slice(Math.max(0, leak.index - 60), leak.index + 40)}… (${trail.slice(-3).join(' → ')})`)
    // 장면이 바뀌면 그 장면의 「한 번만」 표시를 지운다
    if (!all('bundle-take-piece-').length) for (const k of [...seen]) if (/^(hole|decoy)/.test(k)) seen.delete(k)
    const b = next(def, mode, wrongAt, seen)
    if (b) { trail.push(b.dataset.testid!); idle = 0 } else if (++idle > 60) break
    await act(async () => { b?.click(); await new Promise((r) => setTimeout(r, idle > 5 ? 10 : 0)) })
  }
  expect(errors, trail.slice(-4).join(' → ')).toEqual([])
  if (!q(goal)) throw new Error(`마침에 닿지 못함 — ${trail.slice(-6).join(' → ')} | ${[...host.querySelectorAll('button')].map((b) => b.dataset.testid + (b.disabled ? '(잠김)' : '')).slice(-14).join(', ')} | ${(host.textContent ?? '').slice(-160)}`)
  return trail
}
const info = (def: BundleDef) => Object.fromEntries(def.items.map((x) => [x.id, { label: x.id, analysisVersion: x.analysisVersion, sentences: Array.from({ length: 45 }, () => 60), judgeable: true }]))

describe('묶음 전부 — 시작부터 마침까지', () => {
  it.each(BUNDLE_IDS.flatMap((id) => [[id, 'guided'], [id, 'wrong']] as [string, Mode][]))('%s · %s', async (id, mode) => {
    const def = defOf(id)
    const trail = await walk(def, <BundleFlow bundle={publicBundleOf(def, info(def), '유형')} signedIn makeAdapter={instant} paperCatalog={null} gateLecture={getGateLecture(def.typeId)} />, mode, BUNDLE_IDS.indexOf(id), 'bundle-finish')
    expect(trail).toContain('bundle-overlay-go')
  })
})

describe('단독 문항 — 판단부터 마침까지', () => {
  const perType = new Map<string, number>()
  const ids = itemFlowIds().filter((id) => {
    const t = defOf(itemFlowId(id)).typeId
    perType.set(t, (perType.get(t) ?? 0) + 1)
    return process.env.CSAT_ALL_FLOWS === '1' || perType.get(t)! <= 2
  })
  it.each(ids.map((id, i) => [id, i] as const))('%s', async (id, i) => {
    const def = defOf(itemFlowId(id))
    await walk(def, <ItemFlow flow={publicBundleOf(def, info(def), '유형')} fullHref="#" makeAdapter={instant} gateLecture={getGateLecture(def.typeId)} />, i % 2 ? 'guided' : 'wrong', i >> 1, 'item-flow-finish')
  })
})

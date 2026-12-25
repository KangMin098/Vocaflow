// @vitest-environment happy-dom
// apps/web/src/components/csat/imprint/__tests__/TypeGate.test.tsx
//
// 유형 관문(seq 12 A2) — 판단 전 원장 조각의 essence · method.say 만 그린다(오답 갈래 · 통념 · 한 줄 0) ·
// 끝은 손 한 번 · 건너뛰기 언제나 · 한 번 보면 이 기기에서 한 줄 띠로 접힘 · 모션 줄이기면 끝 상태를 바로.
import { act, type ReactNode } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const tracked: { name: string; props: Record<string, unknown> }[] = []
vi.mock('@/lib/analytics/client', () => ({ track: (e: { name: string; props: Record<string, unknown> }) => tracked.push(e) }))

import criteriaJson from '@/lib/csat/method/ledger/criteria.json'
import { rootOf } from '@/lib/csat/imprint/roots'
import { getCriteria, criteriaSliceOf } from '@/lib/csat/method/ledger'
import { defaultStepOrder, sliceOfCriteria } from '@/lib/csat/method/ledger-core'

import { GATE_LECTURE_TYPE_IDS, getGateLecture } from '@/lib/csat/method/gate-lectures'

import { gateSeen, holdOf, TYPE_GATE_BEAT_MS, TYPE_GATE_END, TypeGate } from '../TypeGate'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

let host: HTMLElement | null = null
let root: Root | null = null
const q = (id: string) => host!.querySelector<HTMLElement>(`[data-testid="${id}"]`)
const click = async (id: string) => {
  const el = q(id)
  expect(el, id).not.toBeNull()
  await act(async () => { el!.click() })
}
function mount(node: ReactNode) {
  host = document.createElement('div')
  document.body.appendChild(host)
  root = createRoot(host)
  act(() => root!.render(node))
}
function setReduced(on: boolean) {
  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    writable: true,
    value: (query: string) => ({ matches: on && query.includes('reduce'), media: query, addEventListener: () => {}, removeEventListener: () => {}, addListener: () => {}, removeListener: () => {}, onchange: null, dispatchEvent: () => false }),
  })
}
/** 판단 뒤에만 열리는 원장 글자 — 오답 갈래 이름 · 오답 물음 · 통념 · 한 줄 */
function afterJudgeTexts(typeId: string): string[] {
  const c = getCriteria(typeId)!
  const raw = (criteriaJson as unknown as { types: Record<string, { takeaway?: Record<string, unknown> }> }).types[typeId]
  const tk = raw.takeaway ?? {}
  return [
    ...c.lure_questions.flatMap((x) => [x.ask, x.group ?? '']),
    ...c.myths.map((m) => m.myth),
    ...['line', 'but', 'ask'].map((k) => (typeof tk[k] === 'string' ? (tk[k] as string) : '')),
  ].filter((x) => x.length >= 4)
}

beforeEach(() => {
  tracked.length = 0
  localStorage.clear()
  setReduced(false)
})
afterEach(() => {
  act(() => root?.unmount())
  host?.remove()
  host = null
  root = null
  vi.useRealTimers()
})

describe('판단 전 조각 — essence 를 싣는다', () => {
  it('sliceOfCriteria 는 essence · 들머리 · 걸음만 — 오답 물음 · 통념 · 조건 · 한 줄 칸이 없다', () => {
    const slice = criteriaSliceOf('R-BLANK')!
    expect(slice.essence).toBe(getCriteria('R-BLANK')!.essence)
    expect(Object.keys(slice).sort()).toEqual(['branches', 'entry', 'essence', 'method', 'otherwise', 'provisional', 'typeId'])
    const body = JSON.stringify(slice)
    for (const t of afterJudgeTexts('R-BLANK')) expect(body, t).not.toContain(t)
    expect(sliceOfCriteria(null)).toBeNull()
  })
  it('기본 걸음 차례 — otherwise 순번, 없으면 method 차례', () => {
    expect(defaultStepOrder({ otherwise: [1, 4, 2], method: [{ step: 'a' }, { step: 'b' }, { step: 'c' }, { step: 'd' }, { step: 'e' }] })).toEqual([1, 4, 2])
    expect(defaultStepOrder({ otherwise: [], method: [{ step: 'a' }, { step: 'b' }] })).toEqual([0, 1])
    expect(defaultStepOrder({ otherwise: [9], method: [{ step: 'a' }] })).toEqual([0])
  })
})

describe('유형 관문', () => {
  // 뿌리마다 한 유형 — 장면 변주 넷
  it.each([['R-BLANK', 'R1'], ['R-VOCAB', 'R2'], ['R-ORDER', 'R3'], ['R-NOTICE', 'R4']])('%s(%s) — 재생하면 박자대로 가고 끝 자막은 원장 essence 그대로 · 걸음 조각은 say', async (typeId, rootId) => {
    vi.useFakeTimers()
    const slice = criteriaSliceOf(typeId)!
    mount(<TypeGate typeId={typeId} criteria={slice} />)
    expect(q('type-gate')!.getAttribute('data-root')).toBe(rootId)
    expect(q(`type-gate-scene-${rootId}`)).not.toBeNull()
    expect(q('type-gate-go')).toBeNull()
    await click('type-gate-play')
    for (const ms of TYPE_GATE_BEAT_MS.slice(0, TYPE_GATE_END)) await act(async () => { vi.advanceTimersByTime(ms) })
    expect(q('type-gate')!.getAttribute('data-beat')).toBe(String(TYPE_GATE_END))
    expect(q('type-gate-caption')!.textContent).toContain(slice.essence)
    const order = defaultStepOrder(slice)
    order.forEach((m, k) => expect(q(`type-gate-step-${k}`)!.textContent).toBe(`${k + 1} ${slice.method[m].say}`))
    expect(q('type-gate-lock')!.textContent).toBe('오답이 만들어지는 법 · 가져갈 한 줄은 내가 먼저 판단한 뒤에 열려요')
    // 판단 전 화면 — 오답 갈래 · 통념 · 한 줄 글자 0
    const text = host!.textContent ?? ''
    for (const t of afterJudgeTexts(typeId)) expect(text, t).not.toContain(t)
    // 끝까지 보면 본 것으로 기록되고, 손 한 번으로 닫는다(재생만으로 끝나지 않는다)
    expect(gateSeen(typeId)).toBe(true)
    expect(tracked.map((e) => e.props.act)).toEqual(['shown', 'ended'])
    const onAct = vi.fn()
    act(() => root!.render(<TypeGate typeId={typeId} criteria={slice} onAct={onAct} />))
    await click('type-gate-go')
    expect(onAct).toHaveBeenCalledOnce()
    expect(q('type-gate')).toBeNull()
    expect(q('type-gate-band')).not.toBeNull()
    expect(tracked.at(-1)!.props).toEqual({ part: 'gate', act: 'done', root: rootId })
  })

  it('건너뛰기는 재생 중에도 있고 — 누르면 접히고 기억된다 · 다음 진입은 한 줄 띠 · 다시 보기로 다시 연다', async () => {
    vi.useFakeTimers()
    const slice = criteriaSliceOf('R-BLANK')!
    mount(<TypeGate typeId="R-BLANK" criteria={slice} />)
    await click('type-gate-play')
    await act(async () => { vi.advanceTimersByTime(TYPE_GATE_BEAT_MS[0]) })
    expect(q('type-gate-skip')).not.toBeNull()
    await click('type-gate-skip')
    expect(q('type-gate')).toBeNull()
    expect(gateSeen('R-BLANK')).toBe(true)
    expect(tracked.at(-1)!.props.act).toBe('skipped')
    // 다시 들어오면 띠 — 아이콘 + 유형 이름 + 다시 보기
    act(() => root!.unmount())
    host!.remove()
    mount(<TypeGate typeId="R-BLANK" criteria={slice} />)
    expect(q('type-gate')).toBeNull()
    const band = q('type-gate-band')!
    expect(band.textContent).toContain('빈칸 추론')
    expect(band.querySelector('[data-testid="root-glyph-R1"]')).not.toBeNull()
    await click('type-gate-replay')
    expect(q('type-gate')).not.toBeNull()
    expect(tracked.at(-1)!.props.act).toBe('replay')
    // 다른 유형은 아직 처음
    expect(gateSeen('R-VOCAB')).toBe(false)
  })

  it('저장소가 막혀도 관문은 열리고 닫힌다', async () => {
    const get = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('blocked') })
    const set = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('blocked') })
    mount(<TypeGate typeId="R-ORDER" criteria={criteriaSliceOf('R-ORDER')} />)
    expect(q('type-gate')).not.toBeNull()
    await click('type-gate-skip')
    expect(q('type-gate-band')).not.toBeNull()
    get.mockRestore()
    set.mockRestore()
  })

  it('모션 줄이기 — 펼치자마자 끝 상태(essence 자막 · 걸음 · 손 단추)', async () => {
    setReduced(true)
    const slice = criteriaSliceOf('R-NOTICE')!
    mount(<TypeGate typeId="R-NOTICE" criteria={slice} />)
    expect(q('type-gate')!.getAttribute('data-beat')).toBe(String(TYPE_GATE_END))
    expect(q('type-gate-caption')!.textContent).toContain(slice.essence)
    expect(q('type-gate-walk')!.getAttribute('data-wait')).toBe('false')
    expect(q('type-gate-go')).not.toBeNull()
  })

  it('원장 조각이 없거나 뿌리를 모르는 유형이면 그리지 않는다', () => {
    mount(<TypeGate typeId="R-BLANK" criteria={null} />)
    expect(host!.innerHTML).toBe('')
    act(() => root!.render(<TypeGate typeId="L-UNKNOWN" criteria={criteriaSliceOf('R-BLANK')} />))
    expect(host!.innerHTML).toBe('')
  })
})

describe('유형 관문 — 강의', () => {
  const flat = (x: string) => x.replace(/\s+/g, '')
  const types = Object.keys((criteriaJson as { types: Record<string, unknown> }).types)

  it('원장의 모든 유형에 대본이 있고 뿌리가 원장과 같다 · 만드는 법 한 문장이 둘째 자리에 있고 · 판단 뒤 글자는 없다', () => {
    expect([...GATE_LECTURE_TYPE_IDS].sort()).toEqual([...types].sort())
    for (const id of types) {
      const l = getGateLecture(id)!
      expect(l.cues.map((c) => c.t), id).toEqual(['myth', 'made', 'walk', 'judge'])
      expect(l.root, id).toBe(rootOf(id))
      expect(l.cues[1].s[1], id).toMatch(/^출제자는 .*만(든다|들어요)\.$/)
      const said = flat([...l.cues.flatMap((c) => c.s), l.pause.prompt, ...l.pause.options].join(' '))
      const line = (criteriaJson as unknown as { types: Record<string, { takeaway?: { line?: string } }> }).types[id].takeaway?.line
      if (line) expect(said.includes(flat(line)), id).toBe(false)
    }
  })

  it('자막이 강의 말로 가고 · 끝에서 되물어 · 틀리면 만드는 법을 다시 보이고 · 맞아야 「이 손으로 풀기」가 열린다', async () => {
    vi.useFakeTimers()
    const slice = criteriaSliceOf('R-BLANK')!
    const l = getGateLecture('R-BLANK')!
    mount(<TypeGate typeId="R-BLANK" criteria={slice} lecture={l} />)
    const cap = () => q('type-gate-caption')!.textContent!
    await click('type-gate-play')
    expect(cap()).toContain(l.cues[0].s[1])
    await act(async () => { vi.advanceTimersByTime(20_000) })
    expect(q('type-gate')!.getAttribute('data-beat')).toBe('1')
    await act(async () => { vi.advanceTimersByTime(20_000) })
    expect(cap()).toContain(slice.essence)
    await act(async () => { vi.advanceTimersByTime(20_000) })
    expect(cap()).toContain(l.cues[2].s[0])
    expect(q('type-gate-go')).toBeNull()
    await click(`type-gate-option-${1 - l.pause.accept}`)
    expect(q('type-gate-ask')!.textContent).toContain(`만드는 장면을 한 번 더 볼게요. ${slice.essence}`)
    expect(q('type-gate-go')).toBeNull()
    await click(`type-gate-option-${l.pause.accept}`)
    expect(cap()).toContain(l.cues[3].s[0])
    await click('type-gate-go')
    expect(q('type-gate-band')).not.toBeNull()
  })

  it('자막은 읽을 만큼 머문다 — 원래 박자보다 짧아지지 않고 소리로 들으면 더 길다', () => {
    expect(holdOf(0, '짧다', false)).toBe(TYPE_GATE_BEAT_MS[0])
    expect(holdOf(0, '가'.repeat(100), false)).toBe(9_600)
    expect(holdOf(0, '가'.repeat(100), true)).toBe(16_600)
  })

  it('모션 줄이기 — 끝 상태에서도 되묻기를 거친다', async () => {
    setReduced(true)
    mount(<TypeGate typeId="R-ORDER" criteria={criteriaSliceOf('R-ORDER')} lecture={getGateLecture('R-ORDER')} />)
    expect(q('type-gate')!.getAttribute('data-beat')).toBe(String(TYPE_GATE_END))
    expect(q('type-gate-ask')).not.toBeNull()
    expect(q('type-gate-skip')).not.toBeNull()
  })
})

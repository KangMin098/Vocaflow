// @vitest-environment happy-dom
// apps/web/src/components/csat/theater/__tests__/LedgerProcess.test.tsx
//
// PROCESS_V2 판단 전 걸음 — 들머리 갈래 → 걸음 짚기(차례로) → 선지 열림 · 건너뜀 기록 · 비계 받은 시도 미산입 · 키보드.
import { act, type ReactNode } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type { TypeCriteria } from '@/lib/csat/method/ledger'

const tracked: { name: string; props: Record<string, unknown> }[] = []
vi.mock('@/lib/analytics/client', () => ({ track: (e: { name: string; props: Record<string, unknown> }) => tracked.push(e) }))

import { LedgerProcess } from '../LedgerProcess'

const C: TypeCriteria = {
  typeId: 'R-TEST', essence: '본질', entry: '빈칸 문장을 보고 받을 성분을 정한다.',
  method: [{ step: '대조 말을 보고 방향을 정한다.', say: '방향부터' }, { step: '같은 뜻 문장을 찾아 맞댄다.', say: '같은 뜻 문장 찾기' }, { step: '축 문장을 잡는다.', say: '중심 문장 잡기' }],
  conditions: [], lure_questions: [], myths: [],
  branches: [{ ask: '맞섬 표지가 있는가?', then: [0, 1] }],
  otherwise: [2],
  provisional: false,
}

let host: HTMLElement | null = null
let root: Root | null = null
const q = (id: string) => host!.querySelector<HTMLElement>(`[data-testid="${id}"]`)
const click = async (id: string) => {
  const el = q(id)!
  expect(el, id).not.toBeNull()
  await act(async () => { el.click() })
}
const key = async (el: HTMLElement, k: string) => {
  await act(async () => { el.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true })) })
}

function mount(node: ReactNode) {
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  host = document.createElement('div')
  document.body.appendChild(host)
  root = createRoot(host)
  act(() => root!.render(node))
}

beforeEach(() => { tracked.length = 0 })
afterEach(() => {
  act(() => root?.unmount())
  host?.remove()
  host = null
  root = null
})

const Options = () => <button type="button" data-testid="opt-1">①</button>

describe('LedgerProcess — full(공부 문항)', () => {
  it('들머리 → 걸음이 하나씩 나타나고, 걸음을 마치면 선지가 열린다', async () => {
    const scaffold = vi.fn()
    mount(<LedgerProcess criteria={C} sentences={[10, 20, 30]} mode="full" onScaffold={scaffold}><Options /></LedgerProcess>)
    // 첫 화면: 원장 들머리 한 줄 + 갈래 물음 · 선지는 잠김(숨기지 않고 이유 + 건너뛰기)
    expect(q('ledger-entry')!.textContent).toBe(C.entry)
    expect(q('ledger-branch-0')!.textContent).toContain('맞섬 표지가 있는가?')
    expect(q('ledger-step-0')).toBeNull()
    expect(q('opt-1')).toBeNull()
    expect(q('ledger-locked')!.getAttribute('aria-disabled')).toBe('true')
    expect(q('ledger-skip')).not.toBeNull()
    expect(scaffold).toHaveBeenLastCalledWith(true)
    expect(q('ledger-process')!.dataset.counted).toBe('false')

    await click('ledger-branch-0-yes')
    expect(q('ledger-step-0')!.textContent).toContain(C.method[0].step)
    // 제목은 말하는 꼴(say), 긴 step 은 설명
    expect(q('ledger-step-0')!.querySelector('h3')!.textContent).toBe(`1/2 걸음 · ${C.method[0].say}`)
    expect(q('ledger-step-0')!.querySelector('p')!.textContent).toBe(C.method[0].step)
    expect(q('ledger-step-1')).toBeNull()
    // 짚기 전에는 넘길 수 없다 · 짚은 뒤에도 맞음/틀림 표시 없음
    expect((q('ledger-next') as HTMLButtonElement).disabled).toBe(true)
    // 단추는 「n번째 문장」 을 보이게 쓰고(원문 글자 없음 · D15), 원문을 어디서 보는지 한 줄이 위에 있다
    expect(q('ledger-pick-1')!.textContent).toBe('2번째 문장')
    expect(q('ledger-pick-pointer')!.textContent).toContain('문제지 곁판')
    await click('ledger-pick-1')
    expect(q('ledger-pick-1')!.getAttribute('aria-pressed')).toBe('true')
    expect(host!.textContent).not.toMatch(/정답|틀렸|맞았|점수|%/)
    await click('ledger-next')
    expect(q('ledger-step-0-picked')!.textContent).toContain('2번째')
    expect(q('ledger-step-1')!.textContent).toContain(C.method[1].step)
    expect(q('ledger-next')!.textContent).toBe('선지 열기')
    await click('ledger-pick-2')
    await click('ledger-next')
    expect(q('opt-1')).not.toBeNull()
    expect(q('ledger-locked')).toBeNull()
    expect(tracked.map((e) => e.props.action)).toEqual(['entry', 'pick', 'next', 'pick', 'next', 'open'])
    // D3 — 숫자 · 불리언 · 닫힌 열거형만
    for (const e of tracked) {
      expect(e.name).toBe('csat_process_step')
      for (const v of Object.values(e.props)) expect(['number', 'boolean', 'string']).toContain(typeof v)
      expect(['yes', 'no', 'none']).toContain(e.props.answer)
      expect(e.props.counted).toBe(false)
    }
  })

  it('「아니요」면 otherwise 걸음을 따른다', async () => {
    mount(<LedgerProcess criteria={C} sentences={[10, 20]} mode="full"><Options /></LedgerProcess>)
    await click('ledger-branch-0-no')
    expect(q('ledger-step-0')!.textContent).toContain(C.method[2].step)
    expect(q('ledger-next')!.textContent).toBe('선지 열기')
  })

  it('건너뛰기 — 언제든 선지로 가고 기록된다(걸음은 이미 받았으므로 미산입)', async () => {
    const scaffold = vi.fn()
    mount(<LedgerProcess criteria={C} sentences={[10, 20]} mode="full" onScaffold={scaffold}><Options /></LedgerProcess>)
    await click('ledger-skip')
    expect(q('opt-1')).not.toBeNull()
    expect(tracked).toEqual([{ name: 'csat_process_step', props: { action: 'skip', step: -1, total: 0, answer: 'none', mode: 'full', counted: false } }])
    expect(scaffold).toHaveBeenLastCalledWith(true)
  })

  it('키보드 — 갈래는 라디오 묶음(화살표) · 걸음이 바뀌면 초점이 새 걸음 제목으로 · 짚기는 aria-pressed 단추', async () => {
    mount(<LedgerProcess criteria={C} sentences={[10, 20]} mode="full"><Options /></LedgerProcess>)
    const yes = q('ledger-branch-0-yes')!
    const group = yes.closest('[role="radiogroup"]')!
    expect([...group.querySelectorAll('[role="radio"]')].filter((r) => (r as HTMLElement).tabIndex === 0)).toHaveLength(1)
    yes.focus()
    await key(yes, 'ArrowRight')
    expect(q('ledger-branch-0-no')!.getAttribute('aria-checked')).toBe('true')
    // 「아니요」 → otherwise 걸음 — 초점이 새 걸음 제목(h3 tabIndex=-1)으로
    const head = q('ledger-step-0')!.querySelector('h3')!
    expect(head.tabIndex).toBe(-1)
    expect(document.activeElement).toBe(head)
    expect(q('ledger-live')!.getAttribute('aria-live')).toBe('polite')
    expect(q('ledger-live')!.textContent).toBe(`1/1 걸음 — ${C.method[2].step}`)
    const pick = q('ledger-pick-0') as HTMLButtonElement
    expect(pick.tagName).toBe('BUTTON')
    expect(pick.getAttribute('aria-pressed')).toBe('false')
    await click('ledger-pick-0')
    await click('ledger-next')
    // 선지가 열리면 초점은 선지 칸으로
    expect(document.activeElement).toBe(q('ledger-options'))
  })

  it('문제지 누름(tap)은 걸음 중에 그 걸음의 짚기가 된다', async () => {
    const active = vi.fn()
    mount(<LedgerProcess criteria={C} sentences={[10, 20]} mode="full" onActive={active} tap={null}><Options /></LedgerProcess>)
    expect(active).toHaveBeenLastCalledWith(true)
    await click('ledger-branch-0-no')
    act(() => root!.render(<LedgerProcess criteria={C} sentences={[10, 20]} mode="full" onActive={active} tap={{ n: 1, seq: 1 }}><Options /></LedgerProcess>))
    expect(q('ledger-pick-1')!.getAttribute('aria-pressed')).toBe('true')
  })
})

describe('LedgerProcess — 짚기 단추 키보드', () => {
  it('문장 단추 묶음은 Tab 한 자리 · 화살표로 옮기고 · 단추에서 짚는다(최대 둘)', async () => {
    mount(<LedgerProcess criteria={C} sentences={[10, 20, 30]} mode="full"><Options /></LedgerProcess>)
    await click('ledger-branch-0-yes')
    const tabs = () => [0, 1, 2].map((i) => q(`ledger-pick-${i}`)!.tabIndex)
    expect(tabs()).toEqual([0, -1, -1])
    const group = q('ledger-picks')!
    q('ledger-pick-0')!.focus()
    await key(group, 'ArrowDown')
    expect(document.activeElement).toBe(q('ledger-pick-1'))
    expect(tabs()).toEqual([-1, 0, -1])
    await key(group, 'End')
    expect(document.activeElement).toBe(q('ledger-pick-2'))
    await key(group, 'ArrowDown')
    expect(document.activeElement).toBe(q('ledger-pick-2'))
    await key(group, 'Home')
    expect(document.activeElement).toBe(q('ledger-pick-0'))
    // Space/Enter 는 단추의 기본 동작(click) — 짚기 토글 · 1~2개 규칙
    for (const i of [0, 1, 2]) await click(`ledger-pick-${i}`)
    expect([0, 1, 2].map((i) => q(`ledger-pick-${i}`)!.getAttribute('aria-pressed'))).toEqual(['false', 'true', 'true'])
  })
})

describe('LedgerProcess — folded · none', () => {
  it('folded: 선지는 처음부터 열리고 걸음은 접혀 있다 — 펼치면 그 시도는 숙달 미산입', async () => {
    const scaffold = vi.fn()
    mount(<LedgerProcess criteria={C} sentences={[10]} mode="folded" onScaffold={scaffold}><Options /></LedgerProcess>)
    expect(q('opt-1')).not.toBeNull()
    expect(q('ledger-steps')).toBeNull()
    expect(q('ledger-expand')!.getAttribute('aria-expanded')).toBe('false')
    expect(scaffold).toHaveBeenLastCalledWith(false)
    expect(q('ledger-process')!.dataset.counted).toBe('true')
    await click('ledger-expand')
    expect(q('ledger-steps')).not.toBeNull()
    expect(q('opt-1')).not.toBeNull()
    expect(scaffold).toHaveBeenLastCalledWith(true)
    expect(q('ledger-process')!.dataset.counted).toBe('false')
    expect(tracked.at(-1)!.props).toMatchObject({ action: 'expand', mode: 'folded', counted: false })
  })

  it('none(전이): 걸음 없이 선지만', () => {
    mount(<LedgerProcess criteria={C} sentences={[10]} mode="none"><Options /></LedgerProcess>)
    expect(q('ledger-process')).toBeNull()
    expect(q('opt-1')).not.toBeNull()
  })
})

describe('LedgerProcess — 각인 층 A3(걸음 띠 · 짚기 반응 · 원문 줄)', () => {
  it('걸음 띠 — say 조각이 가로로 놓이고 지금 걸음이 채워지며, 마친 걸음은 접힌다', async () => {
    mount(<LedgerProcess criteria={C} sentences={[10, 20]} mode="full"><Options /></LedgerProcess>)
    expect(q('ledger-band')).toBeNull()
    await click('ledger-branch-0-yes')
    const states = () => [0, 1].map((k) => q(`ledger-band-step-${k}`)!.getAttribute('data-state'))
    expect(q('ledger-band')!.textContent).toBe('1방향부터2같은 뜻 문장 찾기')
    expect(states()).toEqual(['current', 'next'])
    expect(q('ledger-band-step-0')!.getAttribute('aria-current')).toBe('step')
    await click('ledger-pick-0')
    await click('ledger-next')
    expect(states()).toEqual(['done', 'current'])
    // 접힌 걸음도 이름은 읽힌다(보이는 글자만 접힌다)
    expect(q('ledger-band-step-0')!.textContent).toContain('방향부터')
    expect(q('ledger-band-step-0')!.getAttribute('title')).toBe('방향부터')
  })

  it('짚기 반응 — 그 유형 뿌리의 동작 아이콘이 짚은 줄에서 한 번 돈다 · 맞고 틀림 글자 없음', async () => {
    mount(<LedgerProcess criteria={{ ...C, typeId: 'R-NOTICE' }} sentences={[10, 20, 30]} mode="full"><Options /></LedgerProcess>)
    await click('ledger-branch-0-yes')
    expect(q('ledger-picks')!.getAttribute('data-root')).toBe('R4')
    await click('ledger-pick-1')
    const react = q('ledger-pick-react-1')!
    expect(react.querySelector('[data-root="R4"][data-play="true"]')).not.toBeNull()
    expect(q('ledger-pick-1')!.querySelector('[data-react="R4"]')).not.toBeNull()
    expect(host!.textContent).not.toMatch(/정답|오답|맞았|틀렸/)
  })

  it('R3 이음 — 두 줄을 짚으면 그 사이에 선을 긋고, 하나를 풀면 선이 사라진다', async () => {
    mount(<LedgerProcess criteria={{ ...C, typeId: 'R-ORDER' }} sentences={[10, 20, 30]} mode="full"><Options /></LedgerProcess>)
    await click('ledger-branch-0-yes')
    await click('ledger-pick-0')
    expect(q('ledger-link')).toBeNull()
    await click('ledger-pick-2')
    expect(q('ledger-link')).not.toBeNull()
    await click('ledger-pick-2')
    expect(q('ledger-link')).toBeNull()
  })

  it('기기 문제지가 있으면 막대 대신 원문 문장 · 없는 줄은 막대 그대로', async () => {
    mount(<LedgerProcess criteria={C} sentences={[10, 20]} lines={['The plan looked cheap.', null]} mode="full"><Options /></LedgerProcess>)
    await click('ledger-branch-0-yes')
    expect(q('ledger-picks')!.getAttribute('data-source')).toBe('paper')
    expect(q('ledger-pick-text-0')!.textContent).toBe('The plan looked cheap.')
    expect(q('ledger-pick-text-1')).toBeNull()
    expect(q('ledger-pick-pointer')).toBeNull()
    act(() => root!.unmount())
    host!.remove()
    mount(<LedgerProcess criteria={C} sentences={[10, 20]} mode="full"><Options /></LedgerProcess>)
    await click('ledger-branch-0-yes')
    expect(q('ledger-picks')!.getAttribute('data-source')).toBe('bars')
    expect(q('ledger-pick-pointer')).not.toBeNull()
  })
})

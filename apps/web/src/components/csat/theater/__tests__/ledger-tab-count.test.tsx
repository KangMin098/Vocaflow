// @vitest-environment happy-dom
// apps/web/src/components/csat/theater/__tests__/ledger-tab-count.test.tsx
//
// Tab 줄이기(INBOX 18:15 ⓑ #5) — 문장 10개 문항의 키보드 전 경로(들머리 → 걸음 3 → 선지 → 근거 → 확신 → 제출)를
// Tab 순서대로 걸어 Tab 횟수를 센다. 짚기 · 근거 목록 · 선지 · 확신은 묶음마다 Tab 한 자리(화살표), 맨 앞 「선지로 건너뛰기」.
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'

import type { TypeCriteria } from '@/lib/csat/method/ledger'

vi.mock('@/lib/analytics/client', () => ({ track: () => undefined }))
vi.mock('../../browse/TypeClue', () => ({ TypeClue: () => null }))

import { JudgeFirst } from '../JudgeFirst'
import { LedgerProcess } from '../LedgerProcess'

const C: TypeCriteria = {
  typeId: 'R-TEST', essence: '본질', entry: '들머리 한 줄.',
  method: [{ step: '걸음 하나.', say: '하나' }, { step: '걸음 둘.', say: '둘' }, { step: '걸음 셋.', say: '셋' }],
  conditions: [], lure_questions: [{ ask: '물음 하나?' }, { ask: '물음 둘?' }], myths: [],
  branches: [{ ask: '갈래 물음?', then: [0, 1, 2] }], otherwise: [], provisional: false,
}
const TEN = [40, 50, 60, 70, 80, 90, 60, 50, 40, 30]

let host: HTMLElement | null = null
let root: Root | null = null
afterEach(() => {
  act(() => root?.unmount())
  host?.remove()
  host = null
})

/** Tab 순서 — tabIndex ≥ 0 · 활성 · 문서 순서(양수 tabindex 는 쓰지 않는다) */
const tabbables = () =>
  [...document.querySelectorAll<HTMLElement>('button, a[href], input, select, textarea, [tabindex]')]
    .filter((el) => Number(el.getAttribute('tabindex') ?? 0) >= 0 && !(el as HTMLButtonElement).disabled)
let tabs = 0
const tab = () => {
  const xs = tabbables()
  const cur = document.activeElement as HTMLElement | null
  // 지금 초점 뒤의 첫 Tab 자리(초점이 tabindex=-1 제목 · 영역에 있어도 문서 순서로)
  const next = xs.find((el) => cur && cur !== document.body && (cur.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING) && !cur.contains(el))
    ?? xs.find((el) => cur && cur !== document.body && cur.contains(el) && el !== cur)
    ?? (cur === document.body || !cur ? xs[0] : undefined)
  expect(next, 'Tab 다음 자리').toBeTruthy()
  tabs += 1
  act(() => next!.focus())
  return next!
}
const activate = async (el: HTMLElement) => {
  await act(async () => { el.click() })
}

describe('Tab 횟수 — 문장 10개 문항 키보드 전 경로', () => {
  it('들머리 → 걸음 3 → 선지 · 근거 · 확신 → 제출까지 Tab 15회 이하', async () => {
    ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
    host = document.createElement('div')
    document.body.appendChild(host)
    root = createRoot(host)
    const onSubmit = vi.fn()
    act(() => root!.render(
      <LedgerProcess criteria={C} sentences={TEN} mode="full">
        <JudgeFirst steps sentences={TEN} pending={false} error={null} onSubmit={onSubmit} onSkip={() => undefined} />
      </LedgerProcess>,
    ))
    // 실화면 경로(PROCESS_PILOT §10): 문항 페이지 Tab 1 = 앱 내비보다 앞의 「첫 걸음으로 건너뛰기」(CsatShell firstStep) →
    // Enter 로 `#ledger-start`(들머리 · tabIndex -1)에 초점이 앉는다. 그 링크 한 번을 1회로 센다.
    const start = host.querySelector<HTMLElement>('#ledger-start')
    expect(start?.dataset.testid).toBe('ledger-entry')
    expect(start?.tabIndex).toBe(-1)
    tabs = 1
    act(() => start!.focus())

    // 2: 갈래 물음 radiogroup → 「예」(들머리 뒤라 「선지로 건너뛰기」는 이미 지났다)
    const yes = tab()
    expect(yes.dataset.testid).toBe('ledger-branch-0-yes')
    await activate(yes)
    // 걸음 셋 — 걸음마다 짚기 묶음(한 자리) · 다음 단추
    for (let k = 0; k < 3; k++) {
      const pick = tab()
      // 짚기 묶음의 Tab 자리는 하나(앞 걸음에서 머문 칸) — Home 으로 처음에 선다
      expect(pick.dataset.testid).toMatch(/^ledger-pick-\d$/)
      await act(async () => { pick.dispatchEvent(new KeyboardEvent('keydown', { key: 'Home', bubbles: true })) })
      // 화살표로 셋째 문장으로 옮겨 짚는다(Tab 아님)
      for (let a = 0; a < 2; a++) {
        const cur = document.activeElement as HTMLElement
        await act(async () => { cur.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true })) })
      }
      expect((document.activeElement as HTMLElement).dataset.testid).toBe('ledger-pick-2')
      await activate(document.activeElement as HTMLElement)
      const next = tab()
      expect(next.dataset.testid).toBe('ledger-next')
      await activate(next)
    }
    // 선지 열림 · 초점은 선지 영역
    expect(document.activeElement?.getAttribute('data-testid')).toBe('ledger-options')
    const choice = tab()
    expect(choice.dataset.testid).toBe('judge-choice-1')
    await activate(choice)
    // 오답 거르는 물음은 공개 뒤에만(INBOX 「공개 → 오답 물음」) — 판단 중에는 없다
    expect(host.querySelectorAll('[data-testid^="judge-lure-ask-"]')).toHaveLength(0)
    const sentence = tab()
    expect(sentence.dataset.testid).toBe('judge-sentence-0')
    await act(async () => { sentence.dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true })) })
    expect((document.activeElement as HTMLElement).dataset.testid).toBe('judge-sentence-9')
    await activate(document.activeElement as HTMLElement)
    expect(tab().dataset.testid).toBe('judge-confidence-sure')
    const submit = tab()
    expect(submit.dataset.testid).toBe('judge-submit')
    await activate(submit)

    expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({ choice: 1, evidenceSentence: 9 }))
    expect(tabs).toBeLessThanOrEqual(15)
    // 기록용 — 보고에 쓰는 실제 값
    expect(tabs).toBe(12)
  })

  it('근거 문장 10개는 Tab 정지점 하나(고른 칸이 정지점)', () => {
    ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
    host = document.createElement('div')
    document.body.appendChild(host)
    root = createRoot(host)
    act(() => root!.render(<JudgeFirst sentences={TEN} pending={false} error={null} onSubmit={() => undefined} onSkip={() => undefined} />))
    const stops = () => [...host!.querySelectorAll<HTMLElement>('[data-testid^="judge-sentence-"]')].filter((b) => b.tabIndex === 0)
    expect(stops()).toHaveLength(1)
    act(() => host!.querySelector<HTMLElement>('[data-testid="judge-sentence-4"]')!.click())
    expect(stops().map((b) => b.dataset.testid)).toEqual(['judge-sentence-4'])
  })
})

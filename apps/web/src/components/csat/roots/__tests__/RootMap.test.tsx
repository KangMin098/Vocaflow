// @vitest-environment happy-dom
// apps/web/src/components/csat/roots/__tests__/RootMap.test.tsx
//
// 뿌리 화면 — 뿌리를 고르면 이어진 유형이 켜지고(본/낌 표지), 유형을 고르면 그 뿌리가 켜진다. Esc 로 풀린다. 계측은 닫힌 값.
import { act } from 'react'
import { createRoot, type Root as ReactRoot } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const tracked: unknown[] = []
vi.mock('@/lib/analytics/client', () => ({ track: (e: unknown) => tracked.push(e) }))

import { RootMap } from '../RootMap'

const TYPES = [
  { id: 'R-ORDER', name: '순서' },
  { id: 'R-VOCAB', name: '어휘' },
  { id: 'R-NOTICE', name: '안내문' },
  { id: 'R-BLANK', name: '빈칸' },
  { id: 'NOPE', name: '없는 유형' },
]

let host: HTMLDivElement
let root: ReactRoot
beforeEach(() => {
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  tracked.length = 0
  host = document.createElement('div')
  document.body.appendChild(host)
  root = createRoot(host)
})
afterEach(() => {
  act(() => root.unmount())
  host.remove()
})

const q = (id: string) => host.querySelector(`[data-testid="${id}"]`) as HTMLElement | null
const must = (id: string) => q(id) as HTMLElement

describe('RootMap', () => {
  it('뿌리를 고르면 이어진 유형만 켜지고 아래 목록에 알린다', () => {
    const seen: (string | null)[] = []
    let linked: string[] = []
    act(() =>
      root.render(
        <RootMap
          types={TYPES}
          onRootChange={(r, l) => {
            seen.push(r)
            linked = [...l].sort()
          }}
        />,
      ),
    )
    expect(q('root-type-NOPE')).toBeNull()
    act(() => must('root-R3').click())
    expect(must('root-R3').getAttribute('aria-pressed')).toBe('true')
    expect(must('root-type-R-ORDER').dataset.state).toBe('home')
    expect(must('root-type-R-VOCAB').dataset.state).toBe('off')
    expect(must('root-type-R-NOTICE').dataset.state).toBe('off')
    expect(linked).toEqual(['R-ORDER'])
    act(() => must('root-R2').click())
    expect(must('root-type-R-VOCAB').dataset.state).toBe('home')
    expect(must('root-type-R-ORDER').dataset.state).toBe('also')
    // 색만으로 가르지 않는다 — 읽히는 표지
    expect(must('root-type-R-ORDER').textContent).toContain('걸음으로 낌')
    expect(must('root-detail').textContent).toContain('방향부터 정한다')
    expect(tracked).toEqual([
      { name: 'csat_root_selected', props: { root: 'R3', action: 'select' } },
      { name: 'csat_root_selected', props: { root: 'R2', action: 'select' } },
    ])
    act(() => must('root-R2').click())
    expect(seen.at(-1)).toBeNull()
    expect(tracked.at(-1)).toEqual({ name: 'csat_root_selected', props: { root: 'R2', action: 'clear' } })
  })

  it('유형을 고르면 그 유형의 뿌리가 켜지고 Esc 로 풀린다', () => {
    act(() => root.render(<RootMap types={TYPES} />))
    act(() => must('root-type-R-ORDER').click())
    expect(must('root-R3').dataset.state).toBe('home')
    expect(must('root-R2').dataset.state).toBe('also')
    expect(must('root-R4').dataset.state).toBe('off')
    act(() => {
      must('root-type-R-ORDER').dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    })
    expect(must('root-R3').dataset.state).toBeUndefined()
  })

  it('수치 · 점수를 싣지 않는다', () => {
    act(() => root.render(<RootMap types={TYPES} />))
    act(() => must('root-R1').click())
    expect(host.textContent).not.toMatch(/\d+\s*(문항|%|점)|정답률/)
  })
})

// @vitest-environment happy-dom
// apps/web/src/components/csat/bundle/__tests__/scenes-v6.test.tsx
//
// 지시문 6 — 시각 시안 언어의 계약: 정답은 조각이 다 꽂힌 뒤에 잠긴다 · 자막의 「 」 은 속말 · 「단,」 은 깨지는 경우의 첫 경우 ·
// 조각 이동은 화면 읽기 프로그램에 「○○가 ○○ 자리 ○○로 옮겨졌다」 로 읽힌다.
import { act, type ReactNode } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'

import type { ItemReveal } from '@/lib/csat/bundles/model'

import { firstBreak } from '../BundleSteps'
import { AnswerScene, captionNodes } from '../Scenes'

let root: Root | null = null
let host: HTMLDivElement | null = null
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
function render(node: ReactNode) {
  host = document.createElement('div')
  document.body.appendChild(host)
  root = createRoot(host)
  act(() => root!.render(node))
  const c = host
  return { container: c, getByTestId: (id: string) => c.querySelector(`[data-testid="${id}"]`) as HTMLElement }
}

afterEach(() => {
  act(() => root?.unmount())
  host?.remove()
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

const reveal: ItemReveal = {
  itemId: '2026#18',
  roles: ['background', 'background', 'background', 'speech_act', 'closing'],
  roleLabels: { background: '배경', speech_act: '용건', closing: '맺음' },
  evidence: [3],
  support: [],
  lureSpots: {},
  lureHow: {},
  frame: null,
  cue: '',
  gate: null,
  pairs: { answer: [{ from: 'encouraging', to: '독려하려고', k: '서술어' }, { from: 'a proposal', to: '제안서', k: '목적어' }] },
  scene: { ask: '시키는 일', past: '이미 일어난 일', twist: '바뀐 곳' },
}

describe('장면 — 시안 언어', () => {
  it('움직이는 환경에서는 조각이 다 꽂히기 전 정답 번호를 보이지 않고, 다 꽂힌 뒤 잠근다', () => {
    vi.useFakeTimers()
    vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener: () => {}, removeEventListener: () => {} }))
    const { getByTestId } = render(<AnswerScene reveal={reveal} answer={2} sentences={[40, 50, 30, 60, 20]} caption={null} />)
    expect(getByTestId('bundle-answer').textContent).toBe('')
    act(() => vi.advanceTimersByTime(600 + 1400))
    // 접힘 + 첫 조각 — 아직 잠기지 않음. 이동은 화면 읽기 프로그램에 문장으로 읽히고, 띠에는 강의 문장만(강의가 없으면 빈 띠 · 지시문 7 §2)
    expect(getByTestId('bundle-answer').textContent).toBe('')
    expect(getByTestId('bundle-scene-announce').textContent).toContain('「encouraging」가 서술어 자리 「독려하려고」로 옮겨졌다')
    expect(getByTestId('bundle-scene-caption').textContent).toBe('')
    for (let i = 0; i < 12; i++) act(() => vi.advanceTimersByTime(500))
    expect(getByTestId('bundle-transform').dataset.lock).toBe('true')
    expect(getByTestId('bundle-answer').textContent).toBe('②')
  })

  it('모션 줄이기는 끝 상태를 바로 보인다', () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true, addEventListener: () => {}, removeEventListener: () => {} }))
    const { getByTestId } = render(<AnswerScene reveal={reveal} answer={2} />)
    expect(getByTestId('bundle-answer').textContent).toBe('②')
  })

  it('강의가 붙지 않은 장면은 빈 자막 띠를 그리지 않고 「다시 보기」만 둔다', () => {
    const { container } = render(<AnswerScene reveal={reveal} answer={2} />)
    expect(container.querySelector('[data-testid="bundle-scene-caption"]')).toBeNull()
    expect([...container.querySelectorAll('button')].map((b) => b.textContent?.trim())).toContain('다시 보기')
  })

  it('자막의 「 」 은 속말 — 따로 표시된다', () => {
    const { container } = render(<p>{captionNodes('이랬지. 「어, 제출이네?」 맞아.')}</p>)
    expect(container.querySelectorAll('q')).toHaveLength(1)
    expect(container.querySelector('q')!.textContent).toBe('어, 제출이네?')
  })

  it('「단,」 은 깨지는 경우 목록의 첫 경우', () => {
    expect(firstBreak('결론 연결어가 원인 문장에도 붙어 있을 때, 용건 앞에 표지가 없을 때')).toBe('결론 연결어가 원인 문장에도 붙어 있을 때')
    expect(firstBreak('목록 없음')).toBe('목록 없음')
  })
})

// @vitest-environment happy-dom
// apps/web/src/components/csat/bundle/__tests__/gate-scene.test.tsx
//
// 빈칸 틀 통과 장면(지시문 7 §3) — 정답은 잠기고 주황이 없다 · 오답은 튕기고 도장(주황)이 앉는다 · 재확인 한 줄 판정(§5).
import { act, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { describe, expect, it } from 'vitest'

import { itemRevealOf } from '@/lib/csat/bundles/load'
import type { BundleDef } from '@/lib/csat/bundles/model'
import blank from '@/lib/csat/bundles/blank-01.json'
import { isTakeawayLine, takeawayOf } from '@/lib/csat/takeaway'

import { AnswerScene, LureScene } from '../Scenes'

const def = blank as unknown as BundleDef

// 렌더 → 그 testId 요소
function mount(node: ReactNode, testId: string): HTMLElement {
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  const host = document.createElement('div')
  document.body.appendChild(host)
  act(() => createRoot(host).render(node))
  return host.querySelector(`[data-testid="${testId}"]`) as HTMLElement
}

describe('빈칸 틀 통과 장면', () => {
  it('세 문항 모두 틀 재료가 있고, 정답 조각만 맞물린다', () => {
    for (const id of ['2026#34', 'M2506#34', 'M2509#32']) {
      const r = itemRevealOf(def, id)!
      expect(r.gate, id).not.toBeNull()
      expect(r.gate!.answer.agree, id).toBe(true)
      for (const p of Object.values(r.gate!.lures ?? {})) expect(p.agree, id).toBe(false)
    }
  })

  it('정답 장면 끝 — 틀(cannot be)과 잠김 · 도장 없음', () => {
    const r = itemRevealOf(def, '2026#34')!
    const stage = mount(<AnswerScene reveal={r} answer={3} beat={3} />, 'bundle-transform')
    expect(stage.textContent).toContain('cannot be')
    expect(stage.textContent).toContain('자유에 대한 제약')
    expect(stage.querySelector('[class*=trapTag]')).toBeNull()
  })

  it('오답 장면 끝 — 튕긴 조각 · 분석 자료의 함정 이름 도장 · 같은 낱말 함정 표시', () => {
    const r = itemRevealOf(def, '2026#34')!
    const stage = mount(<LureScene reveal={r} choice={1} pairs={r.pairs.lures?.['1'] ?? []} trap="반대 진술" size="big" beat={3} />, 'bundle-lure-scene-1')
    expect(stage.querySelector('[data-at=bounce]')).not.toBeNull()
    expect(stage.querySelector('[data-vocab=true]')).not.toBeNull()
    expect(stage.querySelector('[data-testid=bundle-trap-name]')?.textContent).toBe('반대 진술')
  })

  it('도장 이름은 넘겨받은 분석 이름만 — 묶음 자료에 따로 적은 이름이 없다', () => {
    const r = itemRevealOf(def, 'M2506#34')!
    const stage = mount(<LureScene reveal={r} choice={1} pairs={r.pairs.lures?.['1'] ?? []} trap="지문 밖 상식" size="big" beat={3} />, 'bundle-lure-scene-1')
    expect(stage.querySelector('[data-testid=bundle-trap-name]')?.textContent).toBe('지문 밖 상식')
    expect(stage.textContent).not.toContain('반대 진술')
    for (const n of Object.values(def.itemNotes ?? {})) for (const p of Object.values(n.gate?.lures ?? {})) expect('kind' in p).toBe(false)
  })
})

describe('재확인 — 묶음 한 줄 판정(§5)', () => {
  it('26유형 한 줄만 묶음 기준으로 본다', () => {
    expect(isTakeawayLine(takeawayOf('R-BLANK')!.line)).toBe(true)
    expect(isTakeawayLine('내가 쓴 기준 문장')).toBe(false)
  })
})

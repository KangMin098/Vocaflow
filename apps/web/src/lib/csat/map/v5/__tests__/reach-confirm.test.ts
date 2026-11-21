// apps/web/src/lib/csat/map/v5/__tests__/reach-confirm.test.ts
//
// 거짓 표시 줄이기 2 — 도달 표시 두 단계(스위치 CSAT_MAP_REACH_CONFIRM · 기본 꺼짐).
// 판정값(cellsMet · scoreMet)은 그대로 두고, 지금 도달일 때만 앞 기록 시점의 도달 여부로 confirmed · tentative 를 붙인다.
import { describe, expect, it, vi } from 'vitest'

import { withConfirm } from '../compose'
import { reachConfirmOn } from '../engine'

const met = { cellsMet: true, scoreMet: true, scoreRule: 'three_in_row' as const }

describe('withConfirm', () => {
  it('스위치 꺼짐(null)이면 그대로 — confirm 키도 없다', () => {
    expect(withConfirm(met, null)).toEqual(met)
    expect('confirm' in withConfirm(met, null)).toBe(false)
  })
  it('지금 도달 · 앞 시점도 도달이면 confirmed', () => {
    expect(withConfirm(met, () => true)).toEqual({ ...met, confirm: 'confirmed' })
  })
  it('지금 도달 · 앞 시점은 아니면 tentative(처음 표시는 「한 번 더 확인」)', () => {
    expect(withConfirm(met, () => false)).toEqual({ ...met, confirm: 'tentative' })
  })
  it('지금 도달이 아니면 앞 시점을 계산하지 않고 그대로', () => {
    const prev = vi.fn(() => true)
    expect(withConfirm({ cellsMet: true, scoreMet: false }, prev)).toEqual({ cellsMet: true, scoreMet: false })
    expect(withConfirm({ cellsMet: false, scoreMet: true }, prev)).toEqual({ cellsMet: false, scoreMet: true })
    expect(withConfirm({ cellsMet: true, scoreMet: null }, prev)).toEqual({ cellsMet: true, scoreMet: null })
    expect(prev).not.toHaveBeenCalled()
  })
})

describe('스위치 값', () => {
  it('1 일 때만 켜진다', () => {
    expect(reachConfirmOn({ CSAT_MAP_REACH_CONFIRM: '1' })).toBe(true)
    expect(reachConfirmOn({ CSAT_MAP_REACH_CONFIRM: 'true' })).toBe(false)
    expect(reachConfirmOn({})).toBe(false)
  })
})

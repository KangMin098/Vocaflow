// apps/web/src/lib/csat/map/__tests__/today-load.test.ts
import { describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))

import { wrongPriority } from '../today-load'

/** 45문항 · 배점 합 100(31~40 이 3점) */
const KEYS = Array.from({ length: 45 }, (_, i) => ({ no: i + 1, points: i + 1 >= 31 && i + 1 <= 40 ? 3 : 2 }))
const rate = new Map<string, number>([['E#18', 0.95], ['E#31', 0.3], ['E#33', 0.6], ['E#36', 0.8]])

describe('틀린 문항의 먼저 볼 순서', () => {
  it('목표가 없으면 응시자 정답률 높은 순 · 자료 없는 문항은 뒤', () => {
    expect(wrongPriority(['E#31', 'E#20', 'E#18', 'E#36'], rate, { E: KEYS }, null)).toEqual({ 'E#18': 0, 'E#36': 1, 'E#31': 2, 'E#20': 3 })
  })
  it('목표가 있으면 맞혀야 했던 문항이 먼저(예산 안의 오답률 높은 문항은 뒤로)', () => {
    // 목표 94 → 예산 6점: 오답률이 높은 31 · 33(각 3점)은 놓쳐도 되는 문항
    const p = wrongPriority(['E#31', 'E#33', 'E#36', 'E#18'], rate, { E: KEYS }, 94)
    expect(Object.entries(p).sort((a, b) => a[1] - b[1]).map(([k]) => k)).toEqual(['E#18', 'E#36', 'E#33', 'E#31'])
  })
  it('정답표가 45문항 · 100점이 아닌 회차는 목표 기준을 쓰지 않는다', () => {
    const p = wrongPriority(['E#31', 'E#36'], rate, { E: KEYS.slice(0, 44) }, 94)
    expect(p).toEqual({ 'E#36': 0, 'E#31': 1 })
  })
  it('순번만 돌려준다 — 정답률 숫자가 없다', () => {
    expect(JSON.stringify(wrongPriority(['E#31'], new Map([['E#31', 0.3123]]), {}, null))).not.toContain('3123')
  })
})

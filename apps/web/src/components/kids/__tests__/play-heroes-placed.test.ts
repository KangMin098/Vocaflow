// apps/web/src/components/kids/__tests__/play-heroes-placed.test.ts
// 57차: 레벨을 골라 섬 4·6 에 바로 선 아이 — 홈의 무리가 코스 화면과 같게 지금 유닛 앞을 센다
import { describe, expect, it } from 'vitest'

import { placedDone } from '@/components/kids/PlayHeroes'
import { groupAt } from '@/components/kids/papercut/motion/grow/growth'
import { growthOf } from '@/components/kids/papercut/motion/grow/progress'
import { CURRICULUM_UNITS } from '@/lib/play-content/curriculum-plan'

const firstUnitOf = (island: number) => {
  const u = CURRICULUM_UNITS.find(x => growthOf(new Set(CURRICULUM_UNITS.slice(0, CURRICULUM_UNITS.indexOf(x)).map(y => y.id)), CURRICULUM_UNITS).islandsDone === island - 1 && growthOf(new Set(CURRICULUM_UNITS.slice(0, CURRICULUM_UNITS.indexOf(x) + 1).map(y => y.id)), CURRICULUM_UNITS).islandsDone === island - 1)
  if (!u) throw new Error(`no unit on island ${island}`)
  return u.id
}
const stage = (done: readonly string[], current?: string | null) => groupAt(growthOf(new Set(placedDone(done, current)), CURRICULUM_UNITS).islandsDone)

describe('placedDone', () => {
  it('island 1 child with nothing done stays in group 1', () => {
    expect(stage([], CURRICULUM_UNITS[0].id)).toBe(1)
  })
  it('a child placed on island 4 is group 2, on island 6 group 3', () => {
    expect(stage([], firstUnitOf(4))).toBe(2)
    expect(stage([], firstUnitOf(6))).toBe(3)
  })
  it('unknown or missing current unit keeps only finished units', () => {
    expect(placedDone(['x'], 'no-such-unit')).toEqual(['x'])
    expect(placedDone(['x'], null)).toEqual(['x'])
  })
  it('keeps finished units after the current one and has no duplicates', () => {
    const at = firstUnitOf(4), done = [CURRICULUM_UNITS[0].id]
    const out = placedDone(done, at)
    expect(new Set(out).size).toBe(out.length)
    expect(out).toContain(CURRICULUM_UNITS[0].id)
    expect(out).not.toContain(at)
  })
})

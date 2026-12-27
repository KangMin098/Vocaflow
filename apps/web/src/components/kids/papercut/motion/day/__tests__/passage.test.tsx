import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { CURRICULUM_UNITS } from '@/lib/play-content/curriculum-plan'
import { validateSequence } from '../../castle/sequence'
import { pieceNumber } from '../../symbol/plan'
import { CAMERA, castOff, PASSAGE_CATALOG, PASSAGE_SEQUENCES, PLACE } from '../../world/passage-scene'
import { arrivalIsland, hasArrived, markArrived, passageImages, passagesAfter } from '../passage'

describe('섬에서 섬으로', () => {
  it('시간표는 있는 동작만 쓰고 6초 안이며, 짧은 판은 2초 안', () => { for (const s of Object.values(PASSAGE_SEQUENCES)) { expect(validateSequence(s, PASSAGE_CATALOG)).toEqual([]); if (s.seq.endsWith('short')) expect(s.ms).toBeLessThan(2000) } })
  it('떠남에서는 구름을 걷지 않는다 — 여는 것은 소리 찾기다', () => { for (const k of ['leave', 'leave-short'] as const) for (const s of PASSAGE_SEQUENCES[k].steps) expect(`${s.part}.${s.move}`).not.toMatch(/clouds\.part|isle\./) })
  it('떠난 카메라와 닿는 카메라가 같은 자리에서 이어지고, 배는 뒤로 물렀다 나아가 선다', () => { expect(PLACE.rest - CAMERA.away).toBeGreaterThan(300); expect(castOff(0.08)).toBeLessThan(0); expect(castOff(1)).toBeCloseTo(1); expect(castOff(0)).toBeCloseTo(0) })
  it('섬의 첫 유닛 첫날만 닿는 날이다(커리큘럼 표와 같다)', () => {
    const first = CURRICULUM_UNITS.filter(u => u.island > 1 && pieceNumber(u.levelOrder, u.unitInLevel) === 1); expect(first).toHaveLength(5)
    for (const u of CURRICULUM_UNITS) expect(arrivalIsland({ unitId: u.id, dayInUnit: 1 }), u.id).toBe(first.includes(u) ? u.island : null)
    expect(arrivalIsland({ unitId: first[0].id, dayInUnit: 2 })).toBeNull()
  })
  it('기기에서 섬마다 한 번, 저장을 막으면 이번만', () => { const m = new Map<string, string>(), s = { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v) } }; expect(hasArrived(s, 2)).toBe(false); markArrived(s, 2); markArrived(s, 2); expect([2, 3].map(n => hasArrived(s, n))).toEqual([true, false]); markArrived(s, 3); expect(m.get('everyen-play-arrived')).toBe('2,3'); const shut = { getItem: () => { throw new Error('x') }, setItem: () => { throw new Error('x') } }; markArrived(shut, 4); expect(hasArrived(shut, 4)).toBe(false) })
  it('섬 여섯의 그림이 모두 있고, 섬 6 뒤에는 열린 바다가 이어진다', () => { for (let n = 1; n <= 6; n++) for (const src of passageImages(passagesAfter(n))) expect(existsSync(join(process.cwd(), 'public', src)), src).toBe(true); expect(passagesAfter(5).map(s => s.kind)).toEqual(['leave']); expect(passagesAfter(6).map(s => s.kind)).toEqual(['leave', 'sea']) })
})

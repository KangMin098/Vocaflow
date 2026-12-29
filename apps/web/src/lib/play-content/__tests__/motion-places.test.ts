// apps/web/src/lib/play-content/__tests__/motion-places.test.ts
// 움직임 자리: 자리마다 전환 하나 · 성문 다리는 1-11 을 마친 아이만 · 첫 시도만 남김(N5) · 레벨 통과 판정.
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { GATE_AFTER_UNIT_ID, gateFirstTries, gateOffered, MOTION_PLACES, promotionPassed, readGateRounds, recordGateRound } from '../motion-places'

const repo = path.resolve(__dirname, '../../../../../..')
const island = JSON.parse(readFileSync(path.join(repo, 'scripts/kids/expansion/island-one.bundle.json'), 'utf8')) as { units: { id: string; courseIds: string[] }[] }
const bigSmall = island.units.find(u => u.id === GATE_AFTER_UNIT_ID)!

describe('자리마다 전환 하나(PLAY_MASTER_DESIGN §5)', () => {
  it('활동 사이 무리마다의 이음 · 레벨 사이 문짝 · 책 책장 넘김', () => {
    expect(MOTION_PLACES).toEqual({ activity: 'turn', level: 'doors', book: 'page' })
  })
})

describe('성문 다리 — 1-11(big-small, 맞춤 이야기 unit-fit-big-small)을 마친 아이부터', () => {
  it('섬 1 꾸러미의 11번째 유닛이다', () => { expect(island.units.findIndex(u => u.id === GATE_AFTER_UNIT_ID)).toBe(10) })
  it('그 유닛 코스를 다 마치기 전에는 권하지 않는다', () => {
    expect(gateOffered(island.units, [])).toBe(false)
    expect(gateOffered(island.units, bigSmall.courseIds.slice(0, 3))).toBe(false)
    expect(gateOffered(island.units, island.units.slice(0, 10).flatMap(u => u.courseIds))).toBe(false)
  })
  it('다 마쳤거나 지금 마치는 코스가 마지막 하나면 권한다', () => {
    expect(gateOffered(island.units, bigSmall.courseIds)).toBe(true)
    expect(gateOffered(island.units, bigSmall.courseIds.slice(0, 4), bigSmall.courseIds[4])).toBe(true)
    expect(gateOffered(island.units, bigSmall.courseIds.slice(0, 3), bigSmall.courseIds[4])).toBe(false)
  })
  it('그 유닛이 없는 꾸러미에서는 권하지 않는다', () => { expect(gateOffered([{ id: 'x', courseIds: ['a'] }], ['a'])).toBe(false) })
})

describe('성문 다리 응답 — 첫 시도만, 기기에만(N5)', () => {
  const answers = [
    { ask: 'up', kind: 'height', picked: 'down', right: false, firstTry: true, heardFull: true, hinted: false },
    { ask: 'up', kind: 'height', picked: 'up', right: true, firstTry: false, heardFull: true, hinted: false },
    { ask: 'red', kind: 'colour', picked: 'red', right: true, firstTry: true, heardFull: true, hinted: false },
  ]
  it('다시 고른 것은 버린다', () => {
    expect(gateFirstTries(answers)).toEqual([{ ask: 'up', kind: 'height', picked: 'down', right: false, heardFull: true }, { ask: 'red', kind: 'colour', picked: 'red', right: true, heardFull: true }])
  })
  it('기기에 한 판씩 남는다', () => {
    const data = new Map<string, string>(), store = { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => { data.set(k, v) } }
    expect(recordGateRound(store, 'c1', '2026-12-25', gateFirstTries(answers))).toBe(true)
    expect(readGateRounds(store, 'c1')).toEqual([{ day: '2026-12-25', firstTries: gateFirstTries(answers) }])
    expect(recordGateRound(null, 'c1', '2026-12-25', gateFirstTries(answers))).toBe(false)
  })
})

describe('레벨이 바뀌었는가', () => {
  it('같은 레벨의 승급 영수증이 4점 이상일 때만', () => {
    expect(promotionPassed([{ kind: 'promotion', levelId: 'L1', score: 4 }], 'L1')).toBe(true)
    expect(promotionPassed([{ kind: 'promotion', levelId: 'L1', score: 3 }], 'L1')).toBe(false)
    expect(promotionPassed([{ kind: 'placement', levelId: 'L1', score: 5 }], 'L1')).toBe(false)
    expect(promotionPassed([{ kind: 'promotion', levelId: 'L2', score: 5 }], 'L1')).toBe(false)
    expect(promotionPassed(undefined, 'L1')).toBe(false)
  })
})

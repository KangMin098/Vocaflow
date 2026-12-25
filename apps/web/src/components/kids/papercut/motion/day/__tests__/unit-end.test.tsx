// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { CURRICULUM_UNITS } from '@/lib/play-content/curriculum-plan'
import { buildIslandOne } from '@/lib/play-content/island-one'
import { WORD_ART } from '../../../game-art/word-art.generated'
import { validateSequence } from '../../castle/sequence'
import { guardedCover, SWAP_LIMIT_MS } from '../../guard'
import { FLAG_SPOTS, flagsBefore } from '../../world/flag-spots'
import { ISLAND_CATALOG, ISLAND_NEAR, ISLAND_SEQUENCES } from '../../world/island-scene'
import { endsUnit, unitFlagLength, unitPlace, unitWord } from '../unit-end'

vi.mock('next/dynamic', () => ({ default: () => function Stub() { return <i data-flag-stub="" /> } })) // 준비됐다는 소식을 끝내 주지 않는 그림
import { FLAG_WAIT_MS, UnitEndGate } from '../UnitEndGate'

const one = buildIslandOne()
describe('유닛 깃발 — 언제, 어디에, 무엇을', () => {
  it('유닛마다 꼭 한 번, 마지막 날에만(지도가 마침으로 세는 때)', () => {
    for (const unit of one.units) { const own = one.courses.filter(c => c.unitId === unit.id); expect(own.filter(endsUnit)).toHaveLength(1); expect(endsUnit(own[own.length - 1])).toBe(true) }
    expect(endsUnit({ unitId: undefined, dayInUnit: 5 })).toBe(false)
  })
  it('커리큘럼의 유닛은 모두 섬과 자리를 안다. 모르는 유닛은 띄우지 않는다', () => { for (const u of CURRICULUM_UNITS) expect(unitPlace(u.id, CURRICULUM_UNITS), u.id).not.toBeNull(); expect(unitPlace('colors-race-01', CURRICULUM_UNITS)).toBeNull(); expect(unitPlace(one.units[0].id, CURRICULUM_UNITS)).toEqual({ islandNo: 1, unitInLevel: 1 }) })
  it('들려줄 낱말은 그날 만난 낱말이고 소리와 그림이 짝이다', () => { let found = 0; for (const c of one.courses.filter(endsUnit)) { const w = unitWord(c, WORD_ART); if (!w) continue; found++; expect(w.word.audio).toMatch(/\.wav$/); expect(w.picture).toContain(`/${w.word.word}.webp`) } expect(found).toBeGreaterThanOrEqual(24) })
  it('여섯 자리는 섬 그림 안이고 서로 떨어져 있다', () => { for (const spots of Object.values(FLAG_SPOTS)) { expect(spots).toHaveLength(6); spots.forEach(([x, y], i) => { expect(x).toBeGreaterThan(0.05); expect(x).toBeLessThan(0.95); expect(y).toBeGreaterThan(0.38); expect(y).toBeLessThan(0.85); for (const [p, q] of spots.slice(i + 1)) expect(Math.hypot(x - p, y - q) * ISLAND_NEAR.w).toBeGreaterThan(48) }) } })
  it('앞 유닛의 깃발은 서 있고 여섯째에 레벨이 끝난다', () => { expect([1, 2, 6].map(flagsBefore)).toEqual([{ standing: 0, levelEnds: false }, { standing: 1, levelEnds: false }, { standing: 5, levelEnds: true }]) })
  it('시간표: 있는 동작만, 유닛 2.5초 · 레벨 4초 · 짧은 판 1초, 말 뒤에 새 움직임 없음', () => {
    for (const k of ['unit-flag', 'level-flags'] as const) { const s = ISLAND_SEQUENCES[k], say = s.steps.find(x => x.part === 'line')!; expect(validateSequence(s, ISLAND_CATALOG)).toEqual([]); expect(s.steps.filter(x => x.at > say.at)).toEqual([]); expect(ISLAND_SEQUENCES[`${k}-short`].ms).toBe(1000) }
    expect([ISLAND_SEQUENCES['unit-flag'].ms, ISLAND_SEQUENCES['level-flags'].ms]).toEqual([2500, 4000])
  })
  it('새 깃발은 크게 보여 준 뒤 날아가 꽂힌다', () => { for (const k of ['unit-flag', 'level-flags'] as const) expect(ISLAND_SEQUENCES[k].steps.filter(x => x.part === 'flag').map(x => x.move)).toEqual(['show', 'fly', 'stand']) })
  it('긴 깃발은 하루 한 번', () => { const m = new Map<string, string>(), s = { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v) } }; expect([25, 25, 26].map(d => unitFlagLength(s, new Date(2026, 11, d)))).toEqual(['full', 'short', 'full']) })
})
describe('마침 화면을 막지 않는다', () => {
  const last = one.courses.find(endsUnit)!, first = one.courses.find(c => c.dayInUnit === 1)!
  let root: Root, host: HTMLElement
  beforeEach(() => { (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true; vi.useFakeTimers(); host = document.body.appendChild(document.createElement('div')); root = createRoot(host) })
  afterEach(() => { act(() => root.unmount()); host.remove(); vi.useRealTimers() })
  const gate = (course: typeof last, enabled: boolean) => act(() => root.render(<UnitEndGate course={course} enabled={enabled}><b data-complete="" /></UnitEndGate>)), complete = () => !!host.querySelector('[data-complete]')
  it('꺼져 있으면 바로', () => { gate(last, false); expect(complete()).toBe(true) })
  it('유닛의 마지막 날이 아니면 바로', () => { gate(first, true); expect(complete()).toBe(true) })
  it('그림이 준비되지 않으면 정한 시간 뒤 마침 화면', async () => { gate(last, true); expect(complete()).toBe(false); await act(async () => { await vi.advanceTimersByTimeAsync(FLAG_WAIT_MS + 50) }); expect(complete()).toBe(true) })
})
describe('전환의 안전줄 — 다음 화면은 꼭 한 번 열린다', () => {
  beforeEach(() => { vi.useFakeTimers() }); afterEach(() => { vi.useRealTimers() })
  const count = async (run: Parameters<typeof guardedCover>[0], wait = 0) => { const swap = vi.fn(), done = guardedCover(run, swap); await vi.advanceTimersByTimeAsync(wait); await done; return swap.mock.calls.length }
  it('제대로 돌면 한 번', async () => { expect(await count(async f => { await f() })).toBe(1) })
  it('덮였다고 두 번 알려도 한 번', async () => { expect(await count(async f => { await f(); await f() })).toBe(1) })
  it('그림이 던져도 한 번', async () => { expect(await count(() => Promise.reject(new Error('gl')))).toBe(1) })
  it('그림이 영영 답하지 않아도 정한 시간 안에', async () => { expect(await count(() => new Promise(() => undefined), SWAP_LIMIT_MS * 2 + 10)).toBe(1) })
  it('화면을 바꾸다 난 실패는 부른 쪽이 안다', async () => { await expect(guardedCover(async f => { await f() }, () => { throw new Error('save') })).rejects.toThrow('save') })
})

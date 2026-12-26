import { describe, expect, it } from 'vitest'
import { CLOUDS, ISLAND, ISLAND_CATALOG, ISLAND_SEQUENCES } from '../../world/island-scene'
import { PART_USES, validateSequence } from '../../castle/sequence'
import { chain, meshed, pitch, TEETH, trainAngles, travel, type Placed } from '../gears'
import { OVERLAP, RACK, RACK_STEP } from '../gear-transition'
import { BELT, BENCH, CRANE, ITEM_X, MACHINE_SEQUENCES, TRAIN } from '../machine-scene'
import { MACHINE_CATALOG, MACHINE_PARTS } from '../parts'

const T = 2 * Math.PI, frac = (x: number) => ((x % 1) + 1) % 1
/** 닿는 자리에서 본 이의 위상(0 = 이의 한가운데, 0.5 = 골의 한가운데) */
const phase = (g: Placed, rot: number, to: Placed) => frac(((Math.atan2(to.y - g.y, to.x - g.x) - rot) * TEETH[g.gear]) / T)

describe('톱니 맞물림', () => {
  it('이웃 톱니의 중심 거리 = 두 물림 반지름의 합', () => { for (let i = 1; i < TRAIN.length; i++) expect(Math.hypot(TRAIN[i].x - TRAIN[i - 1].x, TRAIN[i].y - TRAIN[i - 1].y)).toBeCloseTo(pitch(TRAIN[i].gear) + pitch(TRAIN[i - 1].gear), 6) })
  it('어느 각에서나 한쪽 이가 다른 쪽 골에 들어간다', () => {
    for (let a = -7; a < 7; a += 0.037) { const r = trainAngles(TRAIN, a); for (let i = 1; i < TRAIN.length; i++) expect(frac(phase(TRAIN[i - 1], r[i - 1], TRAIN[i]) + phase(TRAIN[i], r[i], TRAIN[i - 1]))).toBeCloseTo(0.5, 6) }
  })
  it('이 수에 반비례해 빨리 돌고, 이웃은 반대로 돈다', () => { const a = trainAngles(TRAIN, 0), b = trainAngles(TRAIN, 1); expect(b[1] - a[1]).toBeCloseTo(-20 / 13, 6); expect(b[2] - a[2]).toBeCloseTo(20 / 8, 6) })
  it('이웃이 아닌 톱니끼리는 닿지 않는다', () => { const [a, , c] = TRAIN; expect(Math.hypot(a.x - c.x, a.y - c.y)).toBeGreaterThan(pitch(a.gear) + pitch(c.gear) + 20) })
  it('chain 과 meshed 는 다른 배치에서도 맞는다', () => { const t = chain({ gear: 'gearS', x: 0, y: 0 }, [{ gear: 'gearL', deg: 133 }]), r = meshed(t[0], 0.4, t[1]); expect(frac(phase(t[0], 0.4, t[1]) + phase(t[1], r, t[0]))).toBeCloseTo(0.5, 6); expect(travel('gearL', 1)).toBe(100) })
})
describe('기계 연출의 시간표', () => {
  it('있는 부품·동작만 부르고 길이 한도를 지킨다', () => {
    for (const s of Object.values(MACHINE_SEQUENCES)) expect(validateSequence(s, MACHINE_CATALOG)).toEqual([])
    for (const s of Object.values(ISLAND_SEQUENCES)) expect(validateSequence(s, ISLAND_CATALOG)).toEqual([])
    expect(MACHINE_SEQUENCES.item.ms).toBe(2500); expect(ISLAND_SEQUENCES['island-open'].ms).toBe(6000)
    for (const [k, s] of [...Object.entries(MACHINE_SEQUENCES), ...Object.entries(ISLAND_SEQUENCES)]) if (k.endsWith('-short')) expect(s.ms).toBe(1000)
  })
  it('부품마다 쓰는 자리가 셋 이상', () => { for (const p of Object.values(MACHINE_PARTS)) { expect(new Set(p.uses).size).toBeGreaterThanOrEqual(3); for (const u of p.uses) expect(PART_USES).toContain(u) } })
  it('물건·섬: 말이 시작되면 새 움직임이 없다(M3)', () => { for (const s of [MACHINE_SEQUENCES.item, ISLAND_SEQUENCES['island-open']]) { const say = s.steps.find(x => x.part === 'line')!; expect(s.steps.filter(x => x.at > say.at)).toEqual([]) } })
  it('up / down: 낱말이 먼저 다 들리고(가장 긴 말 0.68초) 그다음 움직인다', () => { for (const k of ['crane-up', 'crane-down'] as const) { const s = MACHINE_SEQUENCES[k]; expect(s.steps.find(x => x.part === 'line')!.at).toBe(0); expect(s.steps.find(x => x.part === 'machine.crane')!.at).toBeGreaterThanOrEqual(680) } })
  it('up 과 down 은 끝 모습만 다르고 나머지는 같다', () => { const f = (k: 'crane-up' | 'crane-down') => MACHINE_SEQUENCES[k].steps.filter(s => s.part !== 'machine.crane'); expect(f('crane-up')).toEqual(f('crane-down')); expect(CRANE.low).toBe(BENCH); expect(CRANE.high).toBeLessThan(CRANE.low - 200) })
  it('물건은 띠 위에 선다', () => { expect(ITEM_X).toBeGreaterThan(BELT.from); expect(ITEM_X).toBeLessThan(BELT.to) })
})
describe('톱니문', () => {
  it('두 띠가 이 높이만큼 겹쳐 맞물리고, 띠 한 칸은 이 여섯 개', () => { expect(OVERLAP).toBeGreaterThanOrEqual(RACK.tip - RACK.root); expect(RACK_STEP).toBeCloseTo(188.496, 2) })
})
describe('섬 열림', () => {
  it('구름이 섬을 다 가린다', () => { // 구름 그림의 가운데 80%×70% 만 꽉 찼다고 본다
    const box = CLOUDS.map(c => { const h = c.w * [0.5625, 0.959, 0.609][c.art]; return [c.x - c.w * 0.4, c.x + c.w * 0.4, c.y - h * 0.36, c.y + h * 0.36] })
    const top = ISLAND.y + 26 - ISLAND.w * 1.011 * 0.965 * 0.9, bad: string[] = [] // 걷히기 전 크기(0.9배), 가장 높은 섬 그림의 비율
    for (let x = ISLAND.x - ISLAND.w * 0.42; x < ISLAND.x + ISLAND.w * 0.42; x += 20) for (let y = top; y < ISLAND.y; y += 20) if (!box.some(b => x > b[0] && x < b[1] && y > b[2] && y < b[3])) bad.push(`${Math.round(x)},${Math.round(y)}`)
    expect(bad).toEqual([])
  })
  it('구름은 양쪽으로 걷힌다', () => { expect(CLOUDS.filter(c => c.to < 0).length).toBeGreaterThan(2); expect(CLOUDS.filter(c => c.to > 0).length).toBeGreaterThan(2) })
})

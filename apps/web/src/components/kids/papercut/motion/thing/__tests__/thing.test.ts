import { describe, expect, it } from 'vitest'
import { PART_USES, validateSequence } from '../../castle/sequence'
import { BEASTS, RIDES, THING_CATALOG, THING_PARTS, THING_SEQUENCES, TUNES, WEARS, isBeast, isRide, isSnack, isTune, isWear } from '../parts'
import beast from '../beast-atlas.json'
import ride from '../ride-atlas.json'
import tune from '../tune-atlas.json'
import wear from '../wear-atlas.json'

describe('탈것 · 먹을 것 · 동물 · 문', () => {
  it('있는 부품·동작만 부르고 6초 안이며, 부품마다 쓰는 자리가 셋 이상', () => { for (const s of Object.values(THING_SEQUENCES)) { expect(validateSequence(s, THING_CATALOG)).toEqual([]); expect(s.ms).toBeLessThanOrEqual(6000) } for (const p of Object.values(THING_PARTS)) { expect(new Set(p.uses).size).toBeGreaterThanOrEqual(3); for (const u of p.uses) expect(PART_USES).toContain(u) } })
  it('이름을 다 들은 뒤(0.83초)에 움직인다', () => { for (const s of Object.values(THING_SEQUENCES)) for (const x of s.steps) if (x.part !== 'line') expect(x.at).toBeGreaterThanOrEqual(830) })
  it('그림이 있는 낱말마다 몸짓이 있고, 한 낱말은 한 틀에만 있다', () => { expect(Object.keys(RIDES).sort()).toEqual(Object.keys(ride.frames).sort()); expect(Object.keys(BEASTS).sort()).toEqual(Object.keys(beast.frames).sort()); for (const w of [...Object.keys(RIDES), ...Object.keys(BEASTS), 'banana', 'apple']) expect([isRide(w), isSnack(w), isBeast(w)].filter(Boolean)).toHaveLength(1) })
  it('소리 나는 것 · 입고 쓰는 것도 그림과 몸짓이 짝이 맞고(활 · 헬멧 껍데기는 딸린 조각), 다른 틀과 겹치지 않는다', () => { expect([...Object.keys(TUNES), 'bow'].sort()).toEqual(Object.keys(tune.frames).sort()); expect([...Object.keys(WEARS), 'helmetOn'].sort()).toEqual(Object.keys(wear.frames).sort()); for (const w of [...Object.keys(TUNES), ...Object.keys(WEARS)]) expect([isRide(w), isSnack(w), isBeast(w), isTune(w), isWear(w)].filter(Boolean)).toHaveLength(1) })
})

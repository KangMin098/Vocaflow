import { describe, expect, it } from 'vitest'
import { WHOS } from '../../grow/cast'
import { ANSWER_S } from '../../grow/react'
import { actAt, lifeNow, TURN_S } from '../home-life'
import { TIMES, WEATHERS } from '../home-plan'
import { landTargets, partAt, pick, TOUCH_S } from '../home-touch'

describe('살아 있는 홈', () => {
  it('때와 날씨마다 네 차례 안에 그때의 짓이 온다. 서로 보기는 모두가 같은 차례에 한다', () => {
    for (const t of TIMES) for (const w of WEATHERS) { const seen = new Set(Array.from({ length: 24 }, (_, n) => actAt(n, 0, t, w, true))); expect(seen.has('pair')).toBe(true); expect(seen.has('own')).toBe(true); if (t === 'night') expect(seen.has('yawn') || seen.has('stars')).toBe(true); if (w === 'rain') expect(seen.has('palm') || seen.has('cover')).toBe(true); if (w === 'rain' || w === 'snow') expect(seen.has('sit')).toBe(false) }
    for (const i of [0, 1, 2]) expect(actAt(1, i, 'day', 'clear', true)).toBe('pair')
  })
  it('혼자면 서로 보기를 하지 않는다', () => { for (let n = 0; n < 40; n++) expect(actAt(n, 0, 'day', 'clear', false)).not.toBe('pair') })
  it('짓 사이에 쉰다', () => { const k = Array.from({ length: 200 }, (_, n) => lifeNow(1.2 + (n / 200) * TURN_S, 0, 'day', 'clear', false).k); expect(k.filter(v => v >= 1).length / k.length).toBeGreaterThan(0.3) })
})
describe('누르면 낱말 하나', () => {
  const land = landTargets(3, 'day', 'clear')
  it('배운 낱말만 답한다', () => { expect(pick(land, 196, 898, () => false)).toBeNull(); expect(pick(land, 196, 898, w => w === 'flower')?.word).toBe('flower'); expect(pick(land, 196, 898, w => w === 'grass')?.word).toBe('grass') })
  it('비 오는 하늘은 rain, 밤하늘은 star', () => { expect(pick(landTargets(3, 'day', 'rain'), 700, 200, w => ['rain', 'sky'].includes(w))?.word).toBe('rain'); expect(pick(landTargets(3, 'night', 'clear'), 900, 200, w => ['star', 'sky'].includes(w))?.word).toBe('star') })
  it('머리 · 손 · 발을 가른다', () => { for (const g of [1, 2, 3] as const) expect([0.9, 0.5 - (g === 1 ? 0.12 : 0), 0.05].map(r => partAt(r, g))).toEqual(['head', 'hand', 'foot']) })
  it('한 번은 2초 안이다. 답 몸짓은 1.6초 안이다', () => { expect(TOUCH_S).toBeLessThan(2); for (const v of Object.values(ANSWER_S)) expect(v).toBeLessThanOrEqual(1.6); expect(WHOS).toHaveLength(12) })
})

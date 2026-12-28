// 말의 길이에 몸짓을 맞추는 셈(voice-window)
import { describe, expect, it } from 'vitest'
import type { Sequence } from '../castle/sequence'
import THING from '../thing/thing-sequences.json'
import WEATHER from '../weather/weather-sequences.json'
import { paced, trimmed, windowOf } from '../voice-window'

const all = [...Object.values(THING), ...Object.values(WEATHER)].filter(q => typeof q === 'object' && 'steps' in q) as Sequence[]
describe('voice-window', () => {
  it('앞뒤의 빈 소리를 뺀 때를 찾는다', () => {
    const rate = 24_000, d = new Float32Array(rate * 1.2); for (let i = rate * 0.3; i < rate * 0.8; i++) d[i] = 0.3 * Math.sin(i / 8)
    const w = windowOf(d, rate); expect(w?.start).toBeCloseTo(0.3, 1); expect(w?.end).toBeCloseTo(0.8, 1); expect(windowOf(new Float32Array(rate), rate)).toBeNull()
  })
  it('몸짓은 말이 끝난 뒤에 서고, 어떤 길이에도 장면은 길어지지 않으며 차례가 같다', () => {
    expect(all.length).toBeGreaterThan(10)
    for (const q of all) for (const end of [0.4, 0.9, 1.1, 1.6, 2.6]) {
      const p = paced(q, { start: 0.1, end }), at = p.steps.map(s => s.at)
      expect(p.ms).toBe(q.ms); expect(at.every((v, i) => !i || v >= at[i - 1])).toBe(true); expect(Math.max(...at)).toBeLessThanOrEqual(q.ms)
      if (end <= 1.0) expect(Math.min(...at.filter(Boolean))).toBeGreaterThanOrEqual(end * 1000)
    }
  })
  it('소리가 없는 낱말은 빈 기다림을 줄인다', () => { for (const q of all) { const p = paced(q, { start: 0, end: 0, missing: true }); expect(p.ms).toBeLessThan(q.ms); expect(Math.min(...p.steps.filter(s => s.at).map(s => s.at))).toBeGreaterThan(300) } })
  it('빈 앞뒤를 잘라도 말은 그대로 남는다', () => {
    const rate = 1000, d = new Float32Array(3000); for (let i = 1980; i < 2620; i++) d[i] = 0.5
    const t = trimmed(d, rate, { start: 1.98, end: 2.62 }), v = new DataView(t.bytes.buffer); expect(t.voice.start).toBeCloseTo(0.06); expect(t.voice.end - t.voice.start).toBeCloseTo(0.64)
    expect(v.getUint32(40, true)).toBe(840 * 2); expect(v.getInt16(44 + 30 * 2, true)).toBe(0); expect(v.getInt16(44 + 100 * 2, true)).toBeGreaterThan(16000)
  })
  it('재지 못했으면 정해 둔 시간표 그대로다', () => { expect(paced(all[0], null)).toBe(all[0]) })
})

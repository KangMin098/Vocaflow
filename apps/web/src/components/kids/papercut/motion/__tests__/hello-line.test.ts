// 새 무리의 첫 말이 놓일 자리(cast/hello-line)와, 목소리가 달라져도 말하는 때를 같게 재는지(voice-window)
import { describe, expect, it } from 'vitest'
import { HELLO_TEXT, helloLine, helloPath } from '../cast/hello-line'
import { frontOf } from '../cast/MeetMoment'
import { windowOf } from '../voice-window'

const RATE = 24_000
const voice = (parts: [number, number][], sec: number, gain = 0.3) => { const d = new Float32Array(sec * RATE); for (const [a, b] of parts) for (let i = Math.round(a * RATE); i < b * RATE; i++) d[i] = gain * Math.sin(i / 8); return d }
describe('새 무리의 첫 말', () => {
  it('색인이 잇기 전에는 말하지 않고, 이으면 그 무리의 글과 소리를 준다', () => {
    expect(helloLine(2, s => s)).toBeNull(); expect(helloLine(2, () => '')).toBeNull()
    for (const g of [1, 2, 3] as const) expect(helloLine(g, s => (s === helloPath(g) ? `https://x/${g}.wav` : s))).toEqual({ text: HELLO_TEXT[g], audio: helloPath(g) })
    expect(Object.values(HELLO_TEXT).every(t => /^[A-Z][a-z ]+!$/.test(t))).toBe(true)
  })
})
describe('배역이 달라도 같은 자로 잰다', () => {
  const near = (gain: number, shape: (d: Float32Array) => void = () => {}) => { const d = voice([[0.4, 0.9]], 1.6, gain); shape(d); return windowOf(d, RATE) }
  it('작은 목소리 · 잔 소음 · 떨어진 딸깍에도 시작과 끝이 그대로다', () => {
    for (const w of [near(0.3), near(0.03), near(0.3, d => { for (let i = 0; i < d.length; i++) d[i] += 0.004 * Math.sin(i * 1.7) }), near(0.3, d => { for (let i = 0; i < 100; i++) { d[1200 + i] = 0.6; d[d.length - 1200 + i] = 0.6 } })]) { expect(w?.start).toBeCloseTo(0.4, 1); expect(w?.end).toBeCloseTo(0.9, 1) }
  })
  it('말 사이의 쉼을 갈라, 그동안 입을 다물게 한다', () => { const w = windowOf(voice([[0.1, 0.6], [1, 1.5]], 2), RATE); expect(w?.talk).toHaveLength(2); expect(w?.talk?.[0][1]).toBeCloseTo(0.6, 1); expect(w?.talk?.[1][0]).toBeCloseTo(1, 1) })
  it('낱말 끝의 짧은 자음은 자르지 않는다', () => { const w = windowOf(voice([[0.1, 0.4], [0.5, 0.53]], 1), RATE); expect(w?.end).toBeCloseTo(0.53, 1) })
})

describe('만나는 장면에서 앞에 선 아이', () => {
  it('보이는 아이가 되는 아이다: 나이대 차례로 서면 그 첫째, 차례가 맞지 않으면 정한 첫째', () => {
    expect(frontOf(1, ['tug', 'fen', 'pip', 'zig'])).toBe('tug'); expect(frontOf(1)).toBe('pip'); expect(frontOf(2, ['tug', 'fen', 'pip', 'zig'])).toBe('bix')
  })
})

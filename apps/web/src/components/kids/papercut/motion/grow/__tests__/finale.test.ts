import { describe, expect, it } from 'vitest'
import { ENDING_S, finaleMates } from '../finale'
import sequences from '../../symbol/symbol-sequences.json'

type Seq = { ms: number; steps: { at: number; part: string; move: string }[] }
describe('마침의 몸짓', () => {
  it('보는 시간을 늘리지 않는다: 장면의 시간표 안에서 끝난다', () => { for (const [name, what] of [['symbol-unit', 'unit'], ['symbol-level', 'level'], ['symbol-level', 'island']] as const) { const q = (sequences as unknown as Record<string, Seq>)[name], at = q.steps.find(s => s.part === 'pip' && s.move === 'cheer')!.at; expect(ENDING_S[what] * 1000).toBeLessThanOrEqual(q.ms - at) } })
  it('시간표의 길이는 그대로다', () => { expect((sequences as unknown as Record<string, Seq>)['symbol-unit'].ms).toBe(2500); expect((sequences as unknown as Record<string, Seq>)['symbol-level'].ms).toBe(4000) })
  it('곁 친구는 셋째 무리에서 먼저 올려다보고 나중에 기뻐한다', () => { const a = finaleMates(3, 'level', 1.2), b = finaleMates(3, 'level', 2.4); expect(a.gaze).toBeGreaterThan(0.9); expect(a.joy).toBe(0); expect(b.joy).toBe(1) })
})

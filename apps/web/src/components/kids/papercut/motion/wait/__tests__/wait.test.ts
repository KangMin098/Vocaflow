import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { conchAt, LOOP_S, peekAt, WAIT_ART, WAITS } from '../wait-scene'
import { actingState, WAIT_LABEL } from '../WaitStage'

const PUB = join(process.cwd(), 'public')
describe('비는 화면', () => {
  it('상태마다 그림이 있고, 한 바퀴가 서두르지 않는다', () => {
    for (const s of WAITS) { expect(LOOP_S[s]).toBeGreaterThanOrEqual(6); for (const u of WAIT_ART[s]) expect(existsSync(join(PUB, u)), u).toBe(true) }
  })
  it('화면 읽기의 말은 영어이고, 수 · 재촉 · 꾸짖음이 없다', () => {
    for (const s of WAITS) { expect(WAIT_LABEL[s]).toMatch(/^[A-Z][A-Za-z ,.]+$/); expect(WAIT_LABEL[s]).not.toMatch(/hurry|quick|wrong|fail|error|oops|sorry|\d|left|more/i) }
  })
  it('빈 책 뒤에서 양쪽으로 내다보고, 바퀴의 끝과 처음이 이어진다', () => {
    const v = Array.from({ length: 160 }, (_, i) => peekAt((i / 160) * LOOP_S.late)); expect(Math.max(...v)).toBeCloseTo(1); expect(Math.min(...v)).toBeCloseTo(-1); expect(peekAt(LOOP_S.late - 0.001)).toBeCloseTo(peekAt(0), 2)
    for (let i = 1; i < v.length; i++) expect(Math.abs(v[i] - v[i - 1])).toBeLessThan(0.2)
  })
  it('소라는 귀에 있거나 손에 있다: 흔드는 동안에는 귀에 대지 않는다', () => {
    for (let t = 0; t < LOOP_S.quiet; t += 0.05) { const c = conchAt(t); if (c.shake > 0.5) expect(c.ear).toBeLessThan(0.1) }
    expect(conchAt(LOOP_S.quiet - 0.01).ear).toBeGreaterThan(0.9)
  })
  it('끊긴 다리에서 다시 해 보는 사이에는 무대가 바뀌지 않는다', () => {
    expect(actingState('late', 1000, 200)).toBe('away'); expect(actingState('late', 5000, 200)).toBe('late'); expect(actingState('done', 1000, 200)).toBe('done')
  })
})

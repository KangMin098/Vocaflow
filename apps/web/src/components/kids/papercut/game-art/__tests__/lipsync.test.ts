// apps/web/src/components/kids/papercut/game-art/__tests__/lipsync.test.ts
import { describe, expect, it } from 'vitest'
import { MOUTH_CYCLE, MOUTH_STEP_MS, mouthFramesReady } from '../lipsync'
import { PIP_POSE } from '../registry'

describe('핍 입 모양 돌리기', () => {
  it('같은 모양이 이어지지 않는다(한 바퀴 끝 → 처음 포함)', () => {
    for (let i = 0; i < MOUTH_CYCLE.length; i++) expect(MOUTH_CYCLE[i]).not.toBe(MOUTH_CYCLE[(i + 1) % MOUTH_CYCLE.length])
  })

  it('모든 모양은 자세 이름표에 있고, 입 셋과 닫힌 입(idle)을 다 쓴다', () => {
    for (const p of MOUTH_CYCLE) expect(PIP_POSE[p]).toBeTruthy()
    expect(new Set(MOUTH_CYCLE)).toEqual(new Set(['mouth-a', 'mouth-o', 'mouth-e', 'idle']))
  })

  it('한 박자는 말소리 음절 길이 안쪽(80~200ms)', () => {
    expect(MOUTH_STEP_MS).toBeGreaterThanOrEqual(80)
    expect(MOUTH_STEP_MS).toBeLessThanOrEqual(200)
  })

  it('입 그림이 하나라도 빠지면 돌리지 않는다(원래 자세 유지)', () => {
    const all = new Set(['pip-mouth-a', 'pip-mouth-o', 'pip-mouth-e', 'pip-pose-idle'])
    expect(mouthFramesReady(k => all.has(k))).toBe(true)
    all.delete('pip-mouth-e')
    expect(mouthFramesReady(k => all.has(k))).toBe(false)
  })
})

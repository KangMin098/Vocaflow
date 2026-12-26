import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

import { IMPRINT_ROOTS, ROOT_IDS } from '../roots'
import { frameOfStep, stepOfFrame, TOOL_FRAMES, toolBuildOf, toolSteps } from '../tool-scene'

const seg = (...s: [boolean, boolean, boolean][]) => ({ cells: s.map((x) => ({ seg: x })) }) as never

describe('네 도구 장면', () => {
  it('걸음 셋의 글자는 원장 act 를 자른 것이다 — 이어 붙이면 같다', () => {
    for (const r of IMPRINT_ROOTS) {
      const st = toolSteps(r.id)
      expect(st, r.id).toHaveLength(3)
      expect(st.join(' ')).toBe(r.act)
      expect(st.every(Boolean)).toBe(true)
    }
  })
  it('걸음과 장이 서로 맞는다', () => {
    expect([0, 1, 2, 3].map(frameOfStep)).toEqual([0, 16, 31, TOOL_FRAMES - 1])
    expect([0, 1, 16, 17, 31, 32, 47].map(stepOfFrame)).toEqual([0, 1, 1, 2, 2, 3, 3])
  })
  it('부품은 그 뿌리의 기록에서만 놓이고, 다음 부품 하나를 말한다', () => {
    expect(toolBuildOf(seg([false, false, false]))).toMatchObject({ cell: 0, next: expect.stringContaining('받침') })
    expect(toolBuildOf(seg([true, false, false], [false, false, false]))).toMatchObject({ cell: 1, next: expect.stringContaining('혼자') })
    expect(toolBuildOf(seg([true, false, true]))).toMatchObject({ cell: 5, next: expect.stringContaining('혼자') })
    expect(toolBuildOf(seg([true, false, true], [false, true, false]))).toMatchObject({ cell: 7, next: null, say: expect.stringContaining('0 / 2') })
  })
  it('그림 열두 장이 있고 가볍다(한 장 260KB 아래)', () => {
    for (const r of ROOT_IDS) for (const k of ['l', 's', 'build']) {
      const f = path.join(process.cwd(), 'public/csat/tools', `${r}-${k}.webp`)
      expect(existsSync(f), f).toBe(true)
      expect(readFileSync(f).byteLength).toBeLessThan(260 * 1024)
    }
  })
})

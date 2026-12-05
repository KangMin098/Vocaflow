// apps/web/src/lib/learner/__tests__/v-level-diagnosed.test.ts
import { describe, expect, it } from 'vitest'
import { effectiveVLevel, isVLevelDiagnosed } from '../v-level-diagnosed'

describe('isVLevelDiagnosed', () => {
  it('프로필 없음 · 레벨 0 · 시각 없음 = 미진단', () => {
    expect(isVLevelDiagnosed(null)).toBe(false)
    expect(isVLevelDiagnosed({ current_v_level: 0, v_level_diagnosed_at: null })).toBe(false)
    expect(isVLevelDiagnosed({ current_v_level: null })).toBe(false)
  })
  it('V0 으로 진단받은 학습자(시각 있음)는 진단됨', () => {
    expect(isVLevelDiagnosed({ current_v_level: 0, v_level_diagnosed_at: '2026-12-01T00:00:00Z' })).toBe(true)
  })
  it('시각이 없어도 레벨 > 0 이면 진단됨', () => {
    expect(isVLevelDiagnosed({ current_v_level: 5, v_level_diagnosed_at: null })).toBe(true)
  })
})

describe('effectiveVLevel', () => {
  it('미진단은 null', () => {
    expect(effectiveVLevel({ current_v_level: 0 })).toBeNull()
    expect(effectiveVLevel(undefined)).toBeNull()
  })
  it('V0 진단은 0, 그 밖은 레벨', () => {
    expect(effectiveVLevel({ current_v_level: 0, v_level_diagnosed_at: 'x' })).toBe(0)
    expect(effectiveVLevel({ current_v_level: null, v_level_diagnosed_at: 'x' })).toBe(0)
    expect(effectiveVLevel({ current_v_level: 7 })).toBe(7)
  })
})

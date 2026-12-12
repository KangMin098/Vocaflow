// apps/web/src/lib/play-content/__tests__/growth-stage.test.ts
import { describe, expect, it } from 'vitest'
import { skillStage, type PlayGrowth } from '../growth'

const g = (total: number, week: number | null = null, lastWeek: number | null = null): PlayGrowth => ({
  skills: { listen: { total, today: 0, week: 0 }, speak: { total, today: 0, week: 0 }, read: { total: 0, today: 0, week: 0 }, write: { total: 0, today: 0, week: 0 } },
  words: { known: 0, met: 0, next: 10, previous: 0 }, listening: { week, lastWeek }, daysThisWeek: 0,
})

describe('skill stages', () => {
  it('climbs seed → fruit by practice for speaking', () => {
    expect([0, 10, 40, 100, 250].map(n => skillStage('speak', g(n)).name)).toEqual(['씨앗', '새싹', '줄기', '꽃', '열매'])
    expect(skillStage('speak', g(45)).next).toBe(100)
    expect(skillStage('speak', g(250)).next).toBeNull()
  })
  it('holds listening at stage 3 until first-try listening reaches 70%', () => {
    expect(skillStage('listen', g(150))).toMatchObject({ stage: 3, gated: true })
    expect(skillStage('listen', g(150, 60))).toMatchObject({ stage: 3, gated: true })
    expect(skillStage('listen', g(150, null, 75))).toMatchObject({ stage: 4, gated: false })
    expect(skillStage('listen', g(250, 80))).toMatchObject({ stage: 5, name: '열매' })
  })
})

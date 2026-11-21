// apps/web/src/lib/csat/map/v5/__tests__/outlook-says.test.ts
//
// 「계획 진행」 · 목표 줄의 화면 말(outlook-says.ts) — 계산값은 그대로이고 표시만 바뀐다(작업 F B-1 2라운드 · S-1 · S-2 · S-3 · S-8).
// 해당 상황이 아니면 전망 계산의 말을 그대로 돌려준다(기존 화면 그대로).

import { describe, expect, it } from 'vitest'

import { composeGoalReach } from '../compose'
import { aboveTargetSays, NO_CELLS_REASON, outlookSays, PERIOD_SHORT_SAYS, periodTooShort, WEEKLY_LEVER, ON_TRACK_REASON, UNSAVED_PLAN_REASON } from '../outlook-says'
import { base, EXAMS, kiceScenes, rec, items, sheetOf } from './bases.fixtures'

describe('해당 상황이 아니면 그대로', () => {
  it('기존 장면 — 이유 · 수단 · 이름이 전망 계산과 같다', () => {
    for (const [name, input] of Object.entries(kiceScenes())) {
      const v = composeGoalReach(input)
      const says = outlookSays(v, input.goal?.targetGrade ?? null)
      if (!v.outlook) { expect(says, name).toBeNull(); continue }
      if (says?.why) continue
      // LONG_B 4 — 계획을 저장하기 전에는 「진행이 계획을 따라가고 있어요」 를 배분만 말하는 문장으로 바꾼다(나머지는 그대로)
      const reasons = v.planFrozen || v.stage !== 'ready' ? v.outlook.reasons : v.outlook.reasons.map((r) => (r === ON_TRACK_REASON ? UNSAVED_PLAN_REASON : r))
      expect(says, name).toEqual({ reasons, levers: v.outlook.levers, why: null })
    }
  })
  it('계산값을 바꾸지 않는다(입력 view 를 고치지 않음)', () => {
    const v = composeGoalReach(kiceScenes().planned)
    const before = JSON.stringify(v)
    outlookSays(v, 3); aboveTargetSays(v, 3)
    expect(JSON.stringify(v)).toBe(before)
  })
})

describe('S-1 채울 칸 0 인데 점수가 목표 미만', () => {
  it('칸은 다 안정 · 점수는 미달 — 「채울 칸이 남아 있지 않아요」 대신 까닭', () => {
    const sheet = sheetOf('kice3', 3, 'a', '2026-10-20', [])
    const v = composeGoalReach(base({ records: [sheet], scores: [{ takenAt: sheet.takenAt, total: 61, grade: null, source: 'sheet' }] }))
    expect(v.gap?.order).toEqual([])
    expect(v.outlook?.reasons).toContain(NO_CELLS_REASON)
    const says = outlookSays(v, 3)!
    expect(says.why).toBe('cells_met_score_short')
    expect(says.reasons).not.toContain(NO_CELLS_REASON)
  })
  it('점수도 목표 이상이면 그대로(「채울 칸이 남아 있지 않아요」)', () => {
    const sheet = sheetOf('kice3', 3, 'a', '2026-10-20', [])
    const v = composeGoalReach(base({ records: [sheet], scores: [{ takenAt: sheet.takenAt, total: 82, grade: null, source: 'sheet' }] }))
    expect(outlookSays(v, 3)!.why).toBeNull()
  })
})

describe('S-3 남은 주가 2주 미만', () => {
  it('「주간 시간 늘리기」 를 빼고 까닭을 더한다', () => {
    const sheet = rec('e', '2026-10-30', 'kice3', [items('R3-D2', 1, 3), items('R2-D2', 1, 3)])
    const v = composeGoalReach(base({ records: [sheet], goal: { targetGrade: 3, targetDate: '2026-11-10', weeklyMinutes: 300, versionId: 1 } }))
    expect(periodTooShort(v)).toBe(true)
    expect(v.outlook?.levers).toContain(WEEKLY_LEVER)
    const says = outlookSays(v, 3)!
    expect(says.levers).not.toContain(WEEKLY_LEVER)
    expect(says.reasons.at(-1)).toContain('주간 시간을 늘려도 배분되지 않아요')
  })
})

describe('S-3 남은 날이 한 주도 안 됨(엿새)', () => {
  it('「0주」 라고 하지 않고 「2주가 안 남아」 로 말한다', () => {
    const sheet = rec('e', '2026-10-30', 'kice3', [items('R3-D2', 1, 3), items('R2-D2', 1, 3)])
    const v = composeGoalReach(base({ records: [sheet], goal: { targetGrade: 3, targetDate: '2026-11-07', weeklyMinutes: 300, versionId: 1 } }))
    expect(v.alloc?.weeksAvailable).toBe(0)
    expect(periodTooShort(v)).toBe(true)
    const says = outlookSays(v, 3)!
    expect(says.reasons).toContain(PERIOD_SHORT_SAYS)
    expect(says.reasons.join(' ')).not.toContain('0주')
    expect(PERIOD_SHORT_SAYS).toContain('목표일까지 2주가 안 남아')
  })
})

describe('S-8 실제 점수가 목표보다 높다', () => {
  it('지금 2등급 · 목표 3등급 → 말한다 · 같거나 낮으면 null', () => {
    const v = composeGoalReach(base({ scores: [{ takenAt: '2026-10-20T03:00:00.000Z', total: 85, grade: null, source: 'sheet' }], exams: EXAMS }))
    expect(aboveTargetSays(v, 3)).toContain('목표(3등급)보다 이미 높아요')
    expect(aboveTargetSays(v, 2)).toBeNull()
    expect(aboveTargetSays(v, null)).toBeNull()
  })
})

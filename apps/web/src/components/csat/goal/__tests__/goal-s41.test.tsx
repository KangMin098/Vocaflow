// apps/web/src/components/csat/goal/__tests__/goal-s41.test.tsx
// S41 — 첫 응답지 안내 한 줄 · 앞 단계에 넘어간 단계의 말 · 「고3 · 수능 기준만」 화면.
import { describe, expect, it } from 'vitest'

import { basisInfo } from '@/lib/csat/map/v5/basis'
import type { LearnerRecord } from '@/lib/csat/map/v5/cells'
import { composeGoalReach } from '@/lib/csat/map/v5/compose'
import { base, items, rec } from '@/lib/csat/map/v5/__tests__/bases.fixtures'

import { GoalReachScreen } from '../GoalReachScreen'
import { renderScreen } from './bank-golden.fixture'

const one = rec('a', '2026-10-30', 'kice3', [items('R3-D2', 1, 3), items('R2-D2', 4, 0), items('V2-D2', 2, 0)])
const two = rec('b', '2026-10-31', 'kice3', [items('R3-D2', 1, 3, 'b')])
const html = (records: LearnerRecord[], extra: Record<string, unknown> = {}) => renderScreen(GoalReachScreen as never, { initial: composeGoalReach(base({ records })), ...extra })
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

describe('첫 응답지 안내', () => {
  it('응답지 한 장이고 확인할 칸이 있으면 한 줄 · 두 장이면 없다', () => {
    expect(html([one])).toContain('<p class="mt-1" role="note" data-testid="gap-first-sheet">응답지 한 장으로는 대부분 확인할 칸이에요 — 두세 장을 넣으면 약한 칸이 가려져요.</p>')
    expect(html([one, two])).not.toContain('data-testid="gap-first-sheet"')
  })
})

describe('앞 단계에 넘어간 단계', () => {
  it('채울 칸이 앞 단계에 모두 들어가면 「모두 안정」 이라고 하지 않는다', () => {
    // 지금 3등급 · 목표 1등급 — 1등급 단계의 안정 아닌 칸이 모두 2등급 단계에 먼저 들어간다
    const v = composeGoalReach(base({ records: [one], goal: { targetGrade: 1, targetDate: '2026-12-27', weeklyMinutes: 300, versionId: 1 }, scores: [{ takenAt: '2026-10-30T03:00:00.000Z', total: 75, grade: 3, source: 'score_only' }] }))
    const empty = v.gap!.steps.filter((s) => s.toFill.length === 0)
    expect(empty.some((s) => s.marginStable < s.marginTotal)).toBe(true)
    const out = renderScreen(GoalReachScreen as never, { initial: v })
    for (const s of empty) {
      const said = s.marginStable < s.marginTotal ? '이 등급에 필요한 칸은 앞 단계에 모두 들어 있어요.' : '이 등급의 칸은 모두 안정이에요.'
      expect(out).toMatch(new RegExp(`data-testid="gap-step-${s.grade}"[\\s\\S]*?data-testid="gap-step-empty">${esc(said)}</p>`))
    }
  })
})

describe('고3 · 수능 기준만(S41 · 기본 꺼짐)', () => {
  const info = basisInfo([], [{ track: 'kice3', takenAt: '2026-10-30T03:00:00.000Z' }])
  it('켜면 기준 바꾸기 · 다른 기준 제안이 없고 한 줄로 밝힌다', () => {
    const on = html([one], { basis: info, kice3Only: true })
    expect(on).not.toContain('data-testid="basis-change"')
    expect(on).not.toContain('data-testid="basis-suggest"')
    expect(on).toContain('data-testid="basis-kice3-only">지금은 고3 · 수능 기준만 열려 있어요. 고1 · 고2 기준은 준비가 끝나면 열어요.</p>')
  })
  it('끄면(기본) 지금과 같다 — 기준 바꾸기가 있고 그 한 줄이 없다', () => {
    const off = html([one], { basis: info })
    expect(off).toContain('data-testid="basis-change"')
    expect(off).not.toContain('basis-kice3-only')
  })
})

describe('채울 칸 순서 설명 — 기준표 출처 말이 기준을 따른다(B g1 · g2 품질)', () => {
  it('고3 · 수능은 응시자 통계 모형 · 고1 · 고2 는 학력평가 등급 비율', () => {
    const k = html([one])
    expect(k).toContain('등급별 응시자 통계에 맞춘 모형의 값이고')
    for (const b of ['g1', 'g2'] as const) {
      const g = rec(`h${b}`, '2026-10-30', b, [items('R3-D2', 1, 3), items('R2-D2', 4, 0), items('V2-D2', 2, 0)])
      const out = renderScreen(GoalReachScreen as never, { initial: composeGoalReach(base({ basis: b, records: [g] })), basis: basisInfo([], [{ track: b, takenAt: '2026-10-30T03:00:00.000Z' }]) })
      expect(out).toContain('학력평가의 등급 비율로 만든 값이고')
      expect(out).not.toContain('응시자 통계에 맞춘 모형의 값')
    }
  })
})

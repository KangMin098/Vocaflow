// apps/web/src/components/csat/goal/v2/__tests__/ProgressToGoalV2.test.tsx
import { renderToString } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import { changeSays, leftSays, pointsOf, ProgressToGoalV2 } from '../ProgressToGoalV2'
import { viewOf } from './fixture'
import { roadOf } from '@/lib/csat/map/v5/goal-evidence'

const sr = (id: string, takenAt: string, grade: number | null, total: number | null = null) => ({ id, examLabel: `시험 ${id}`, takenAt, enteredAt: takenAt, total, listening: null, reading: null, grade })
const recs = [sr('b', '2026-10-20', 5), sr('a', '2026-09-20', 6), sr('c', '2026-11-10', null, null)]

describe('ProgressToGoalV2', () => {
  it('등급 점은 시각 순 · 등급 없는 기록은 뺀다 · 지난 번 대비', () => {
    const p = pointsOf(recs as never)
    expect(p.map((x) => x.grade)).toEqual([6, 5])
    expect(changeSays(p)).toBe('지난 번보다 1등급 올랐어요 (6등급 → 5등급)')
    expect(changeSays(p.slice(0, 1))).toBeNull()
  })
  it('남은 것 한 줄은 약한 학습자에게만', () => {
    expect(leftSays(6, 2, 2)).toBe('목표까지 남은 것: 남은 자리 2개 · 등급 4단계')
    expect(leftSays(3, 2, 6)).toBe('목표까지 남은 것: 남은 자리 6개 · 등급 1단계')
    expect(leftSays(3, 2, 2)).toBeNull()
    expect(leftSays(2, 2, 14)).toBe('등급은 목표 등급이지만 아직 안정 전이에요 — 남은 것: 남은 자리 14개')
    expect(leftSays(1, 2, 0)).toBeNull()
  })
  it('그래프 · 목표선 · 표 대안 · 남은 것', () => {
    const v = viewOf({ gap: { targetGrade: 2, order: [{ cell: 'R3-D2' }] }, reached: { cellsMet: false, scoreMet: false } })
    const html = renderToString(<ProgressToGoalV2 view={v} scoreRecords={recs as never} />)
    expect((html.match(/data-testid="progress-v2-point"/g) ?? []).length).toBe(2)
    expect(html).toContain('progress-v2-target')
    expect(html).toMatch(/<table class="sr-only"/)
    // 남은 자리는 길과 같은 수(목표 등급 필수 자리 중 안정 전) — gap.order 길이가 아니다
    expect(html).toContain(`목표까지 남은 것: 남은 자리 ${roadOf(v, null).missing.length}개 · 등급 3단계`)
    expect(html).not.toContain('progress-v2-reached')
  })
  it('도달이면 도달 표시 · 남은 것 없음', () => {
    const html = renderToString(<ProgressToGoalV2 view={viewOf({ gap: { targetGrade: 5, order: [] }, reached: { cellsMet: true, scoreMet: true } })} scoreRecords={recs as never} />)
    expect(html).toContain('목표 조건을 모두 채웠어요')
    expect(html).not.toContain('progress-v2-left')
  })
  it('기록이 없으면 빈 안내', () => {
    expect(renderToString(<ProgressToGoalV2 view={viewOf({ reached: { cellsMet: false, scoreMet: null } })} scoreRecords={[]} />)).toContain('progress-v2-empty')
  })
})

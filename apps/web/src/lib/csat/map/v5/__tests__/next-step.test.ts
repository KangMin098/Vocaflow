// apps/web/src/lib/csat/map/v5/__tests__/next-step.test.ts
// LONG_B 4단계 — 맨 위 「다음에 할 것」 한 줄: 단계마다 하나만 · 그 자리로 가는 링크.
import { describe, expect, it } from 'vitest'

import type { WeekTask } from '../bank'
import { nextStepOf } from '../next-step'

const v = (over: Partial<Parameters<typeof nextStepOf>[0]> = {}) => ({ stage: 'ready' as const, planFrozen: true, planChange: null, checkpoints: [], ...over }) as Parameters<typeof nextStepOf>[0]
const lesson = (n: number): WeekTask => ({ kind: 'bank', cell: 'R3-D2', productId: 'p', title: '주제 · 요지', perWeek: 4, doneThisWeek: 4 - n, next: Array.from({ length: n }, () => ({}) as never), total: 8, finished: 4 - n })

describe('다음에 할 것(nextStepOf)', () => {
  it('처음 — 목표 → 응답지 → 계획 저장', () => {
    expect(nextStepOf(v({ stage: 'need_goal' })).key).toBe('goal')
    expect(nextStepOf(v({ stage: 'need_record' }))).toMatchObject({ key: 'sheet', href: '#rec-h' })
    expect(nextStepOf(v({ stage: 'need_sheet' })).key).toBe('sheet')
    expect(nextStepOf(v({ planFrozen: false }))).toMatchObject({ key: 'save_plan', href: '#plan-h', says: '아래 계획을 확인하고 「이 계획으로 시작」 을 눌러요 — 시작해야 이번 주에 할 것이 나와요.' })
  })
  it('저장 뒤 — 계획 고치기 물음 > 2주 점검 > 이번 주 꼭지 > 연습과 한 것 표시', () => {
    expect(nextStepOf(v({ planChange: { added: ['R3-D2'], removed: [], goalChanged: false, key: 'k' }, checkpoints: [{} as never] })).key).toBe('plan_change')
    expect(nextStepOf(v({ checkpoints: [{} as never, {} as never] }), [lesson(2)])).toMatchObject({ key: 'checkpoints', href: '#chk-h', says: '2주 점검 2칸을 골라요 — 다 고르면 다음 주기의 「이번 주에 할 것」 이 나와요.' })
    expect(nextStepOf(v(), [{ kind: 'outside', cell: 'R2-D2', itemsPerWeek: 8 }, lesson(3)])).toMatchObject({ key: 'lesson', href: '#week-tasks-h', says: '이번 주 꼭지를 풀어요 — 교재 「주제 · 요지」 3꼭지가 남았어요.' })
    expect(nextStepOf(v(), [lesson(0)]).key).toBe('practice')
    expect(nextStepOf(v(), null).key).toBe('practice')
  })
})

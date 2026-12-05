// apps/web/src/lib/csat/map/v5/next-step.ts
//
// 「다음에 할 것」 한 줄(LONG_B 4단계 · 처음 온 학습자의 눈으로 본 화면 점검) — 순수 함수. 계산값은 바꾸지 않는다.
// 화면이 길어(응답지 뒤 약 9,000px) 다음에 할 일이 아래에 묻혔다: 목표를 넣은 뒤 가장 눈에 띄는 단추는 「목표 바꾸기」 였고,
// 응답지를 넣은 뒤 「계획 저장」 은 지도 · 채울 칸 아래에 있었다. 그래서 맨 위에 지금 할 일 하나와 그 자리로 가는 링크를 둔다.

import type { WeekTask } from './bank'
import type { GoalReachView } from './compose'

export type NextStepKey = 'goal' | 'sheet' | 'save_plan' | 'plan_change' | 'checkpoints' | 'lesson' | 'practice'
export interface NextStep { key: NextStepKey; says: string; href: string; cta: string }

export function nextStepOf(v: Pick<GoalReachView, 'stage' | 'planFrozen' | 'planChange' | 'checkpoints'>, week: readonly WeekTask[] | null = null): NextStep {
  if (v.stage === 'need_goal') return { key: 'goal', says: '목표 등급 · 목표일 · 주간 시간을 넣어요.', href: '#goal-h', cta: '목표 넣으러 가기' }
  if (v.stage === 'need_record' || v.stage === 'need_sheet') return { key: 'sheet', says: '밖에서 푼 시험의 응답지 한 장을 넣어요 — 넣으면 칸이 채워지고 계획이 나와요.', href: '#rec-h', cta: '응답지 넣으러 가기' }
  if (!v.planFrozen) return { key: 'save_plan', says: '아래 계획을 확인하고 「이 계획으로 시작」 을 눌러요 — 시작해야 이번 주에 할 것이 나와요.', href: '#plan-h', cta: '계획으로 가기' }
  if (v.planChange) return { key: 'plan_change', says: '채울 칸이 바뀌었어요 — 계획을 고칠지, 지금 계획 그대로 갈지 골라요.', href: '#plan-h', cta: '계획으로 가기' }
  if (v.checkpoints.length > 0) return { key: 'checkpoints', says: `2주 점검 ${v.checkpoints.length}칸을 골라요 — 다 고르면 다음 주기의 「이번 주에 할 것」 이 나와요.`, href: '#chk-h', cta: '2주 점검으로 가기' }
  const lesson = (week ?? []).find((t): t is Extract<WeekTask, { kind: 'bank' }> => t.kind === 'bank' && t.next.length > 0)
  if (lesson) return { key: 'lesson', says: `이번 주 꼭지를 풀어요 — 교재 「${lesson.title}」 ${lesson.next.length}꼭지가 남았어요.`, href: '#week-tasks-h', cta: '이번 주에 할 것으로 가기' }
  return { key: 'practice', says: '이번 주 계획대로 연습하고 「이번 주 한 것 표시」 에서 한 칸을 체크해요.', href: '#plan-h', cta: '계획으로 가기' }
}

/**
 * 길 탭 맨 위의 한 걸음(06 묶음 3 · S3) — 자막 한 줄과 채운 단추 하나. 오늘 꼭지가 있으면 그 꼭지로 바로 간다.
 * 「먼저」 자리의 꼭지가 이번 주 할 일에 있으면 그것, 없으면 이번 주 첫 꼭지. 꼭지가 없으면 nextStepOf 그대로.
 */
export function todayStepOf(v: Pick<GoalReachView, 'stage' | 'planFrozen' | 'planChange' | 'checkpoints'>, week: readonly WeekTask[] | null, firstCell: string | null, cellName: (cell: string) => string): NextStep {
  const base = nextStepOf(v, week)
  if (base.key !== 'lesson') return base
  const tasks = (week ?? []).filter((t): t is Extract<WeekTask, { kind: 'bank' }> => t.kind === 'bank' && t.next.length > 0)
  const t = tasks.find((x) => x.cell === firstCell) ?? tasks[0]
  const n = t.next[0]
  return { key: 'lesson', says: `오늘은 ${cellName(t.cell)}, ${n.unitNo}단원 ${n.lessonNo}꼭지.`, href: `/csat/goal/lesson/${t.productId}/${n.lessonId}`, cta: '풀기' }
}

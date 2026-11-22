// apps/web/src/components/csat/goal/__tests__/goal-run-sweep.test.tsx
// 작업 B 실행 · 관리 화면 점검(B_RUN_SCREENS_SWEEP) — 처음 · 진행 중 · 밀림 · 점검 날 상태를 그려 처음 온 학습자가 읽는 말을 고정한다.
import { describe, expect, it } from 'vitest'

import { composeGoalReach } from '@/lib/csat/map/v5/compose'
import { base, items, rec } from '@/lib/csat/map/v5/__tests__/bases.fixtures'

import { GoalReachScreen, keepAllFailedSays, keepAllProgressSays, monthDay, planDiffSays, replanHowSays } from '../GoalReachScreen'
import { renderScreen } from './bank-golden.fixture'

const P = '31466d25-9ab1-4a5b-b23a-4b86886f722d'
const PLAN_AT = '2026-10-19T03:00:00.000Z'
const at = (d: number) => new Date(Date.parse(PLAN_AT) + d * 86_400_000).toISOString()
const s1 = rec('s1', '2026-10-13', 'kice3', [items('R3-D2', 1, 3), items('R2-D2', 1, 3), items('V2-D2', 1, 1)])
const choices = [{ cell: 'R3-D2' as const, product: { id: P, title: '중심 의미 교재', lessonsPerWeek: 4 } }]
const first = composeGoalReach(base({ records: [s1], asOf: PLAN_AT, choices }))
const frozen = { savedAt: PLAN_AT, goalVersionId: 1, lines: first.lines, alloc: first.alloc! }
const lesson = (n: number, done: boolean) => ({ lessonId: `aaaaaaaa-bbbb-4ccc-8ddd-${String(n).padStart(12, '0')}`, unitNo: 1, lessonNo: n, itemType: 'topic', estMinutes: 8, items: 2, done, correct: done ? 2 : 0, attempted: done ? 2 : 0, lastAt: done ? at(2) : null, closed: false })
const week = [{ kind: 'bank', cell: 'R3-D2', productId: P, title: '중심 의미 교재', perWeek: 4, doneThisWeek: 1, next: [lesson(2, false)], total: 8, finished: 1 }]

describe('처음 — 계획 시작 전', () => {
  it('「계획 진행」 은 「순조」 가 아니라 「시작 전」(B-W7) · 밀림 상자 없음', () => {
    const html = renderScreen(GoalReachScreen as never, { initial: first, hasPlan: false })
    expect(html).toContain('data-testid="outlook-title">계획 진행 — 시작 전')
    expect(html).not.toContain('data-testid="replan"')
  })
})

describe('진행 중 — 이번 주 꼭지 · 한 것 표시', () => {
  const mid = composeGoalReach(base({ records: [s1], asOf: at(3), planAsOf: PLAN_AT, frozen, choices }))
  const html = renderScreen(GoalReachScreen as never, { initial: mid, bank: { offers: {}, week, lessons: { [P]: [lesson(1, true)] } } })
  it('못 다 푼 꼭지가 이어진다는 말 · 한 것 표시가 무엇인지 · 날짜는 「10월 19일부터」', () => {
    expect(html).toContain('data-testid="week-tasks-carry">못 다 푼 꼭지는 없어지지 않고 다음 주에 이어서 나와요.')
    expect(html).toContain('data-testid="progress-how">이번 주에 그 칸을 앱 밖에서 연습했으면 표시해요.')
    expect(html).toContain('1주차(10월 19일부터)')
    expect(html).not.toMatch(/주차\(\d{4}-\d{2}-\d{2}/)
    expect(html).toContain('계획 진행 — 순조')
  })
})

describe('밀림 — 지난주 0% → 계획 다시 짜기', () => {
  const late = composeGoalReach(base({ records: [s1], asOf: at(9), planAsOf: PLAN_AT, frozen, choices }))
  it('제안 글만이 아니라 어디서 무엇을 바꾸는지 · 저장하면 무엇이 달라지는지 · 계획 표로 가는 링크', () => {
    expect(late.replan.some((p) => p.kind === 'more_items')).toBe(true)
    const html = renderScreen(GoalReachScreen as never, { initial: late, bank: { offers: {}, week, lessons: { [P]: [lesson(1, true)] } } })
    expect(html).toContain('밀렸을 때 — 계획 다시 짜기')
    expect(html).toContain('data-testid="replan-more_items">한 주 분량 줄이기 — 위 표의 「주당 문항」(교재 줄은 「주 n꼭지」)을 줄여요.')
    expect(html).toContain('「고친 계획 저장」 을 누르면 이번 주부터 다시 나눠요')
    expect(html).toMatch(/href="#plan-h"[^>]*data-testid="replan-go">계획 표로 가기/)
    expect(html).not.toContain('8문항 기준') // 교재 줄에는 맞지 않는 시작값 숫자를 보이지 않는다
  })
  it('미루기 제안 · 교재 없는 계획', () => {
    expect(replanHowSays({ kind: 'keep_basic', label: '배분하지 못한 2칸을 다음으로 미루기' }, false)).toBe('배분하지 못한 2칸을 다음으로 미루기 — 위 표에서 그 칸의 「넣기」 를 끄면 이번 계획에서 빠지고, 다음에 계획을 고칠 때 다시 넣을 수 있어요.')
    expect(replanHowSays({ kind: 'more_items', label: 'x' }, false)).not.toContain('꼭지')
  })
  it('고쳐 저장한 결과 — 바뀐 주 수와 이번 주 분', () => {
    expect(planDiffSays(late, late)).toBe('주차 배분은 그대로예요.')
    const now = late.progress!.week
    const less = { ...late, alloc: { ...late.alloc!, weeks: late.alloc!.weeks.map((w) => (w.week >= now && w.cells.length ? { ...w, cells: w.cells.slice(0, 1), minutes: 30 } : w)) } }
    const changed = late.alloc!.weeks.filter((w) => w.week >= now && w.cells.length).length
    const was = late.alloc!.weeks.find((w) => w.week === now)!.minutes
    expect(planDiffSays(late, less)).toBe(`주차 배분에서 ${changed}개 주가 바뀌었어요 — 이번 주 ${was}분 → 30분. 아래 「주차 배분」 에서 확인해요.`)
  })
})

describe('점검 날 — 2주 점검', () => {
  const due = composeGoalReach(base({ records: [s1], asOf: at(15), planAsOf: PLAN_AT, frozen, choices }))
  it('점검일은 「11월 2일」 꼴', () => {
    const html = renderScreen(GoalReachScreen as never, { initial: due })
    expect(html).toMatch(/점검일 \d{1,2}월 \d{1,2}일/)
    expect(html).not.toMatch(/점검일 \d{4}-/)
  })
  it('한꺼번에 이어 가기 — 요청 하나(17:35 ⑤) · 진행과 실패 말', () => {
    expect(keepAllProgressSays(11)).toBe('모으는 중인 11칸을 한 번에 저장하고 있어요.')
    expect(keepAllFailedSays(11, null)).toBe('11칸을 저장하지 못했어요. 한 칸도 바뀌지 않았어요 — 단추를 다시 누르면 처음부터 저장해요.')
  })
  it('monthDay', () => { expect(monthDay('2026-01-05')).toBe('1월 5일') })
})

describe('꼭지 화면 — 처음 연 학습자', () => {
  it('풀다가도 돌아갈 길 · 무엇을 하면 되는지 · 영역 이름은 「교재 꼭지」(B-W11)', async () => {
    const { renderToStaticMarkup } = await import('react-dom/server')
    const { BankLessonRunner } = await import('../BankLessonRunner')
    const html = renderToStaticMarkup(<BankLessonRunner lesson={{ ...lesson(1, false), productId: P } as never} items={[]} dropped={0} />)
    expect(html).toMatch(/<a[^>]*data-testid="bank-lesson-back" href="\/csat\/goal">← 학습지도로 돌아가기/)
    expect(html).toContain('data-testid="bank-lesson-how">한 문항씩 답을 고르고 「제출」 해요. 문항을 다 풀어야 마친 꼭지로 세요')
  })
  it('새 화면(screenV2) — 교재 안내 문장을 쉬운 말로 · 꺼짐은 그대로', async () => {
    const { renderToStaticMarkup } = await import('react-dom/server')
    const { BankLessonRunner } = await import('../BankLessonRunner')
    const off = renderToStaticMarkup(<BankLessonRunner lesson={{ ...lesson(1, false), productId: P } as never} items={[]} dropped={0} />)
    const on = renderToStaticMarkup(<BankLessonRunner lesson={{ ...lesson(1, false), productId: P } as never} items={[]} dropped={0} screenV2 />)
    expect(off).toContain('AI 검수만 거쳤어요')
    expect(on).not.toMatch(/AI 검수만 거쳤어요|유형의 평균 난도|이 칸에/)
  })
})

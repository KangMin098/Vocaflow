// apps/web/src/components/csat/goal/__tests__/bank-screen.test.tsx
// 학습지도 계획 화면의 교재 은행 부분(S25 §1 · §2).
//   · 고정본: 교재가 없을 때(bank 없음 · null · 빈 목록) 계획 화면이 글자까지 같다 — S25 착수 때 화면으로 만들고, S37(v5-canon-1.12)에서 「준비 중」 → 「아직 없어요 + 앱 밖에서 할 것」 문구만 바꿔 다시 만들었다
//   · 교재가 있을 때: 자료 칸에 교재 한 줄 · 넣기/빼기 · 사실만 말하는 꼬리표 · 「추정」 · 「AI 검수만」 · 주당 꼭지 수 1~4
//   · 「이번 주에 할 것」: 다음 꼭지와 [풀기] · 교재가 없는 칸은 「앱 밖에서」 · 교재 줄의 진행은 꼭지 수(손 표시 없음)
import fs from 'node:fs'
import path from 'node:path'

import { describe, expect, it } from 'vitest'

import { BANK_NOTE, lessonRowsOf, noOfferSays, offerOf, offersForCell, weekTasksOf } from '@/lib/csat/map/v5/bank'
import type { BankView } from '@/lib/csat/map/v5/bank-server'
import { composeGoalReach, type FrozenPlan } from '@/lib/csat/map/v5/compose'
import { base, items, rec } from '@/lib/csat/map/v5/__tests__/bases.fixtures'

import { GoalReachScreen } from '../GoalReachScreen'
import { renderScreen, VIEW } from './bank-golden.fixture'

const GOLDEN = fs.readFileSync(path.resolve(__dirname, 'goal-screen-no-bank.golden.html'), 'utf8')
const P = '11111111-2222-4333-8444-555555555555'
const L = (n: number) => `aaaaaaaa-bbbb-4ccc-8ddd-${String(n).padStart(12, '0')}`
const offer = offersForCell([offerOf({ id: P, title: '주제 · 요지 연습 1', basis: 'kice3', map_task: 'R3', item_types: ['topic', 'main_point'], units: 2, lessons_per_unit: 4, items_per_lesson: 2, lesson_minutes: 9, passage_band: 'in', passage_vl_avg: 3.1, edition: 1 })!], 'kice3', 'R3-D2')[0]
const render = (extra: Record<string, unknown> = {}) => renderScreen(GoalReachScreen as never, extra)

describe('고정본 — 교재가 없으면 계획 화면이 지금과 글자까지 같다', () => {
  it('bank 없음 · null · 빈 목록', () => {
    // 고정본을 다시 만들 때만: UPDATE_GOLDEN=1 (goal-g1g2-golden 과 같은 방식)
    if (process.env.UPDATE_GOLDEN) fs.writeFileSync(path.resolve(__dirname, 'goal-screen-no-bank.golden.html'), render())
    else expect(render()).toBe(GOLDEN)
    expect(render({ bank: null })).toBe(GOLDEN)
    expect(render({ bank: { offers: {}, week: null, lessons: {} } satisfies BankView })).toBe(GOLDEN)
  })
})

describe('교재가 있는 칸', () => {
  const html = render({ bank: { offers: { 'R3-D2': [offer] }, week: null, lessons: {} } satisfies BankView })
  it('자료 칸에 교재 한 줄 · 사실만(유형 · 문항 수 · 지문 수준) · 추정 · AI 검수만', () => {
    expect(html).toContain('data-testid="plan-material-R3-D2"')
    expect(html).toContain('주제 · 요지 연습 1 — 주제 · 요지 · 8꼭지 16문항(꼭지당 2문항 · 약 9분) · 기준 범위 안의 글 · 주 4꼭지면 약 2주')
    expect(html).toContain(BANK_NOTE)
    expect(BANK_NOTE).toMatch(/추정한 교재/)
    expect(BANK_NOTE).toMatch(/AI 검수만 거쳤어요/)
    expect(html).toContain('교재를 놓은 줄은 그 교재의 꼭지를 앱에서 풀어요.')
  })
  it('넣기 단추는 보이는 이름 + 칸을 밝힌 이름(접근성) · 교재가 없는 칸은 「아직 없어요」 + 앱 밖에서 할 것(S37)', () => {
    expect(html).toMatch(/aria-label="[^"]*에 교재 「주제 · 요지 연습 1」 넣기"[^>]*data-testid="plan-product-add-R3-D2"/)
    expect(html).toContain('data-testid="plan-amount-R3-D2"')
    expect(html).toContain(noOfferSays('R2-D2', 8))
    expect(html).not.toContain('교재는 준비 중')
  })
})

describe('교재를 놓은 계획', () => {
  const sheet = rec('e1', '2026-10-30', 'kice3', [items('R3-D2', 1, 3), items('R2-D2', 1, 3), items('R4-D3', 1, 3)])
  const pick = { id: P, title: '주제 · 요지 연습 1', lessonsPerWeek: 2 }
  const first = composeGoalReach(base({ records: [sheet], choices: [{ cell: 'R3-D2', product: pick }] }))
  const frozen: FrozenPlan = { savedAt: '2026-11-01T03:00:00.000Z', goalVersionId: 1, lines: first.lines, alloc: first.alloc! }
  const view = composeGoalReach(base({ records: [sheet], planAsOf: '2026-11-01T03:00:00.000Z', frozen, asOf: '2026-11-03T03:00:00.000Z', lessonsDone: [{ cell: 'R3-D2', at: '2026-11-02T05:00:00.000Z' }] }))
  const outline = Array.from({ length: 8 }, (_, i) => ({ unit_no: i < 4 ? 1 : 2, item_type: i < 4 ? 'topic' : 'main_point', lesson_id: L(i + 1), lesson_no: (i % 4) + 1, est_minutes: 9, item_count: 2 }))
  const lessons = { [P]: lessonRowsOf(outline, [{ lesson_id: L(1), done: true, correct: 1, attempted: 2, last_at: '2026-11-02T05:00:00.000Z' }]) }
  const bank: BankView = { offers: { 'R3-D2': [offer] }, week: weekTasksOf(view.lines, view.progress, lessons), lessons }
  const html = render({ initial: view, bank })

  it('계획 맨 위에 「이번 주에 할 것」 — 다음 꼭지 하나와 [풀기](이번 주 2꼭지 중 1꼭지 마침)', () => {
    expect(html.indexOf('data-testid="week-tasks"')).toBeGreaterThan(html.indexOf('id="plan-h"'))
    expect(html.indexOf('data-testid="week-tasks"')).toBeLessThan(html.indexOf('data-testid="plan-save"'))
    expect(html).toContain('이번 주 2꼭지 중 1꼭지 마침')
    expect(html).toContain(`href="/csat/goal/lesson/${P}/${L(2)}"`)
    expect(html).not.toContain(`/csat/goal/lesson/${P}/${L(3)}"`)
    expect(html).toMatch(/aria-label="1단원 2꼭지 풀기"/)
  })
  it('교재가 없는 이번 주 칸은 「앱 밖에서 — 문항 수」', () => {
    expect(html).toMatch(/data-kind="outside" data-cell="R2-D2">[^<]*— 앱 밖에서 · 8문항/)
  })
  it('교재 줄의 분량은 주당 꼭지 수(1~4) · 진행은 꼭지 수로 — 그 줄에는 손 표시 칸이 없다', () => {
    expect(html).toContain('data-testid="plan-lessons-R3-D2"')
    expect(html).not.toContain('data-testid="plan-amount-R3-D2"')
    expect((html.match(/<option value="[1-4]"[^>]*>주 [1-4]꼭지<\/option>/g) ?? []).length).toBe(4)
    expect(html).toContain('data-testid="lessons-R3-D2" data-done="1" data-planned="2"')
    expect(html).not.toContain('data-testid="done-R3-D2"')
    expect(html).toContain('data-testid="done-R2-D2"')
  })
  it('교재를 빼는 단추가 있다', () => {
    expect(html).toContain('data-testid="plan-product-remove-R3-D2"')
  })
})

// 고정본 판의 화면에도 계획 · 주차 · 한 것 표시가 다 있어야 견줄 뜻이 있다
it('고정본 판은 계획 · 주차 · 한 것 표시를 모두 그린다', () => {
  expect(VIEW.stage).toBe('ready')
  for (const id of ['plan', 'plan-line', 'week', 'progress']) expect(GOLDEN).toContain(`data-testid="${id}"`)
})

// 작업 F(E2E-B-1 · B-2 · B-4) — 채울 칸의 「교재」 가 계획 줄과 같은 말을 한다 · 표는 가로 상자 안 · 점검을 기다리는 교재 줄
describe('작업 F — 채울 칸의 「교재」 · 표 상자 · 점검을 기다리는 교재 줄', () => {
  it('E2E-B-1 — 그 칸에 맞는 열린 교재가 있으면 「준비 중」 이 아니라 넣을 수 있는 교재를 말한다(추정 · AI 검수 문장과 함께)', () => {
    const html = render({ bank: { offers: { 'R3-D2': [offer] }, week: null, lessons: {} } satisfies BankView })
    const dd = html.match(/<li[^>]*data-testid="gap-cell" data-cell="R3-D2">[\s\S]*?data-testid="guidance-textbook">([\s\S]*?)<\/dd>/)
    expect(dd?.[1]).toContain('넣을 수 있는 교재 1개 — 「주제 · 요지 연습 1」')
    expect(dd?.[1]).toContain(BANK_NOTE)
    // 교재가 없는 칸은 「아직 없어요」 + 앱 밖에서 할 것(S37 · 「준비 중」 이라는 약속을 하지 않는다)
    expect(html).toMatch(/data-cell="R2-D2">[\s\S]*?data-testid="guidance-textbook"><span data-testid="gap-no-offer">이 칸에 맞는 교재가 아직 없어요\./)
  })
  it('E2E-B-2 — 지도 표 · 계획 표는 키보드로 닿는 이름 있는 가로 상자 안에 있다', () => {
    expect(GOLDEN).toMatch(/<div class="mt-3 overflow-x-auto \[contain:paint\]" tabindex="0" role="region" aria-label="지도 표[^"]*"><table/)
    expect(GOLDEN).toMatch(/<div class="mt-3 overflow-x-auto \[contain:paint\]" tabindex="0" role="region" aria-label="계획 표[^"]*" data-testid="plan-table-box"><table/)
  })
  it('E2E-B-4 — 2주가 지나 점검을 기다리는 교재 줄: 「이번 주에 할 것」 자리에 까닭 · 점검 옆에 교재 진행 사실', () => {
    const sheet = rec('e1', '2026-10-30', 'kice3', [items('R3-D2', 1, 3), items('R2-D2', 1, 3), items('R4-D3', 1, 3)])
    const pick = { id: P, title: '주제 · 요지 연습 1', lessonsPerWeek: 2 }
    const first = composeGoalReach(base({ records: [sheet], choices: [{ cell: 'R3-D2', product: pick }] }))
    const frozen: FrozenPlan = { savedAt: '2026-11-01T03:00:00.000Z', goalVersionId: 1, lines: first.lines, alloc: first.alloc! }
    const view = composeGoalReach(base({ records: [sheet], planAsOf: '2026-11-01T03:00:00.000Z', frozen, asOf: '2026-11-17T03:00:00.000Z', lessonsDone: [{ cell: 'R3-D2', at: '2026-11-02T05:00:00.000Z' }] }))
    expect(view.checkDue).toBe(true)
    expect(view.lines.find((l) => l.cell === 'R3-D2')?.closed).toBe(true)
    const outline = Array.from({ length: 8 }, (_, i) => ({ unit_no: i < 4 ? 1 : 2, item_type: 'topic', lesson_id: L(i + 1), lesson_no: (i % 4) + 1, est_minutes: 9, item_count: 2 }))
    const lessons = { [P]: lessonRowsOf(outline, [{ lesson_id: L(1), done: true, correct: 1, attempted: 2, last_at: '2026-11-02T05:00:00.000Z' }]) }
    const week = weekTasksOf(view.lines, view.progress, lessons)
    const html = render({ initial: view, bank: { offers: {}, week, lessons } satisfies BankView })
    expect(week).toBeNull() // 닫힌 교재 줄은 「이번 주에 할 것」 을 만들지 않는다(계산 그대로)
    expect(html).not.toContain('data-testid="week-tasks"')
    expect(html).toContain('data-testid="week-paused-line" data-cell="R3-D2"')
    expect(html).toContain('2주가 지나 이 칸을 점검할 때예요')
    // S39(v5-canon-1.13) — 실행 점검 안에 교재 진행 · 맞힌 비율(참고 · 응답지 점검이 아님)
    expect(html).toMatch(/data-testid="checkpoint-bank">교재 「주제 · 요지 연습 1」 — 전체 8꼭지 중 1꼭지 마침( · 푼 문항 \d+개 중 \d+개 맞힘)?\. 교재 풀이는 참고예요 — 응답지 점검이 아니고, 칸 상태와 점검 결과에 넣지 않아요\./)
  })
})

// 작업 F(R-1 · R-2 · R-3) — 「분석할 문항」 을 못 열 때의 까닭 · 학평 듣기 문구 · 빈 듣기 칸의 까닭
describe('작업 F — 링크 까닭 · 학평 듣기 문구 · 빈 듣기 칸', () => {
  const session = (over: Record<string, unknown>) => ({
    id: 's1', examId: '2025', kind: 'suneung', counts: true, track: 'kice3', noLevel: 0, scope: 'full', takenAt: '2026-10-30T03:00:00.000Z', enteredAt: '2026-10-30T04:00:00.000Z',
    rawScore: 80, readingScore: 60, grade: 2, marksAsked: false, reportRawScore: null, reportGrade: null, solvedThrough: null, answered: 45, unanswered: 0, guessed: 0, timedOut: 0, seenBefore: 0,
    wrong: [], listeningUncounted: 0, ...over,
  })
  it('R-1 — 링크를 못 내는 문항은 까닭별로 말한다(듣기 · 도표 · 준비 중)', () => {
    const wrong = [
      { itemId: '2025#3', no: 3, cell: null, mark: 'none', hasItemPage: false, noPage: 'listening' },
      { itemId: '2025#25', no: 25, cell: null, mark: 'none', hasItemPage: false, noPage: 'chart' },
      { itemId: '2025#31', no: 31, cell: 'R4-D3', mark: 'none', hasItemPage: true },
      { itemId: '2025#40', no: 40, cell: null, mark: 'guess', hasItemPage: false },
    ]
    const html = render({ sessions: [session({ wrong })], exams: [{ id: '2025', label: '2025학년도 수능', kind: 'suneung', year: 2025 }] })
    expect(html).toContain('data-reason="listening">3번 · 듣기 문항은 아직 기출분석에 없어요')
    expect(html).toContain('data-reason="chart">25번 · 도표 문항은 분석을 준비 중이에요')
    expect(html).toContain('href="/csat/item/2025-31?dx=s1"')
    const revised = render({ screenV2:true,sessions:[session({wrong})],exams:[{id:'2025',label:'2025학년도 수능',kind:'suneung',year:2025}] })
    expect(revised).toContain('href="/csat/item/2025-31?dx=s1&amp;from=map&amp;map_origin=goal&amp;goal_cell=R4-D3"')
    expect(html).toContain('data-reason="not_ready">40번 · 이 문항은 분석을 준비 중이에요')
    expect(html).not.toContain('분석 자료 없음')
  })
  it('R-2 — 학평 듣기를 한 덩어리로 보는 까닭은 「자료가 없어서」 가 아니라 이 기준에서 나누지 않아서다', () => {
    const src = fs.readFileSync(path.resolve(__dirname, '../GoalReachScreen.tsx'), 'utf8')
    expect(src).not.toMatch(/나눈 자료가 없어/)
    expect(src).toContain('듣기는 이 기준에서 유형을 나누지 않고 한 덩어리로 봐요.')
  })
  it('R-3 — 듣기 칸이 모두 0문항이고 독해만 넣은 기록 · 난도 정보 없는 회차가 있으면 무엇을 넣으면 채워지는지 말한다', () => {
    const exams = [{ id: '2025', label: '2025학년도 수능', kind: 'suneung', year: 2025 }, { id: '2016', label: '2016학년도 수능', kind: 'suneung', year: 2016 }]
    const html = render({ sessions: [session({ id: 'a', scope: 'reading' }), session({ id: 'b', examId: '2016', listeningUncounted: 17 })], exams })
    expect(html).toContain('data-testid="listening-empty" data-reading-only="1" data-no-stats="1"')
    expect(html).toContain('독해만 넣은 응답지 1회는 듣기(1~17번)를 세지 않아요')
    expect(html).toContain('2016학년도 수능 — 이 회차는 듣기 문항의 난도 정보(응시자 통계)가 없어 듣기를 칸에 세지 않아요')
    // 까닭이 기록에 없으면(전체로 넣었고 모두 셌다) 그리지 않는다 — 고정본 그대로
    expect(render({ sessions: [session({})], exams })).not.toContain('data-testid="listening-empty"')
  })
})

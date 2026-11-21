// apps/web/src/components/csat/goal/__tests__/goal-1735-out-of-scope-run.test.tsx
// 작업 B 17:35 ④⑤ — 「대상 밖」 10칸이 학습자 화면에서 어떻게 보이는지(B_EMPTY_CELLS_20261121) · 실행 화면 남은 것(B_RUN_SCREENS_SWEEP R3 · R8 · R10 · R11 · R12).
import fs from 'node:fs'
import path from 'node:path'

import { describe, expect, it } from 'vitest'

import { nextLessonOf } from '@/lib/csat/map/v5/bank-aux'
import { composeGoalReach, keepAllOf } from '@/lib/csat/map/v5/compose'
import { exactCells, marginCells, unstableCells, type Basis, type Grade } from '@/lib/csat/map/v5/definition'
import { outlookSays } from '@/lib/csat/map/v5/outlook-says'
import { base, items, rec } from '@/lib/csat/map/v5/__tests__/bases.fixtures'

import { checkGroups, GoalReachScreen, outsideCellSays, RARE_CELLS } from '../GoalReachScreen'
import { NextLessonLink, nextLessonOfJson } from '../BankLessonRunner'
import { renderScreen } from './bank-golden.fixture'

const LISTEN = ['L1-D1', 'L2-D1', 'L2-D2', 'L3-D1', 'L3-D2'] as const
const RARE = RARE_CELLS.kice3
const GRADES: Grade[] = [1, 2, 3, 4, 5, 6, 7, 8, 9]

describe('④ 평가원 기출 0~1문항 칸 — 채울 칸 · 계획 칸이 되지 않는다', () => {
  it('어느 기준 · 어느 등급의 여유 판 · 딱 맞춘 판 · 불안정 칸에도 없다(판정 표 그대로 — 화면은 까닭만 말한다)', () => {
    for (const basis of ['kice3', 'g1', 'g2'] as Basis[]) for (const g of GRADES) {
      const all: string[] = [...marginCells(g, basis), ...exactCells(g, basis), ...unstableCells(g, basis).outOfTable]
      for (const c of RARE_CELLS[basis]) expect(all, `${basis} ${g}등급 ${c}`).not.toContain(c)
    }
  })
  const s = rec('s1', '2026-10-13', 'kice3', [items('R3-D2', 1, 3), items('L2-D2', 0, 4), items('L3-D2', 1, 3), items('R5-D2', 0, 3), items('R1-D3', 0, 4), items('E2-D3', 0, 3), items('R6-D4', 0, 3), items('R5-D3', 0, 3)])
  const v = composeGoalReach(base({ records: [s] }))
  const html = renderScreen(GoalReachScreen as never, { initial: v, hasPlan: false })
  it('응답지에서 다 틀려도 약한 칸 · 계획 줄 · 안내에 나오지 않는다', () => {
    for (const c of RARE) {
      expect(v.map.cells[c]?.state).toBe('empty')
      expect(v.gap!.order.map((g) => g.cell)).not.toContain(c)
      expect(v.lines.map((l) => l.cell)).not.toContain(c)
      expect(v.guidance.map((g) => g.cell)).not.toContain(c)
      expect(html).not.toContain(`data-testid="plan-no-offer-${c}"`)
    }
  })
  it('지도 칸 아래에 「왜 채울 칸이 아닌지」 를 한 줄로', () => {
    for (const c of RARE) expect(html).toContain(`data-testid="cell-${c}-outside">평가원 기출이 0~1문항뿐인 칸이라 채울 칸 · 계획에 넣지 않아요.`)
    expect(html).not.toContain('data-testid="cell-R3-D2-outside"')
  })
  it('넣은 문항이 없거나 안정이면 말하지 않는다 · 고1 · 고2 는 E2-D3 만', () => {
    expect(outsideCellSays('R5-D2', 'kice3', { n: 0, state: 'insufficient' })).toBeNull()
    expect(outsideCellSays('R5-D2', 'kice3', { n: 5, state: 'stable' })).toBeNull()
    expect(outsideCellSays('E2-D3', 'g1', { n: 3, state: 'empty' })).toContain('평가원 기출이 0~1문항뿐')
  })
  it('듣기 칸 — 계획 줄마다 「앱 밖에서 연습」 · 교재 자리는 「듣기 교재는 아직 없어요」 · 대상 밖 한 줄은 붙지 않는다', () => {
    const lines = v.lines.map((l) => l.cell).filter((c) => (LISTEN as readonly string[]).includes(c))
    expect(lines.length).toBe(5)
    for (const c of lines) {
      expect(html).toContain(`data-testid="plan-no-offer-${c}">듣기 교재는 아직 없어요 — 앱 밖에서 연습해요.`)
      expect(html).not.toContain(`data-testid="cell-${c}-outside"`)
    }
    expect((html.match(/data-testid="listening-note">듣기 — 앱 밖에서 연습해요. 빼도 돼요./g) ?? []).length).toBe(lines.length)
  })
})

const P = '31466d25-9ab1-4a5b-b23a-4b86886f722d'
const PLAN_AT = '2026-10-19T03:00:00.000Z'
const at = (d: number) => new Date(Date.parse(PLAN_AT) + d * 86_400_000).toISOString()
const s1 = rec('s1', '2026-10-13', 'kice3', [items('R3-D2', 1, 3), items('R2-D2', 1, 3), items('V2-D2', 1, 1)])
const choices = [{ cell: 'R3-D2' as const, product: { id: P, title: '중심 의미 교재', lessonsPerWeek: 4 } }]
const first = composeGoalReach(base({ records: [s1], asOf: PLAN_AT, choices }))
const frozen = { savedAt: PLAN_AT, goalVersionId: 1, lines: first.lines, alloc: first.alloc! }
const due = composeGoalReach(base({ records: [s1], asOf: at(15), planAsOf: PLAN_AT, frozen, choices }))

describe('⑤ 2주 점검 — 같은 결과 카드 묶기(R11) · 한꺼번에 요청 하나(R3)', () => {
  const html = renderScreen(GoalReachScreen as never, { initial: due })
  it('같은 말인 「모으는 중」 카드는 한 묶음 — 결과 말은 한 번, 칸마다 고르기는 그대로', () => {
    expect(checkGroups(due.checkpoints).length).toBe(1)
    expect(html).toContain(`data-testid="checkpoint-group" data-outcome="collecting" data-count="${due.checkpoints.length}"`)
    expect((html.match(/이번 주기에 넣은 응답지가 아직 없어요/g) ?? []).length).toBe(1)
    expect((html.match(/data-testid="checkpoint" /g) ?? []).length).toBe(due.checkpoints.length)
    expect(html).not.toContain('data-testid="checkpoint-message"')
    for (const c of due.checkpoints) expect(html).toContain(`data-testid="propose-${c.cell}-keep_basic-`)
  })
  it('결과가 다르면 따로 — 한 칸뿐인 결과는 원래 카드 꼴', () => {
    const one = { ...due.checkpoints[0], result: { ...due.checkpoints[0].result, outcome: 'filled' as const, message: '채워졌어요' } }
    const g = checkGroups([one, ...due.checkpoints.slice(1)])
    expect(g.map((x) => [x.outcome, x.cards.length])).toEqual([['filled', 1], ['collecting', due.checkpoints.length - 1]])
  })
  it('대상은 화면 · 서버가 같은 규칙(keepAllOf) · 서버는 요청 하나로 점검 행을 한 번에 넣고 계획을 한 번 만든다', () => {
    expect(keepAllOf(due).length).toBe(due.checkpoints.length)
    const server = fs.readFileSync(path.resolve(__dirname, '../../../../lib/csat/map/v5/server.ts'), 'utf8')
    expect(server).toContain('export async function keepAllCollecting')
    expect(server).toMatch(/insert\(picks\.map/)
    const route = fs.readFileSync(path.resolve(__dirname, '../../../../app/api/csat/goal-reach/route.ts'), 'utf8')
    expect(route).toContain("case 'after_check_keep_all': return NextResponse.json(await keepAllCollecting(")
    const screen = fs.readFileSync(path.resolve(__dirname, '../GoalReachScreen.tsx'), 'utf8')
    expect(screen).toContain("post({ action: 'after_check_keep_all', clientKey: uuid() })")
  })
})

describe('⑤ 바꿀 수 있는 것 — 같은 뜻 두 번(R10)', () => {
  it('「분량 줄이기」 와 「계획 다시 세우기(분량 줄이기)」 는 괄호 쪽 하나만', () => {
    const says = outlookSays(due, 3)!
    expect(says.levers).toContain('계획 다시 세우기(분량 줄이기)')
    expect(says.levers).not.toContain('분량 줄이기')
  })
})

describe('⑤ 계획 표 머리(R12) — 짧은 줄로', () => {
  it('네 사실을 목록으로', () => {
    const html = renderScreen(GoalReachScreen as never, { initial: due })
    expect(html).toMatch(/data-testid="plan-head"><li>분량은 예측이 아니라 계획을 짜려고 정한 시작값이에요/)
  })
})

describe('⑤ 꼭지 마친 화면 — 「다음 꼭지 풀기」(R8)', () => {
  const row = (id: string, u: number, l: number, done: boolean, closed = false) => ({ lessonId: id, unitNo: u, lessonNo: l, itemType: 'topic', estMinutes: 8, items: 2, done, correct: 0, attempted: 0, lastAt: null, ...(closed ? { closed: true as const } : {}) })
  it('차례상 뒤의 안 마친 · 열린 꼭지 → 없으면 앞쪽 → 다 마쳤으면 null', () => {
    const rows = [row('a', 1, 1, false), row('b', 1, 2, true), row('c', 1, 3, false, true), row('d', 2, 1, false), row('x', 1, 4, true)]
    expect(nextLessonOf(rows, 'b')).toEqual({ lessonId: 'd', unitNo: 2, lessonNo: 1 })
    expect(nextLessonOf(rows, 'd')).toEqual({ lessonId: 'a', unitNo: 1, lessonNo: 1 })
    expect(nextLessonOf([row('a', 1, 1, true), row('b', 1, 2, false)], 'b')).toBeNull()
  })
  it('응답 해석 · 그리기 — 단추(44px · 초점) / 다 마침 / 모름(아무것도 없음)', async () => {
    const { renderToStaticMarkup } = await import('react-dom/server')
    expect(nextLessonOfJson({ finishedAt: 'x' })).toBeUndefined()
    expect(nextLessonOfJson({ next: null })).toBeNull()
    const n = nextLessonOfJson({ next: { productId: P, lessonId: 'L', unitNo: 2, lessonNo: 1 } })
    const html = renderToStaticMarkup(<NextLessonLink next={n} />)
    expect(html).toContain(`href="/csat/goal/lesson/${P}/L"`)
    expect(html).toContain('min-h-[44px]')
    expect(html).toContain("data-testid=\"bank-lesson-next\""); expect(html.replace(/<!-- -->/g, "")).toContain(">다음 꼭지 풀기 — 2단원 1꼭지<")
    expect(renderToStaticMarkup(<NextLessonLink next={null} />)).toContain('이 교재의 꼭지를 모두 마쳤어요')
    expect(renderToStaticMarkup(<NextLessonLink next={undefined} />)).toBe('')
  })
})

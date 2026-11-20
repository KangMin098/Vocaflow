// apps/web/src/components/csat/goal/__tests__/goal-bw26-reach-left.test.tsx
// B-W26 — 도달 표시와 같은 화면에 남은 채울 칸 · judgeable3 이 판단에서 뺀 칸을 이름으로 말한다(표시만 · 판정값 무변경).
// 낮음 — 「최근 계획한 분량의 0%」 → 지난주 계획한 칸의 몇 %인지 · 풀이 없던 말(약한 칸 · 확인할 칸 · 문항 적음 · 주기 · 배분 · 기준표 · 이웃 · 기초를 매일)의 풀이.
import { describe, expect, it } from 'vitest'

import { composeGoalReach } from '@/lib/csat/map/v5/compose'
import { outlook } from '@/lib/csat/map/v5/check'
import { exactCells, marginCells } from '@/lib/csat/map/v5/definition'
import { outlookSays, reachedCellsLeftSays, reachSkippedSays } from '@/lib/csat/map/v5/outlook-says'
import { base, sheetOf } from '@/lib/csat/map/v5/__tests__/bases.fixtures'

import { GoalReachScreen } from '../GoalReachScreen'
import { renderScreen } from './bank-golden.fixture'

const exact = exactCells(3, 'kice3')
const marginOnly = marginCells(3, 'kice3').filter((c) => !exact.includes(c) && !c.startsWith('L0-'))
const fewCell = exact.find((c) => !c.startsWith('L0-'))!
const shakyCell = marginOnly[0]!
const days = ['2026-10-10', '2026-10-20', '2026-10-30']
const records = days.map((d, i) => sheetOf('kice3', 3, `s${i}`, d, i === 0 ? [[fewCell, 1, 0], [shakyCell, 1, 2]] : [[fewCell, 0, 0], [shakyCell, 0, 0]]))
const scores = days.map((d) => ({ takenAt: `${d}T03:00:00.000Z`, total: 75, grade: 3 as const, source: 'score_only' as const }))
const name = (c: string) => c

describe('B-W26 — judgeable3 도달 · 남은 칸 · 뺀 칸', () => {
  const view = composeGoalReach(base({ records, scores, reachRule: 'judgeable3' }))
  const now = composeGoalReach(base({ records, scores }))

  it('전제: 칸 하나는 문항이 적어 빼고 도달 · 흔들리는 여유 칸이 남는다', () => {
    expect(marginOnly.length).toBeGreaterThan(0)
    expect(view.reached.cellsMet).toBe(true)
    expect(view.gap!.reachSkipped).toEqual([fewCell])
    expect(view.gap!.order.some((g) => g.cell === shakyCell && g.kind === 'weak')).toBe(true)
  })

  it('계산값은 그대로 — 지금 정본 규칙에는 reachSkipped 키가 없고 칸 · 순서가 같다', () => {
    expect(now.gap!).not.toHaveProperty('reachSkipped')
    expect(view.gap!.order.map((g) => g.cell)).toEqual(now.gap!.order.map((g) => g.cell))
    expect(view.lines).toEqual(now.lines)
  })

  it('뺀 칸을 이름으로 · 도달 판단이 무엇을 센 것인지', () => {
    expect(reachSkippedSays(view, name)).toBe(`「${fewCell}」 칸은 지금 응답지에 문항이 아직 적어(자료 부족) 목표 도달 판단에서 뺐어요 — 응답지를 더 넣어 문항이 모이면 다시 판단에 넣어요.`)
    const step = view.gap!.steps.find((s) => s.grade === 3)!
    const said = reachedCellsLeftSays(view)!
    expect(said).toContain(`도달 판단은 3등급에 꼭 필요한 칸 ${step.exactTotal - 1}개(문항이 적어 뺀 1칸은 빼고)로 봐요.`)
    expect(said).toContain(`「필요 칸 ${step.marginTotal}개 중 ${step.marginStable}개 안정」 은 넉넉히 잡은 필요 칸 전체를 센 것`)
    expect(reachSkippedSays(now, name)).toBeNull()
    expect(reachedCellsLeftSays(now)).toBeNull() // 지금 정본에선 도달하지 않음
  })

  it('화면 — 도달 말 뒤에 두 줄 · 칸마다 표시(break-keep)', () => {
    const html = renderScreen(GoalReachScreen as never, { initial: view, goal: { versionId: 1, targetGrade: 3, targetScore: 70, targetDate: '2026-12-27', weeklyMinutes: 300 } })
    expect(html).toContain('data-testid="reached"')
    expect(html).toMatch(/class="mt-2 break-keep" data-testid="reach-skipped-cells">[^<]+ 칸은 지금 응답지에 문항이 아직 적어/)
    expect(html).toMatch(/data-testid="reached-cells-left">도달 판단은 3등급에 꼭 필요한 칸/)
    expect(html).toMatch(new RegExp(`data-testid="gap-reach-mark" data-cell="${fewCell}">도달 판단에서 뺀 칸`))
    expect(html).toMatch(new RegExp(`data-testid="gap-reach-mark" data-cell="${shakyCell}">도달 판단 밖의 칸`))
  })

  it('도달 전이면 칸 표시 · 남은 칸 줄이 없다', () => {
    const html = renderScreen(GoalReachScreen as never, { initial: now })
    expect(html).not.toContain('reached-cells-left')
    expect(html).not.toContain('도달 판단 밖의 칸')
  })
})

describe('낮음 — 문구', () => {
  const alloc = { coverage: 1, weeksAvailable: 6, options: { canLowerTarget: false } } as never
  it('진행률은 지난주 계획한 칸의 몇 %를 마쳤는지로', () => {
    const o = outlook({ alloc, remainingCells: 3, recentProgressRate: 0, recentChecks: { filled: 0, resolved: 0 } })
    expect(o.reasons).toContain('지난주 계획한 칸의 0%를 마쳤어요')
    expect(o.reasons.join(' ')).not.toContain('최근 계획한 분량')
  })
  it('화면 문구 — 0% 옆에 이번 주 꼭지는 주가 끝나면 센다는 말 · 뺀 칸은 낫표로 나눈다', () => {
    const view = composeGoalReach(base({ records: [records[0]!] }))
    const v = { ...view, outlook: { level: 'risk', reasons: ['지난주 계획한 칸의 0%를 마쳤어요'], levers: [] } } as never
    expect(outlookSays(v, 3)!.reasons).toContain('지난주 계획한 칸의 0%를 마쳤어요(이번 주에 마친 꼭지는 이 주가 끝나면 셈에 들어가요)')
    const two = { ...view, stage: 'ready', gap: { ...view.gap!, reachSkipped: ['L2-D2', 'R2-D1'] } } as never
    expect(reachSkippedSays(two, (c) => `${c} 이름 · 난도`)).toMatch(/^「L2-D2 이름 · 난도」, 「R2-D1 이름 · 난도」 칸은/)
  })
  it('채울 칸 아래 낱말 풀이', () => {
    const html = renderScreen(GoalReachScreen as never, { initial: composeGoalReach(base({ records: [records[0]!] })) })
    for (const t of ['약한 칸', '확인할 칸', '문항 적음', '주기', '배분', '기준표', '이웃 유형', '기초를 매일 조금씩']) expect(html).toMatch(new RegExp(`data-testid="gap-terms"[\\s\\S]*<dt[^>]*>${t}</dt>`))
  })
})

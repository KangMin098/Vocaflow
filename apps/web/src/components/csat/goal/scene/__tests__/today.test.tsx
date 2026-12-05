// apps/web/src/components/csat/goal/scene/__tests__/today.test.tsx
// 06 묶음 3 — 한 화면 한 행동 · 자리 카드 세 단계. 화면 높이 · 어절은 검수 세션이 화면에서 재고, 여기서는 그 높이를 정하는 구조를 고정한다:
// 길에 줄로 서는 자리 3개(나머지는 작은 기둥) · 채운 단추 1개 · 분석 3열/바닥 결정 없음 · 다른 탭은 한 줄 띠.
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
vi.mock('@/lib/analytics/client', () => ({ track: vi.fn() }))
import { evidenceFixture } from '../../../../../../../../scripts/design/fixtures/goal-evidence'
import { GoalEvidencePathV2 } from '../../v2/GoalEvidencePathV2'
import { GuideSceneV2, reasonBarsOf, reasonNoteOf, reasonSentenceOf, reasonShownOf } from '../../v2/GuideSceneV2'
import { roadStripSays } from '../../v2/RoadStripV2'
import { WalkScene, WALK_MARK, WALK_DOT_R } from '../WalkScene'
import { MARK, ROW_H, STEP_R, STEP_ROW_Y, NAME_SIZE, FIRST_NAME_SIZE, FIRST_EXTRA, rowYOf } from '../layout'
import { guideSceneDataOf, sceneRowsOf, SCENE_ROWS } from '../scene-data'
import { todayStepOf } from '../../../../../lib/csat/map/v5/next-step'
import type { SceneCell } from '../types'

const flat = (h: string) => h.replace(/<!-- -->/g, '')
const cell = (i: number, extra: Partial<SceneCell> = {}): SceneCell => ({ id: `C${i}`, name: `자리 ${i}`, correct: 0, n: 2, sheets: [], book: null, steps: null, short: 0, ...extra })

describe('길 — 크게 서는 자리 셋 · 나머지는 작은 기둥', () => {
  it('sceneRowsOf: 앞의 셋만 줄 · 나머지는 기둥 · 기둥에서 고른 자리는 줄 맨 아래에 열림', () => {
    const cells = Array.from({ length: 15 }, (_, i) => cell(i))
    const a = sceneRowsOf(cells, null)
    expect(SCENE_ROWS).toBe(3)
    expect(a.rows.map((c) => c.id)).toEqual(['C0', 'C1', 'C2'])
    expect(a.rest).toHaveLength(12)
    const b = sceneRowsOf(cells, 'C9')
    expect(b.rows.map((c) => c.id)).toEqual(['C0', 'C1', 'C2', 'C9'])
    expect(b.rest).toHaveLength(12) // 기둥 줄은 그대로(고른 기둥은 테두리로 표시)
  })
  it('실제 v5 장면: 줄 3개 · 순서 1 · 2 · 3 · 남은 자리는 기둥 · 문항이 모자란 기둥은 반투명', () => {
    const f = evidenceFixture()
    const data = guideSceneDataOf(f.view, f.goal, f.bank, f.sheets)
    const html = flat(renderToStaticMarkup(<GuideSceneV2 view={f.view} goal={f.goal} bank={f.bank} sheets={f.sheets} onBook={() => {}} />))
    expect(html).toContain(`data-rows="${Math.min(3, data.missing.length)}"`)
    expect(html.match(/data-testid="scene-rank"/g)).toHaveLength(Math.min(3, data.missing.length))
    expect(html.match(/data-testid="scene-pillar"/g) ?? []).toHaveLength(Math.max(0, data.missing.length - 3))
    const fewRest = data.missing.slice(3).filter((c) => c.short)
    expect((html.match(/class="[^"]*pillar[^"]*" data-faded="true"/g) ?? []).length).toBe(fewRest.length)
    // 채운 자리는 한 덩어리로 접힘(누르면 펴짐)
    expect(html).toContain(`채운 자리 ${f.model.stable.length}`)
    expect(html).toContain('aria-expanded="false"')
    // 채운 단추 없음(화면의 유일한 채운 단추는 위의 「풀기」)
    expect(html).not.toMatch(/class="[^"]*primary/)
  })
  it('검수 ④: 걸음 점 줄 아래 다음 자리 이름까지 30px 이상', () => {
    const nameTop = ROW_H + 18 - NAME_SIZE
    expect(nameTop - (STEP_ROW_Y + STEP_R)).toBeGreaterThanOrEqual(30)
  })
  it('「먼저」 줄만 한 단계 크게 — 이름 글자 · 줄 높이, 다음 줄은 그만큼 내려섬 · 길 높이 증가는 FIRST_EXTRA 하나', () => {
    expect(FIRST_NAME_SIZE).toBeGreaterThan(NAME_SIZE)
    expect(rowYOf(0, 1) - rowYOf(0, 0)).toBe(ROW_H + FIRST_EXTRA)
    expect(rowYOf(0, 2) - rowYOf(0, 1)).toBe(ROW_H)
    expect(FIRST_EXTRA).toBeLessThanOrEqual(12)
  })
})

describe('길 탭 머리 — 자막 한 줄 + 채운 단추 하나', () => {
  it('보드: 채운 단추 1개 · 분석 3열 · 바닥 결정 · 가중 문장 없음', () => {
    const f = evidenceFixture()
    const html = renderToStaticMarkup(<GoalEvidencePathV2 {...f} onBook={() => {}} />)
    expect(html).toContain('data-layout="today"')
    expect(html.match(/class="[^"]*_primary_[^"]*"/g)).toHaveLength(1)
    for (const gone of ['학습자 분석', '나의 분석 결과', '나의 목표 경로', 'evidence-decision', '가중 점검 통과를']) expect(html).not.toContain(gone)
  })
  it('todayStepOf: 「먼저」 자리 꼭지로 바로 · 자막 「오늘은 이름, N단원 M꼭지.」 · 단추 「풀기」', () => {
    const v = { stage: 'ready', planFrozen: true, planChange: null, checkpoints: [] } as never
    const row = (n: number) => ({ lessonId: `L${n}`, unitNo: 1, lessonNo: n }) as never
    const week = [
      { kind: 'bank', cell: 'R3-D2', productId: 'P1', title: 't1', next: [row(3)] },
      { kind: 'bank', cell: 'R4-D3', productId: 'P2', title: 't2', next: [row(2)] },
    ] as never
    const s = todayStepOf(v, week, 'R4-D3', (c) => (c === 'R4-D3' ? '빈칸 · 함축 추론' : '중심 의미'))
    expect(s).toEqual({ key: 'lesson', says: '오늘은 빈칸 · 함축 추론, 1단원 2꼭지.', href: '/csat/goal/lesson/P2/L2', cta: '풀기' })
    expect(todayStepOf(v, week, null, () => 'x').href).toBe('/csat/goal/lesson/P1/L3')
    expect(todayStepOf({ stage: 'need_goal' } as never, null, null, () => 'x').key).toBe('goal')
  })
})

describe('자리 카드 ② 까닭 · 다른 탭 띠', () => {
  it('reasonBarsOf: 같은 등급 단계 자리만 · 배점 큰 순', () => {
    const f = evidenceFixture()
    const first = f.view.gap!.order[0]
    const bars = reasonBarsOf(f.view, first.cell)
    expect(bars.length).toBe(f.view.gap!.order.filter((g) => g.step === first.step).length)
    expect(bars.map((b) => b.points)).toEqual([...bars.map((b) => b.points)].sort((a, b) => b - a))
    expect(reasonBarsOf(f.view, 'NONE')).toEqual([])
  })
  it('검수 묶음3 ③: 막대는 다섯 개까지 · 고른 자리 포함 · 아직 정할 수 없는 자리는 말과 함께', () => {
    const bars = Array.from({ length: 8 }, (_, i) => ({ cell: `C${i}`, name: `자리 ${i}`, points: 10 - i, short: (i === 0 ? 'none' : i === 1 ? 2 : 0) as number | 'none' }))
    const a = reasonShownOf(bars, 'C2')
    expect(a.shown).toHaveLength(5)
    expect(a.more).toBe(3)
    expect(reasonShownOf(bars, 'C7').shown.map((b) => b.cell)).toEqual(['C0', 'C1', 'C2', 'C3', 'C7'])
    expect(reasonSentenceOf(bars, 'C2')).toBe('지금 정할 수 있는 자리 중 가장 큰 자리예요.')
    expect(reasonSentenceOf(bars, 'C3')).toBe('지금 정할 수 있는 자리 중 배점이 더 큰 자리가 먼저예요.')
    expect(reasonNoteOf(bars[0])).toBe('아직 본 문제가 없어요')
    expect(reasonNoteOf(bars[1])).toBe('2문제 더 보면 정해져요')
    expect(reasonNoteOf(bars[2])).toBe('')
  })
  it('띠: 남은 자리 수와 「먼저」 이름 한 줄', () => {
    const f = evidenceFixture()
    const says = roadStripSays(f.view, f.goal, f.bank, f.sheets)
    expect(says.startsWith(`남은 자리 ${f.model.missing.length}`)).toBe(true)
  })
})

describe('검수 ①: 완료 장면 크기', () => {
  it('확인 네모 · 걸음 점이 길의 두 배 · 이름 없는 길 조각 없음', () => {
    expect(WALK_MARK).toBe(MARK * 2)
    expect(WALK_DOT_R).toBe(STEP_R * 2)
    const c = cell(1, { name: '빈칸 · 함축 추론 · 난도 3', n: 5, sheets: [{ label: '1차', date: 'd', marks: [false, false, false, false, false] }] })
    const html = renderToStaticMarkup(<WalkScene data={{ cell: c, steps: { done: 2, total: 8 }, fresh: true }} p={1} />)
    expect(html.match(/<rect /g)?.length).toBe(1 + 5 + 1) // 내 자리 1 · ✗ 다섯 · 빈 네모 1 — 이름 없는 칸 없음
    expect(html).toMatch(/r="10"/)
    expect(html).toContain('data-new-ring="true"')
  })
})

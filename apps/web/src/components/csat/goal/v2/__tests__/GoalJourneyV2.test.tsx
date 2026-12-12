// apps/web/src/components/csat/goal/v2/__tests__/GoalJourneyV2.test.tsx
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
vi.mock('next/navigation', () => ({useRouter:()=>({push:vi.fn()})}))
import { focusReason, GoalJourneyV2 } from '../GoalFocusV2'
import { JudgmentRouteV2 } from '../JudgmentRouteV2'
import { GoalBookDialogV2 } from '../GoalBookDialogV2'
import { GoalHeroV2 } from '../GoalHeroV2'
import { judgmentRoute } from '../judgment-routes'
import { FACTORY_TYPE, offerOf, offersForCell } from '@/lib/csat/map/v5/bank'
import { viewOf } from './fixture'

describe('학습지도 여정의 기록 경계', () => {
  const book1='11111111-1111-4111-8111-111111111111', book2='22222222-2222-4222-8222-222222222222'
  const offers=offersForCell([book1,book2].map((id,i)=>offerOf({id,title:`연습 ${i+1}`,basis:'kice3',map_task:'R3',item_types:['topic'],units:2,lessons_per_unit:4,items_per_lesson:2,lesson_minutes:9,passage_band:'in',passage_vl_avg:3,edition:1})!), 'kice3','R3-D2')
  it('오답 링크에 선택한 교재와 약점만 싣고 돌아온 미저장 선택을 복원한다',()=>{
    const h=renderToStaticMarkup(<GoalBookDialogV2 cell="R3-D2" view={viewOf()} bank={{offers:{'R3-D2':offers},lessons:{},week:null}} initialPick={book2} busy={false} onClose={()=>{}} onPick={async()=>{}} />)
    expect(h.match(new RegExp(`<input[^>]*value="${book2}"[^>]*>`))?.[0]).toContain('checked=""')
    expect(h).toContain(`dx=dx-1&amp;from=map&amp;map_origin=goal&amp;goal_cell=R3-D2&amp;goal_book=${book2}`)
    expect(h).not.toContain('check=1')
  })
  it('복귀 URL 교재가 현재 약점의 목록에 없으면 조회·선택하지 않고 부재를 알린다',()=>{
    const other='33333333-3333-4333-8333-333333333333'
    const h=renderToStaticMarkup(<GoalBookDialogV2 cell="R3-D2" view={viewOf({lines:[]})} bank={{offers:{'R3-D2':offers},lessons:{},week:null}} initialPick={other} busy={false} onClose={()=>{}} onPick={async()=>{}} />)
    expect(h).toContain('data-testid="goal-return-book-missing"')
    expect(h).not.toContain(other)
    expect(h.match(new RegExp(`<input[^>]*value="${book1}"[^>]*>`))?.[0]).toContain('checked=""')
  })
  it('목표에 닿은 뒤에는 빈 계획 생성 대신 새 시험 결과로 이어진다', () => {
    const view = viewOf({ asOf: '2026-11-25T03:00:00Z', current: {grade:2,score:82}, reached: { cellsMet: true, scoreMet: true }, checkpoints: [], planFrozen: false })
    const html = renderToStaticMarkup(<GoalHeroV2 view={view} goal={null} next={{key:'save_plan',says:'계획 시작',href:'#plan-h',cta:'시작'}} onStartPlan={()=>{}} />)
    expect(html).toContain('href="#rec-h"')
    expect(html).toContain('다음 시험 결과 넣기')
    expect(html).not.toContain('이 계획으로 시작')
  })
  it.each([false, null])('자리 조건을 채우고 점수 조건이 %s이면 빈 계획 대신 등급을 확인한다', scoreMet => {
    const view = viewOf({ asOf: '2026-11-25T03:00:00Z', current: {grade:null,score:null}, reached: {cellsMet:true,scoreMet}, checkpoints:[],planFrozen:false })
    const html = renderToStaticMarkup(<GoalHeroV2 view={view} goal={null} next={{key:'save_plan',says:'계획 시작',href:'#plan-h',cta:'시작'}} onStartPlan={()=>{}} />)
    expect(html).toContain('href="#rec-h"')
    expect(html).toContain('시험 결과로 등급 확인')
    expect(html).not.toContain('이 계획으로 시작')
    expect(html).not.toContain('data-testid="hero-reached"')
  })
  it('자료 부족과 실제 오답의 이유를 구분하고 기존 순서를 바꾸지 않는다', () => {
    const view = viewOf({
      gap: {
        order: [
          { cell: 'R3-D2', step: 3, kind: 'weak' },
          { cell: 'R2-D3', step: 2, kind: 'confirm' },
        ],
      },
    })
    const cells = view.gap!.order.map((g) => g.cell)
    expect(focusReason(view, 'R3-D2')).toContain('3등급에 필요한데 아직 안정 전')
    expect(focusReason(view, 'R2-D3')).toContain('문항을 더 모아 확인')
    expect(view.gap!.order.map((g) => g.cell)).toEqual(cells)
    expect(focusReason(view, 'R1-D2')).not.toContain('오답이 모인')
  })
  it('계획 수행과 재점검의 현재 위치는 기존 상태에서만 온다', () => {
    const html = (over: Record<string, unknown>) =>
      renderToStaticMarkup(<GoalJourneyV2 view={viewOf({ reached: {cellsMet:false,scoreMet:false}, checkpoints: [], ...over })} />)
    expect(html({ planFrozen: false })).toMatch(/aria-current="step"[^>]*>.*내 오답과 남은 자리/)
    expect(html({ checkpoints: [{}] })).toMatch(/aria-current="step"[^>]*>.*지도 복귀·재점검/)
  })
  it('장문 지칭과 삽입은 첫 판단이 다르며 답이나 성취 판정을 만들지 않는다', () => {
    const refer = renderToStaticMarkup(<JudgmentRouteV2 itemTypes={['long_reference']} />)
    const insert = renderToStaticMarkup(<JudgmentRouteV2 itemTypes={['insert']} />)
    // 판단 걸음은 원장(getCriteria.method)에서 읽는다 — 두 유형의 첫 걸음이 다르다
    const referFirst = judgmentRoute('long_reference')!.detail[0]
    const insertFirst = judgmentRoute('insert')!.detail[0]
    expect(referFirst).not.toBe(insertFirst)
    expect(refer).toContain(referFirst)
    expect(insert).toContain(insertFirst)
    expect(insert).not.toContain(referFirst)
    for (const h of [refer, insert]) {
      expect(h).toContain('풀이·실력 확인으로 세지 않아요')
      expect(h).not.toContain('정답')
    }
    expect(renderToStaticMarkup(<JudgmentRouteV2 itemTypes={['unknown']} />)).toBe('')
    for (const type of Object.keys(FACTORY_TYPE)) expect(judgmentRoute(type), type).not.toBeNull()
  })
  it('교재 조회 실패는 완료/빈 목록 대신 실패로 설명하고 저장을 막는다', () => {
    const h = renderToStaticMarkup(
      <GoalBookDialogV2
        cell="R3-D2"
        view={viewOf()}
        bank={{ offers: {}, lessons: {}, week: null, failed: true }}
        busy={false}
        onClose={() => {}}
        onPick={async () => {}}
      />
    )
    expect(h).toContain('교재를 불러오지 못했어요')
    expect(h).toMatch(/disabled=""[^>]*data-testid="goal-book-save"/)
  })
})

// apps/web/src/components/csat/goal/v2/__tests__/GoalJourneyV2.test.tsx
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { focusReason, GoalJourneyV2 } from '../GoalFocusV2'
import { JudgmentRouteV2 } from '../JudgmentRouteV2'
import { GoalBookDialogV2 } from '../GoalBookDialogV2'
import { viewOf } from './fixture'

describe('학습지도 여정의 기록 경계', () => {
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
      renderToStaticMarkup(<GoalJourneyV2 view={viewOf({ checkpoints: [], ...over })} />)
    expect(html({ planFrozen: false })).toMatch(/aria-current="step"[^>]*>.*내 오답과 약점/)
    expect(html({ checkpoints: [{}] })).toMatch(/aria-current="step"[^>]*>.*지도 복귀·재점검/)
  })
  it('장문 지칭과 삽입은 첫 판단이 다르며 답이나 성취 판정을 만들지 않는다', () => {
    const refer = renderToStaticMarkup(<JudgmentRouteV2 itemTypes={['long_reference']} />)
    const insert = renderToStaticMarkup(<JudgmentRouteV2 itemTypes={['insert']} />)
    expect(refer).toContain('인물과 장면 나누기')
    expect(insert).toContain('주어진 문장의 단서')
    expect(insert).not.toContain('인물과 장면 나누기')
    for (const h of [refer, insert]) {
      expect(h).toContain('풀이·실력 확인으로 세지 않아요')
      expect(h).not.toContain('정답')
    }
    expect(renderToStaticMarkup(<JudgmentRouteV2 itemTypes={['blank']} />)).toBe('')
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

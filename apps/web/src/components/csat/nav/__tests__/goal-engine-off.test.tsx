// apps/web/src/components/csat/nav/__tests__/goal-engine-off.test.tsx
// 06 D15 — 엔진이 꺼진 학습지도 화면이 기출 홈 ↔ 학습지도 고리를 만들지 않는다: 카드는 실제 다음 행동(연습 문항)을 가리킨다.
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

vi.mock('../CsatNavFrame', () => ({ CsatNavFrame: ({ children }: { children: React.ReactNode }) => <>{children}</> }))
vi.mock('../../flows/FlowGate', () => ({ FlowGate: ({ cta }: { cta: { label: string; href: string } }) => <a data-testid="gate-cta" href={cta.href}>{cta.label}</a> }))

import { ENGINE_OFF_NEXT, GoalEngineOff } from '../GoalEngineOff'

describe('엔진 꺼짐 — 고리 끊기', () => {
  it('「지금 학습 지도 열기」로 홈에 보내지 않는다 · 카드와 대문 모두 연습 문항으로', () => {
    const html = renderToStaticMarkup(<GoalEngineOff exams={[]} href="/csat" />)
    expect(html).not.toContain('지금 학습 지도 열기')
    expect(html).toContain(`href="${ENGINE_OFF_NEXT}"`)
    expect(html).toContain('연습 문항 하나 풀기')
    expect(html).not.toMatch(/href="\/csat"/)
  })
  it('오답 목록이 있는 환경이면 보조 단추 「내 오답부터 보기」', () => {
    const html = renderToStaticMarkup(<GoalEngineOff exams={[]} href="/csat#wrong-entry-head" />)
    expect(html).toContain('href="/csat#wrong-entry-head"')
    expect(html).toContain('내 오답부터 보기')
  })
})

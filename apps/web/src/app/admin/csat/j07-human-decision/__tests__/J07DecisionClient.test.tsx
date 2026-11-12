// apps/web/src/app/admin/csat/j07-human-decision/__tests__/J07DecisionClient.test.tsx
// J07 사람 결정 화면 — 서버가 거부할 개발 계정이면 화면에서 미리 알리고 확인 · 기록 버튼을 막는다
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh() {} }) }))

import { J07_TARGET_REVIEWS } from '@/lib/admin/j07-human-decision'

import { J07DecisionClient, type J07Row } from '../J07DecisionClient'

const row = (i: number, kind: 'rights' | 'gold'): J07Row => ({
  key: `${kind}:${i}`, ref: `authored:r5-${i}`, itemId: `r5-${i}`, role: 'independent_check', kind, basis: 'b', scope: 's',
  subject: 'a'.repeat(64), recorded: false, decisionId: null,
})
const rows = [...Array.from({ length: 8 }, (_, i) => row(i, 'rights')), ...Array.from({ length: 6 }, (_, i) => row(i, 'gold'))]

describe('J07DecisionClient', () => {
  it('개발 계정(denied) — 거부 안내 · 확인 · 기록 버튼 비활성', () => {
    const h = renderToStaticMarkup(<J07DecisionClient rows={rows} statusError={null} unregistered={[]} denied="dev_account_email" />)
    expect(h).toContain('data-testid="j07-denied"')
    expect(h).toContain('개발 검수·AI 계정으로는 사람 결정을 기록할 수 없어요')
    expect(h).toMatch(/<input[^>]*type="checkbox"[^>]*disabled=""/)
    expect(h).toMatch(/<button[^>]*disabled=""[^>]*>사람 결정 14건 기록/)
    expect(h).toContain('등록 8/8문항 · 전체 14건 · 미기록 14건')
  })
  it('사람 계정 — 거부 안내 없음 · 확인 상자 활성', () => {
    const h = renderToStaticMarkup(<J07DecisionClient rows={rows} statusError={null} unregistered={[]} />)
    expect(h).not.toContain('j07-denied')
    expect(h).not.toMatch(/<input[^>]*type="checkbox"[^>]*disabled=""/)
  })
  it('대상 선택 — 기본 v4.2 가 현재 대상, teach1-v4.3 이면 1건 버튼과 AI 검수 판정을 보여 준다', () => {
    const h = renderToStaticMarkup(<J07DecisionClient rows={rows} statusError={null} unregistered={[]} />)
    expect(h).toContain('data-testid="j07-set-selector"')
    expect(h).toMatch(/<a[^>]*href="\?set=v4\.2"[^>]*aria-current="page"/)
    expect(h).toMatch(/<a[^>]*href="\?set=teach1-v4\.3"(?![^>]*aria-current)/)
    expect(h).not.toContain('j07-review')

    const one = [{ ...row(0, 'rights'), role: 'model_explanation' }]
    const t = renderToStaticMarkup(<J07DecisionClient rows={one} statusError={null} unregistered={[]} set="teach1-v4.3" review={J07_TARGET_REVIEWS['teach1-v4.3']} />)
    expect(t).toMatch(/<a[^>]*href="\?set=teach1-v4\.3"[^>]*aria-current="page"/)
    expect(t).toContain('data-testid="j07-review"')
    expect(t).toContain('docs/final/review/j07-teach1-v43-20261112')
    expect(t).toContain('AI 검수 codex(GPT-6): pass(D1~D6)')
    expect(t).toContain('AI 검수 claude(claude-opus-5-5): pass(D1~D6)')
    expect(t).toMatch(/>사람 결정 1건 기록/)
    expect(t).toContain('등록 1/1문항 · 전체 1건 · 미기록 1건')
  })
  it('미등록 대상은 안내하고 확인 상자를 막는다', () => {
    const h = renderToStaticMarkup(<J07DecisionClient rows={[row(0, 'rights')]} statusError={null} unregistered={['authored:r5-0']} set="teach1-v4.3" />)
    expect(h).toContain('등록 단계가 끝나지 않은 문항이 있어요')
    expect(h).toMatch(/<input[^>]*type="checkbox"[^>]*disabled=""/)
  })
})

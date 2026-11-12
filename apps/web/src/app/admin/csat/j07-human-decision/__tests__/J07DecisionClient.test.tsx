// apps/web/src/app/admin/csat/j07-human-decision/__tests__/J07DecisionClient.test.tsx
// J07 사람 결정 화면 — 서버가 거부할 개발 계정이면 화면에서 미리 알리고 확인 · 기록 버튼을 막는다
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh() {} }) }))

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
})

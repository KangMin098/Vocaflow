// apps/web/src/components/csat/session/__tests__/progress-view-read-failure.test.tsx
// 내 공식(/csat/formulas) — 서버 사본을 못 읽었거나(reason=server_unavailable) 읽기가 던졌을 때
//   「공식 0 · 아직 남긴 공식이 없어요 · 첫 해부 시작하기」 를 확정 사실처럼 그리지 않는다. 다시 열기는 문서 이동 <a>.
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import { emptyDissectionRecord, type DissectionCatalog } from '@/lib/csat/dissect'

import { ProgressViewBody, type ProgressViewState } from '../ProgressView'

const catalog = { items: [], families: ['f1', 'f2'], exams: {}, types: [], audit: { total: 0, fields: {}, excluded: [] } } as unknown as DissectionCatalog
const EMPTY = emptyDissectionRecord(7)
const WITH_FORMULA = { ...EMPTY, formulas: [{ tag: 't1', type: 'T01', text: '첫 문장이 주장을 세운다', sources: ['2026#31'] }] } as typeof EMPTY
const html = (state: ProgressViewState) => renderToStaticMarkup(<ProgressViewBody catalog={catalog} state={state} />)

describe('ProgressViewBody — 읽기 실패 · 서버 사본 못 읽음', () => {
  it('server_unavailable + 빈 기기 기록 → 「아직 남긴 공식이 없어요 · 첫 해부」 대신 못 읽음 안내 + 다시 불러오기 <a>', () => {
    const h = html({ status: 'ok', record: EMPTY, reason: 'server_unavailable' })
    expect(h).toContain('data-sync="server_unavailable"')
    expect(h).toMatch(/role="status"[^>]*data-testid="formulas-server-unavailable"/)
    expect(h).toContain('저장된 기준을 지금 불러오지 못했어요')
    expect(h).toContain('data-testid="formulas-unknown"')
    expect(h).not.toContain('아직 담은 기준이 없어요')
    expect(h).not.toContain('첫 해부 시작하기')
    expect(h).toMatch(/<a [^>]*href="\/csat\/formulas"[^>]*data-testid="formulas-reload"/)
  })

  it('server_unavailable + 기기 공식 있음 → 목록은 그리되 같은 안내를 머리에 둔다', () => {
    const h = html({ status: 'ok', record: WITH_FORMULA, reason: 'server_unavailable' })
    expect(h).toContain('data-testid="formulas-server-unavailable"')
    expect(h).toContain('첫 문장이 주장을 세운다')
    expect(h).not.toContain('data-testid="formulas-unknown"')
  })

  it('정상 동기화(reason null) + 빈 기록 → 기존 빈 상태 · 안내 없음', () => {
    const h = html({ status: 'ok', record: EMPTY, reason: null })
    expect(h).toContain('data-testid="formulas-empty"')
    expect(h).toContain('아직 담은 기준이 없어요')
    expect(h).toContain('첫 해부 시작하기')
    expect(h).not.toContain('formulas-server-unavailable')
    expect(h).toContain('data-sync="ok"')
  })

  it('로그인 안 함(signed_out) 은 못 읽음이 아니다 — 기존 빈 상태', () => {
    const h = html({ status: 'ok', record: EMPTY, reason: 'signed_out' })
    expect(h).toContain('data-testid="formulas-empty"')
    expect(h).not.toContain('formulas-server-unavailable')
  })

  it('읽기 예외(failed) → 「펼치는 중」 에 머물지 않고 role=alert + 다시 열기 <a>', () => {
    const h = html({ status: 'failed' })
    expect(h).not.toContain('공식을 펼치는 중')
    expect(h).toMatch(/role="alert"[^>]*data-testid="formulas-read-failed"/)
    expect(h).toContain('기준을 지금 불러오지 못했어요')
    expect(h).toMatch(/<a [^>]*href="\/csat\/formulas"[^>]*data-testid="formulas-reload"/)
    expect(h).not.toContain('기준 수')
  })

  it('loading 은 그대로', () => {
    expect(html({ status: 'loading' })).toContain('aria-busy="true"')
  })
})

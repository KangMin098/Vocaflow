// apps/web/src/components/csat/home/__tests__/continue-card-server-unavailable.test.tsx
// T-0456 — 서버에 저장된 학습 기록을 읽지 못했는데(reason=server_unavailable) 기기 기록이 비었다고
//   「처음이라면 · 3문항으로 시작」을 말하지 않는다. role=status 안내 + /csat 문서 다시 불러오기 <a>(44px).
//   로그인 안 함(signed_out) · 정상 동기화는 그대로. 실제 ContinueCard · RecordScreen. 대역: 분석 track · useCsatRecord(RecordScreen 용).
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

import type { CsatRecordState } from '../useCsatRecord'

vi.mock('@/lib/analytics/client', () => ({ track: () => {} }))
const hook = vi.hoisted(() => ({ state: null as unknown }))
vi.mock('../useCsatRecord', () => ({ useCsatRecord: () => hook.state }))

import { ContinueCard } from '../ContinueCard'
import { RecordScreen } from '../RecordScreen'

const NOW = Date.parse('2026-11-02T09:00:00Z')
const EMPTY = { version: 1 as const, seed: 1, onboarded: false, predictions: [], formulas: [], queue: [], completed: [] }
const DAY = 86_400_000
const USED = { ...EMPTY, onboarded: true, completed: [{ id: '2026#31', at: NOW - 20 * DAY }] }
const st = (record: unknown, synced: boolean, reason: CsatRecordState['reason']): CsatRecordState =>
  ({ record: record as CsatRecordState['record'], synced, reason, dueBefore: 0, now: NOW })
const card = (s: CsatRecordState) => renderToStaticMarkup(<ContinueCard state={s} />)

describe('ContinueCard — 서버 기록을 못 읽음 (T-0456)', () => {
  it('server_unavailable + 빈 기기 기록 → 「처음」 아님, role=status 안내 + /csat 다시 불러오기 <a>', () => {
    const h = card(st(EMPTY, false, 'server_unavailable'))
    expect(h).not.toContain('data-state="first"')
    expect(h).not.toContain('처음이라면')
    expect(h).not.toContain('3문항으로 시작')
    expect(h).toContain('data-state="unavailable"')
    expect(h).toMatch(/role="status"[^>]*data-testid="continue-record-unavailable"/)
    expect(h).toContain('저장된 학습 기록을 지금 불러오지 못했어요')
    const a = h.match(/<a [^>]*data-testid="continue-record-reload"[^>]*>/)?.[0] ?? ''
    expect(a).toContain('href="/csat"')
    expect(a).toContain('focus-visible:outline-2')
  })
  it('server_unavailable + 기기 기록 있음 → 기존 카드 위에 같은 안내', () => {
    const h = card(st(USED, false, 'server_unavailable'))
    expect(h).toContain('data-testid="continue-record-unavailable"')
    expect(h).not.toContain('data-state="first"')
  })
  it('signed_out + 빈 기록 → 기존 「처음이라면」 그대로, 안내 없음', () => {
    const h = card(st(EMPTY, false, 'signed_out'))
    expect(h).toContain('data-state="first"')
    expect(h).not.toContain('continue-record-unavailable')
  })
  it('정상 동기화(reason null) + 빈 기록 → 「처음이라면」 그대로', () => {
    const h = card(st(EMPTY, true, null))
    expect(h).toContain('data-state="first"')
    expect(h).not.toContain('continue-record-unavailable')
  })
})

describe('RecordScreen 상단 동기화 표시 (T-0456)', () => {
  it('server_unavailable → 「불러오지 못했어요」, 「이 기기에만 저장 중」 아님', () => {
    hook.state = st(EMPTY, false, 'server_unavailable')
    const h = renderToStaticMarkup(<RecordScreen exams={[]} itemTypes={{}} />)
    expect(h).toContain('저장된 기록을 지금 불러오지 못했어요')
    expect(h).not.toContain('이 기기에만 저장 중')
  })
  it('signed_out → 기존 「이 기기에만 저장 중」', () => {
    hook.state = st(EMPTY, false, 'signed_out')
    const h = renderToStaticMarkup(<RecordScreen exams={[]} itemTypes={{}} />)
    expect(h).toContain('이 기기에만 저장 중')
  })
})

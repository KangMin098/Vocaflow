// apps/web/src/components/csat/home/__tests__/home-landing-record-unavailable.test.tsx
// J01 감사 6 — 홈(/csat)의 레일 · 첫 제안도 서버 사본 못 읽음(reason=server_unavailable)을 「기록 없음」과 가른다(ContinueCard · RecordScreen 과 같은 규칙).
//   · 못 읽음 + 빈 기기 기록 + 지도 초점 record(no_records) → 「아직 미측정 · 첫 확인을 시작」 순서 없음, role=status 안내 + /csat 다시 열기 <a>, 레일 수 없음
//   · 못 읽음 + 이어서 카드(ContinueCard) 분기 → 안내는 그 카드 것 하나만(겹치지 않음)
//   · signed_out · 정상 동기화 → 예전 그대로(안내 없음 · 레일 수 그대로)
// 실제 HomeLanding(+ CsatRail). 대역: useCsatRecord · next/navigation · 분석 track.
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import type { CsatRecordState } from '../useCsatRecord'

vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: () => undefined }), usePathname: () => '/csat', useSearchParams: () => new URLSearchParams() }))
vi.mock('@/lib/analytics/client', () => ({ track: () => {} }))
const hook = vi.hoisted(() => ({ state: null as unknown }))
vi.mock('../useCsatRecord', () => ({ useCsatRecord: () => hook.state }))

import { HomeLanding } from '../HomeLanding'

const NOW = Date.parse('2026-11-02T09:00:00Z')
const DAY = 86_400_000
const EMPTY = { version: 1 as const, seed: 1, onboarded: false, predictions: [], formulas: [], queue: [], completed: [] }
// 진행 중 세트가 있는 기기 기록 — 「이어서」 카드 분기
const WITH_SET = { ...EMPTY, onboarded: true, active: { items: ['2026#31', '2026#32'], index: 0, startedAt: NOW - DAY }, completed: [] }
const st = (record: unknown, synced: boolean, reason: CsatRecordState['reason']): CsatRecordState =>
  ({ record: record as CsatRecordState['record'], synced, reason, dueBefore: 0, now: NOW })
const exams = [{ exam_id: '2026', label: '2026학년도 수능', items: 28 }]
const render = () => renderToStaticMarkup(<HomeLanding exams={exams} map="ok" focusKind="record" returned={null} />)

beforeEach(() => { hook.state = null })

describe('HomeLanding — 서버 기록을 못 읽음 (J01 감사 6)', () => {
  it('server_unavailable + 빈 기기 기록 → 첫 시작 순서 없음 · role=status 안내 · /csat 다시 열기 · 레일 수 없음', () => {
    hook.state = st(EMPTY, false, 'server_unavailable')
    const h = render()
    expect(h).toContain('data-record="unavailable"')
    expect(h).toMatch(/role="status"[^>]*data-testid="home-record-unavailable"/)
    expect(h).toContain('저장된 학습 기록을 지금 불러오지 못했어요')
    expect(h).toContain('기록이 없다는 뜻이 아니에요')
    expect(h.match(/<a [^>]*data-testid="home-record-reload"[^>]*>/)?.[0] ?? '').toContain('href="/csat"')
    expect(h).not.toContain('아직 미측정이에요')
    expect(h).not.toContain('aria-label="첫 학습 순서"')
    expect(h).toContain('지도에서 지금 근거와 다음 단계')
    expect(h).not.toContain('railCount')
  })

  it('signed_out + 빈 기록 → 예전 그대로(첫 시작 순서 · 안내 없음)', () => {
    hook.state = st(EMPTY, false, 'signed_out')
    const h = render()
    expect(h).toContain('data-record="ok"')
    expect(h).not.toContain('home-record-unavailable')
    expect(h).toContain('아직 미측정이에요')
    expect(h).toContain('aria-label="첫 학습 순서"')
  })

  it('정상 동기화 + 진행 중 세트 → 이어서 카드 · 레일 수 1 · 안내 없음', () => {
    hook.state = st(WITH_SET, true, null)
    const h = render()
    expect(h).toContain('data-suggest="resume"')
    expect(h).not.toContain('home-record-unavailable')
    expect(h).toMatch(/railCount[^>]*>1</)
  })

  it('server_unavailable + 진행 중 세트(이어서 카드 분기) → 안내는 ContinueCard 것 하나만 · 레일 수는 확정하지 않는다', () => {
    hook.state = st(WITH_SET, false, 'server_unavailable')
    const h = render()
    expect(h).toContain('data-suggest="resume"')
    expect(h).toContain('data-testid="continue-record-unavailable"')
    expect(h).not.toContain('home-record-unavailable')
    expect(h).not.toContain('railCount')
  })

  it('기록을 아직 읽기 전(null) → 예전 그대로 loading · 안내 없음', () => {
    hook.state = null
    const h = render()
    expect(h).toContain('data-record="loading"')
    expect(h).not.toContain('home-record-unavailable')
  })
})

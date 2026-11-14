// apps/web/src/components/csat/home/__tests__/changes-panel.test.tsx
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

vi.mock('@/lib/analytics/client', () => ({ track: vi.fn() }))

import type { MapChanges } from '@/lib/csat/map/changes'

import { ChangesPanel } from '../ChangesPanel'

const none: MapChanges = { exams: null, byTask: {}, recheck: { items: 0, correct: 0 }, apply: { items: 0, correct: 0 } }
const compared: MapChanges = {
  exams: { prev: { label: '2025학년도 수능', takenAt: '2026-10-01', raw: 80 }, latest: { label: '2027학년도 6월 모의평가', takenAt: '2026-11-14', raw: 72 }, samePaper: false },
  byTask: {
    'r.central_meaning': { exam: { before: { items: 5, correct: 2 }, after: { items: 5, correct: 4 }, early: false }, recheck: { items: 2, correct: 1 } },
    'e.evidence_location': { exam: { before: { items: 3, correct: 1 }, after: { items: 4, correct: 3 }, early: true } },
    'r.inference': { apply: { items: 1, correct: 1 } },
  },
  recheck: { items: 2, correct: 1 },
  apply: { items: 1, correct: 1 },
}
const html = (changes: MapChanges | null, reassess: { examId: string; label: string } | null = null, hasRecord = true) => renderToStaticMarkup(<ChangesPanel changes={changes} reassess={reassess} hasRecord={hasRecord} />)

describe('달라진 것 패널', () => {
  it('보일 것이 없으면 구역을 그리지 않는다', () => {
    expect(html(null)).toBe('')
    expect(html(none)).toBe('')
  })
  it('이전 시험 → 이번 시험을 항목별 문항 수로 나란히 — 점수 차이를 실력 변화로 말하지 않는다', () => {
    const h = html(compared)
    expect(h).toContain('2025학년도 수능 80점')
    expect(h).toContain('2027학년도 6월 모의평가 72점')
    expect(h).toContain('서로 다른 시험지라 점수 차이를 실력 변화로 읽지 않아요')
    expect(h).toContain('data-task="r.central_meaning" data-early="false"')
    expect(h).toContain('5문항 중 2 맞음')
    expect(h).toContain('5문항 중 4 맞음')
    expect(h).toContain('data-task="e.evidence_location" data-early="true"')
    expect(h).toContain('아직 판단하기 이릅니다')
    // 시험 비교가 없는 항목은 표에 없다 · 비율 · 예측 · 내부 기호 없음
    expect(h).not.toContain('data-task="r.inference"')
    expect(h).not.toMatch(/%|향상|상승|예상|R5|E2/)
  })
  it('같은 시험지를 다시 푼 기록이면 그렇다고 말한다', () => {
    expect(html({ ...compared, exams: { ...compared.exams!, samePaper: true } })).toContain('같은 시험지를 다시 푼 기록이라')
  })
  it('다시 확인 · 적용은 문항 수와 맞힌 수', () => {
    expect(html(compared)).toContain('다시 확인 2문항 중 1 맞음 · 다른 글 적용 1문항 중 1 맞음')
    expect(html({ ...none, apply: { items: 3, correct: 2 } })).toContain('다른 글 적용 3문항 중 2 맞음')
  })
  it('재평가 안내 — 남겨 둔 회차의 답안 입력으로 잇는다(회차를 골라 둔 주소)', () => {
    const h = html(none, { examId: 'M2706', label: '2027학년도 6월 모의평가' })
    expect(h).toContain('data-state="reassess-only"')
    expect(h).toContain('href="/csat/diagnosis?tab=records&amp;modal=new&amp;exam=M2706"')
    expect(h).toContain('지금 기록과 나란히 보여요')
    expect(h).not.toContain('csat-changes-table')
  })
})

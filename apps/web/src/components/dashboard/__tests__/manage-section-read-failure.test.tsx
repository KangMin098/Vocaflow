// apps/web/src/components/dashboard/__tests__/manage-section-read-failure.test.tsx
// T-0396 — 「학습 관리」 카드: 읽기 실패한 카드는 「없음」 문구 · 미진단 강조 · 「계획 세우기」를 보이지 않고,
//   실패를 알리며 학습자가 직접 누르는 「다시 불러오기」 하나를 둔다. 모두 성공이면 기존 출력 그대로.
//   저장소에 jsdom 이 없다 — 서버 렌더 정적 HTML 과 순수 잠금 로직(makeRefreshGuard)으로 본다.
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: () => {} }) }))

import type { ManageOverview } from '@/lib/learner/manage-overview'

import { ManageSection } from '../ManageSection'
import { makeRefreshGuard } from '../ManageReadRetry'

const base = (over: Partial<ManageOverview> = {}): ManageOverview => ({
  userName: '민지',
  vLevel: 5,
  knownWordCount: 0,
  currentStreak: 0,
  todayWords: 0,
  plan: { itemCount: 2, activityCount: 3, topMaterials: [] },
  latestReport: { week_start: '2026-10-26', total_words: 40, empathetic_note: null },
  readFailed: { level: false, plan: false, report: false },
  ...over,
})
const html = (o: ManageOverview) => renderToStaticMarkup(<ManageSection overview={o} now={new Date('2026-08-16T09:00:00Z')} />)

const EMPTY_LEVEL = '5분이면 나에게 맞는 단어가 추천돼요.'
const EMPTY_PLAN = '자료를 골라 요일별 계획을 세워요.'
const EMPTY_REPORT = '학습이 쌓이면 주마다 생겨요.'

describe('ManageSection — 읽기 실패 카드 (T-0396)', () => {
  it('진단 수준 읽기 실패: 미진단 문구 · 「수준 측정」 강조 없음, 실패 알림 + 다시 불러오기', () => {
    const h = html(base({ vLevel: null, readFailed: { level: true, plan: false, report: false } }))
    expect(h).not.toContain(EMPTY_LEVEL)
    expect(h).not.toContain('수준 측정')
    expect(h).not.toContain('data-alert="true"')
    expect(h).toContain('data-read-failed="level"')
    expect(h).toContain('role="alert"')
    expect(h.match(/data-testid="manage-read-retry"/g)?.length).toBe(1)
  })

  it('계획 읽기 실패: 「계획 세우기」 · 빈 계획 문구 없음', () => {
    const h = html(base({ plan: null, readFailed: { level: false, plan: true, report: false } }))
    expect(h).not.toContain(EMPTY_PLAN)
    expect(h).not.toContain('계획 세우기')
    expect(h).toContain('data-read-failed="plan"')
  })

  it('리포트 읽기 실패: 빈 리포트 문구 없음', () => {
    const h = html(base({ latestReport: null, readFailed: { level: false, plan: false, report: true } }))
    expect(h).not.toContain(EMPTY_REPORT)
    expect(h).toContain('data-read-failed="report"')
  })

  it('여러 카드가 실패해도 다시 불러오기 단추는 하나', () => {
    const h = html(base({ vLevel: null, plan: null, latestReport: null, readFailed: { level: true, plan: true, report: true } }))
    expect(h.match(/data-testid="manage-read-retry"/g)?.length).toBe(1)
    for (const t of [EMPTY_LEVEL, EMPTY_PLAN, EMPTY_REPORT, '계획 세우기', '수준 측정']) expect(h).not.toContain(t)
  })

  it('모두 성공(진짜 빈 상태 포함): 기존 문구 · 강조 그대로, 실패 표시 · 단추 없음', () => {
    const empty = html(base({ vLevel: null, plan: null, latestReport: null }))
    for (const t of [EMPTY_LEVEL, EMPTY_PLAN, EMPTY_REPORT, '계획 세우기', '수준 측정']) expect(empty).toContain(t)
    expect(empty).toContain('data-alert="true"')
    expect(empty).not.toContain('data-read-failed')
    expect(empty).not.toContain('manage-read-retry')
    const full = html(base())
    expect(full).toContain('>V5<')
    expect(full).not.toContain('manage-read-retry')
  })
})

describe('makeRefreshGuard — 직접 누른 1회만, 진행 중 연타 무시, 자동 재시도 없음', () => {
  it('진행 중에는 다시 부르지 않고, 끝난 뒤에만 다시 누를 수 있다', () => {
    const g = makeRefreshGuard()
    let calls = 0
    const refresh = () => {
      calls += 1
    }
    expect(g.trigger(refresh)).toBe(true)
    expect(g.trigger(refresh)).toBe(false)
    expect(g.trigger(refresh)).toBe(false)
    expect(calls).toBe(1)
    g.release()
    expect(g.trigger(refresh)).toBe(true)
    expect(calls).toBe(2)
  })
  it('refresh 가 던져도 잠금이 풀리고 다시 시도는 학습자 몫이다', () => {
    const g = makeRefreshGuard()
    expect(() =>
      g.trigger(() => {
        throw new Error('x')
      }),
    ).toThrow()
    expect(g.trigger(() => {})).toBe(true)
  })
})

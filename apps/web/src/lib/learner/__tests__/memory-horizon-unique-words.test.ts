// apps/web/src/lib/learner/__tests__/memory-horizon-unique-words.test.ts
// T-0348 — 28일 카드의 「리뷰한 단어」는 날짜별 고유 수의 합이 아니라 보이는 날짜(KST) 안의 서로 다른 vocabulary_id 수다.
// 실제 memory-horizon.ts 의 buildTrace28 을 부른다 — 서버 전용 의존(클라이언트 · 캐시 · 다른 조회)만 막는다.
import { describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))
vi.mock('react', async (orig) => ({ ...(await orig<typeof import('react')>()), cache: <T,>(fn: T) => fn }))
vi.mock('@/lib/supabase/server', () => ({ createClient: vi.fn() }))
vi.mock('@/lib/supabase/paged-select', () => ({ pagedSelect: vi.fn() }))
vi.mock('../growth-stats', () => ({ fetchGrowthStats: vi.fn() }))

import { buildTrace28 } from '../memory-horizon'

const DATES = ['2026-10-30', '2026-10-31', '2026-11-01']
// KST 정오 = UTC 03:00
const at = (date: string, hourUtc = 3) => `${date}T${String(hourUtc).padStart(2, '0')}:00:00.000Z`
const row = (id: string | null, date: string, hourUtc?: number) => ({ vocabulary_id: id, attempted_at: at(date, hourUtc) })

describe('buildTrace28 — 서로 다른 리뷰 단어 (T-0348)', () => {
  it('같은 단어 3개를 사흘 → 3 (날짜별 합 9 가 아니다), 막대 · 리뷰 수는 그대로', () => {
    const rows = DATES.flatMap((d) => ['a', 'b', 'c'].map((id) => row(id, d)))
    const r = buildTrace28(rows, DATES)
    expect(r.uniqueWords28).toBe(3)
    expect(r.days28).toEqual(DATES.map((date) => ({ date, reviews: 3, words: 3 })))
  })
  it('겹치는 id 는 합집합, 같은 날 중복은 한 번', () => {
    const rows = [row('a', DATES[0]), row('a', DATES[0]), row('b', DATES[0]), row('b', DATES[1]), row('c', DATES[2])]
    const r = buildTrace28(rows, DATES)
    expect(r.uniqueWords28).toBe(3)
    expect(r.days28.map((d) => [d.reviews, d.words])).toEqual([[3, 2], [1, 1], [1, 1]])
  })
  it('null id 와 보이는 날짜 밖의 기록은 세지 않는다', () => {
    const rows = [row(null, DATES[0]), row('out', '2026-10-01'), row('a', DATES[1])]
    const r = buildTrace28(rows, DATES)
    expect(r.uniqueWords28).toBe(1)
    expect(r.days28.map((d) => d.reviews)).toEqual([1, 1, 0])
  })
  it('KST 날짜 경계: UTC 전날 15시 이후는 다음 KST 날짜다', () => {
    // 2026-10-29T16:00Z = KST 10-30 01:00 → 보이는 첫날 / 2026-10-29T14:00Z = KST 10-29 23:00 → 밖
    const rows = [{ vocabulary_id: 'in', attempted_at: '2026-10-29T16:00:00.000Z' }, { vocabulary_id: 'out', attempted_at: '2026-10-29T14:00:00.000Z' }]
    const r = buildTrace28(rows, DATES)
    expect(r.uniqueWords28).toBe(1)
    expect(r.days28[0]).toEqual({ date: DATES[0], reviews: 1, words: 1 })
  })
})

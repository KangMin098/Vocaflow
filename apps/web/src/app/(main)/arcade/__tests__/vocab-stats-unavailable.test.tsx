// apps/web/src/app/(main)/arcade/__tests__/vocab-stats-unavailable.test.tsx
// T-0473 — /arcade 내 단어 수(vocabularies head count) 조회가 실패하면(오류 · null · 예외) 「단어 0개」·「맛보기」·
//   로그인 권유 · 코스 판(N개 더 필요)을 말하지 않는다. 코스 판 자리에 role=status 안내 + /arcade 문서 다시 불러오기 <a>(44px).
//   실제 arcade/page.tsx(CourseBoard · 섹션 · 오늘의 게임 포함). 대역: Supabase 서버 클라이언트(신원 · 개수 통제) · next/image.
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

type Count = { count: number | null; error: unknown } | 'throw'
const ctl = vi.hoisted(() => ({
  user: 'u1' as string | null,
  authErrorName: null as string | null,
  total: { count: 300, error: null } as Count,
  due: { count: 12, error: null } as Count,
  tables: [] as string[],
}))
vi.mock('next/image', () => ({ default: () => null }))
vi.mock('@/lib/supabase/server', () => ({
  createClient: async () => ({
    auth: {
      getUser: async () => ({
        data: { user: ctl.user ? { id: ctl.user } : null },
        error: ctl.authErrorName ? { name: ctl.authErrorName, message: 'PRIVATE_AUTH' } : null,
      }),
    },
    from(table: string) {
      ctl.tables.push(table)
      let isDue = false
      const chain: Record<string, unknown> = {}
      for (const m of ['select', 'eq', 'not', 'neq', 'in', 'order', 'limit']) chain[m] = () => chain
      chain.or = () => { isDue = true; return chain }
      chain.maybeSingle = async () => ({ data: null, error: null })
      chain.then = (ok: (v: unknown) => unknown, bad?: (e: unknown) => unknown) => {
        const c = isDue ? ctl.due : ctl.total
        if (c === 'throw') return Promise.reject(new Error('PRIVATE_COUNT_REJECTION')).then(ok, bad)
        return Promise.resolve({ data: null, ...c }).then(ok, bad)
      }
      return chain
    },
  }),
}))

import ArcadePage from '../page'

const html = async () => renderToStaticMarkup(await ArcadePage({ searchParams: {} }))
beforeEach(() => {
  ctl.user = 'u1'; ctl.authErrorName = null; ctl.tables = []
  ctl.total = { count: 300, error: null }; ctl.due = { count: 12, error: null }
})

function expectUnavailable(h: string) {
  expect(h).toMatch(/role="status"[^>]*data-testid="arcade-vocab-stats-unavailable"/)
  const a = h.match(/<a [^>]*data-testid="arcade-vocab-stats-reload"[^>]*>/)?.[0] ?? ''
  expect(a).toContain('href="/arcade"')
  expect(a).toContain('min-h-[44px]')
  expect(h).not.toMatch(/단어가? \d+개/) // 라벨 「단어 N개」 · 코스 판 빈 상태 「단어가 0개예요」
  expect(h).not.toContain('로그인하고 단어 모으러 가기')
  // 배지 「맛보기」 · 오늘의 게임 「맛보기 단어로 진행」 을 말하지 않는다(페이지 하단의 일반 설명 문단은 상태 주장이 아니라 제외)
  expect(h).not.toContain('>맛보기<')
  expect(h).not.toContain('맛보기 단어로 진행')
  expect(h).not.toContain('복습 임박')
  expect(h).not.toContain('PRIVATE_')
  expect(h).toContain('Today&rsquo;s Experiment'.replace('&rsquo;', '’')) // 오늘의 게임은 그대로
}

describe('/arcade — 내 단어 수 조회 실패 (T-0473)', () => {
  it('총수 개수 오류 → 「단어 0개」 대신 안내, 코스 판 없음', async () => {
    ctl.total = { count: null, error: { message: 'PRIVATE_COUNT' } }
    expectUnavailable(await html())
  })
  it('복습 임박 개수 오류 → 같은 처리', async () => {
    ctl.due = { count: null, error: { message: 'PRIVATE_COUNT' } }
    expectUnavailable(await html())
  })
  it('개수 null(오류 없음) → 같은 처리', async () => {
    ctl.total = { count: null, error: null }
    expectUnavailable(await html())
  })
  it('개수 조회 예외(거부) → 같은 처리', async () => {
    ctl.total = 'throw'
    expectUnavailable(await html())
  })
  it('신원 조회 오류(세션 없음 아님) → 로그인 권유 대신 안내', async () => {
    ctl.user = null; ctl.authErrorName = 'AuthRetryableFetchError'
    expectUnavailable(await html())
  })
  it('사용자 + 신원 오류(세션 없음 아님) → 개수를 읽지 않고 안내(실제 수 300 · 12 를 보이지 않음)', async () => {
    ctl.user = 'u1'; ctl.authErrorName = 'AuthRetryableFetchError'
    const h = await html()
    expectUnavailable(h)
    expect(h).not.toContain('300')
    expect(ctl.tables.filter((x) => x === 'vocabularies')).toHaveLength(0)
  })
  it('세션 없음(확정 비로그인) → 기존 로그인 권유 그대로, 안내 없음', async () => {
    ctl.user = null; ctl.authErrorName = 'AuthSessionMissingError'
    const h = await html()
    expect(h).toContain('로그인하고 단어 모으러 가기')
    expect(h).not.toContain('arcade-vocab-stats-unavailable')
  })
  it('정상 300 · 임박 12 → 「단어 300개」 · 「복습 임박 12개」 그대로, 안내 없음', async () => {
    const h = await html()
    expect(h).toContain('단어 300개')
    expect(h).toContain('복습 임박 12개')
    expect(h).not.toContain('arcade-vocab-stats-unavailable')
  })
})

// apps/web/src/lib/learner/__tests__/session-queue-total-unknown.test.ts
// T-0477 — 전체 개수(head count) 조회가 실패했을 때 세션 개수(≤50)를 「내 단어 전체」로 말하지 않는지 본다.
//   (a) rows 50 + count 오류 → vocabTotalKnown=false · capped=true, /practice 머리글에 총수를 넘기지 않음
//   (b) count 225 성공 → 그대로 225 · capped=true
//   (c) 0행 · count 0 → 빈 큐 그대로
//   (d) /practice 페이지가 모르는 총수를 PracticeChooser 에 null 로 넘긴다
// 대역: Supabase 클라이언트(조회 두 개만) · server-only · /practice 의 서버 의존. 실제 DB 0.
// SQ_QUERY_SRC · SQ_PAGE_SRC 로 다른 원본(기준 커밋 사본)을 시험한다.
import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))

const QUERY_SRC = process.env.SQ_QUERY_SRC ?? '../session-queue-query'
const PAGE_SRC = process.env.SQ_PAGE_SRC ?? '../../../app/(main)/practice/page'

type Res = { data?: unknown; count?: number | null; error?: unknown }

function client(rows: Res, head: Res) {
  return {
    from(table: string) {
      expect(table).toBe('vocabularies')
      return {
        select(_cols: string, opts?: { head?: boolean }) {
          const res = opts?.head ? head : rows
          const c: Record<string, unknown> = {}
          for (const m of ['eq', 'order', 'limit', 'in', 'is', 'not']) c[m] = () => c
          c.then = (ok: (v: unknown) => unknown, ko: (e: unknown) => unknown) =>
            Promise.resolve({ data: null, count: null, error: null, ...res }).then(ok, ko)
          return c
        },
      }
    },
  }
}

const rowsOf = (n: number) =>
  Array.from({ length: n }, (_v, i) => ({
    id: `v${i}`, word: `w${i}`, stability: 3, last_review_at: '2026-10-01T00:00:00Z', next_review_at: '2026-10-05T00:00:00Z',
  }))

async function loadQuery() {
  return (await import(/* @vite-ignore */ QUERY_SRC)) as typeof import('../session-queue-query')
}

describe('fetchSessionQueue — 전체 개수를 모를 때', () => {
  it('(a) rows 50 + count 오류 → 총수 모름 · 상한 걸림', async () => {
    const { fetchSessionQueue } = await loadQuery()
    const q = await fetchSessionQueue(client({ data: rowsOf(50) }, { error: { message: 'fetch failed' } }) as never, 'u-1')
    expect(q.words).toHaveLength(50)
    expect(q.vocabTotalKnown).toBe(false)
    expect(q.capped).toBe(true)
    expect(q.vocabTotal).toBe(50) // 호환용 값 — 소비자는 vocabTotalKnown 으로 거른다
  })

  it('(b) count 225 성공 → 225 · 상한 걸림', async () => {
    const { fetchSessionQueue } = await loadQuery()
    const q = await fetchSessionQueue(client({ data: rowsOf(50) }, { count: 225 }) as never, 'u-1')
    expect(q.vocabTotal).toBe(225)
    expect(q.vocabTotalKnown).not.toBe(false)
    expect(q.capped).toBe(true)
  })

  it('(c) 0행 · count 0 → 빈 큐', async () => {
    const { fetchSessionQueue } = await loadQuery()
    const q = await fetchSessionQueue(client({ data: [] }, { count: 0 }) as never, 'u-1')
    expect(q.words).toEqual([])
    expect(q.vocabTotal).toBe(0)
    expect(q.vocabTotalKnown).not.toBe(false)
    expect(q.capped).toBe(false)
  })
})

// ── (d) /practice 페이지 결속 ─────────────────────────────────────────────
const queueRef: { current: unknown } = { current: null }
// 위 describe 는 실제 조회부를 쓰므로 hoist 되는 vi.mock 이 아니라 여기서만 doMock 한다.
function mockPageDeps() {
  vi.resetModules()
  vi.doMock('@/lib/supabase/server', () => ({
    createClient: async () => ({ auth: { getUser: async () => ({ data: { user: { id: 'u-1' } }, error: null }) } }),
  }))
  vi.doMock('@/lib/learner/session-queue-query', () => ({ fetchSessionQueue: async () => queueRef.current }))
  vi.doMock('@/lib/game/due-words', () => ({ fetchDueGameWords: async () => ({ words: [], total: 0 }) }))
  vi.doMock('@/lib/learner/dcp-actions', () => ({ fetchDcpPracticeItems: async () => ({ active: false, items: [] }) }))
  vi.doMock('@/components/ui/ios', () => ({ Screen: (p: { children: unknown }) => p.children }))
  vi.doMock('@/app/(main)/practice/PracticeChooser', () => ({ PracticeChooser: () => null }))
}

async function chooserProps(queue: unknown) {
  queueRef.current = queue
  mockPageDeps()
  const mod = (await import(/* @vite-ignore */ PAGE_SRC)) as {
    default: (props: { searchParams?: Record<string, string | string[] | undefined> }) => Promise<{ props: { children: { props: Record<string, unknown> } } }>
  }
  // App Router 페이지는 항상 props 객체를 받는다(T-0508 뒤 searchParams 를 구조분해 — d57e4c30d 가 `= {}` 기본값을 뺐다). 빈 객체가 실제 호출 모양이다.
  const el = await mod.default({})
  return el.props.children.props
}

describe('/practice — 머리글 총수', () => {
  beforeEach(() => { queueRef.current = null })

  it('(d) 총수를 모르면 ownedTotal=null (「내 단어 50개」 금지)', async () => {
    const p = await chooserProps({ words: rowsOf(50), vocabTotal: 50, vocabTotalKnown: false, capped: true })
    expect(p.ownedTotal).toBeNull()
    expect(p.sessionSize).toBe(50)
  })

  it('(d2) 센 총수는 그대로 넘긴다', async () => {
    const p = await chooserProps({ words: rowsOf(50), vocabTotal: 225, vocabTotalKnown: true, capped: true })
    expect(p.ownedTotal).toBe(225)
  })
})

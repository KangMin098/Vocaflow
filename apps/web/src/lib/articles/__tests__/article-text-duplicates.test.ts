// apps/web/src/lib/articles/__tests__/article-text-duplicates.test.ts
//
// 같은 학습자 · 같은 기사 마커(`article:<id>`)의 texts 행이 **둘**일 때(start-learning 의 SELECT→INSERT 경합이 남긴 중복) —
// 마커를 찾는 세 조회(start-learning · article-practice-actions.findOwnArticleText · set-membership-query.loadOwnArticleReader)가
// 오류로 멈추지 않고 가장 오래된 행(정본)을 쓴다. maybeSingle 은 2행에서 PGRST116 오류라 학습 시작 · 기사 연습 · 단어장 범위 확인이 모두 막혔다.
// 서버 fake: 메모리 표 + PostgREST 체인(select/eq/order/limit/maybeSingle/insert) · rpc. 실제 Auth · DB 0. 0행 · 1행 동작은 그대로임을 함께 본다.
import { beforeEach, describe, expect, it, vi } from 'vitest'

const USER = 'aaaaaaaa-0000-4000-8000-00000000000a'
const ARTICLE = 'bbbbbbbb-0000-4000-8000-00000000000b'
const BODY = 'The harbor was quiet. Ships waited for the tide.'

type Row = Record<string, unknown>
const db = vi.hoisted(() => ({
  texts: [] as Row[],
  rpcCalls: [] as { name: string; params: Record<string, unknown> }[],
  contentReads: [] as string[],
  inserts: [] as Row[],
}))

type Filter = { col: string; val: unknown }
function tableRows(table: string, filters: Filter[]): Row[] {
  if (table === 'texts') return db.texts.filter((r) => filters.every((f) => r[f.col] === f.val))
  if (table === 'user_profiles') return [{ status: 'active' }]
  if (table === 'library_articles') return [{ title: 'Harbor', author: null, content: BODY, cefr_level: 'B1', status: 'published', copyright_safe_in_kr: true }]
  if (table === 'v_text_content') {
    const id = filters.find((f) => f.col === 'id')?.val
    if (typeof id === 'string') db.contentReads.push(id)
    return db.texts.some((r) => r.id === id) ? [{ id, content: BODY, paragraph_offsets: [] }] : []
  }
  return []
}

function chain(table: string) {
  const filters: Filter[] = []
  let ordered: { col: string; asc: boolean } | null = null
  let limit: number | null = null
  const run = () => {
    let rows = tableRows(table, filters)
    if (ordered) rows = [...rows].sort((a, b) => String(a[ordered!.col]).localeCompare(String(b[ordered!.col])) * (ordered!.asc ? 1 : -1))
    if (limit !== null) rows = rows.slice(0, limit)
    return rows
  }
  const self = {
    select: () => self,
    eq: (col: string, val: unknown) => { filters.push({ col, val }); return self },
    order: (col: string, o?: { ascending?: boolean }) => { ordered = { col, asc: o?.ascending !== false }; return self },
    limit: (n: number) => { limit = n; return self },
    maybeSingle: async () => {
      const rows = run()
      if (rows.length > 1) return { data: null, error: { code: 'PGRST116', message: 'JSON object requested, multiple (or no) rows returned' } }
      return { data: rows[0] ?? null, error: null }
    },
    then: (resolve: (v: unknown) => void) => resolve({ data: run(), error: null }),
    insert: (row: Row) => {
      db.inserts.push(row)
      return { select: () => ({ single: async () => ({ data: { id: 'text-new' }, error: null }) }) }
    },
  }
  return self
}

function fakeClient() {
  return {
    auth: { getUser: async () => ({ data: { user: { id: USER } }, error: null }) },
    from: (table: string) => chain(table),
    rpc: async (name: string, params: Record<string, unknown>) => {
      db.rpcCalls.push({ name, params })
      if (name === 'get_chapter_content') return { data: db.texts.some((r) => r.id === params.p_text_id) ? BODY : null, error: null }
      if (name === 'subscribe_article_word_set') return { data: null, error: null }
      if (name === 'article_practice_items') return { data: [], error: null }
      return { data: null, error: null }
    },
  }
}

vi.mock('server-only', () => ({}))
vi.mock('@/lib/supabase/server', () => ({ createClient: async () => fakeClient() }))

import { startArticleLearning } from '../start-learning'
import { loadArticlePractice } from '@/lib/learner/article-practice-actions'
import { loadOwnArticleReader } from '@/lib/wordvault/set-membership-query'

const text = (id: string, created_at: string): Row => ({ id, user_id: USER, source_url: `article:${ARTICLE}`, created_at })

beforeEach(() => {
  db.texts = [text('text-newer', '2026-11-09T02:00:00.000Z'), text('text-oldest', '2026-11-08T01:00:00.000Z')]
  db.rpcCalls = []
  db.contentReads = []
  db.inserts = []
})

describe('같은 기사 마커의 texts 행이 둘일 때 — 가장 오래된 행으로 진행한다', () => {
  it('startArticleLearning: 새 행을 만들지 않고 가장 오래된 행을 재사용한다', async () => {
    const res = await startArticleLearning(ARTICLE)
    expect(res).toEqual({ ok: true, textId: 'text-oldest' })
    expect(db.inserts).toEqual([])
    expect(db.rpcCalls.map((c) => c.name)).toEqual(['subscribe_article_word_set'])
  })

  it('loadArticlePractice: 관문이 lookup_failed · not_opened 가 아니라 가장 오래된 글 본문으로 통과한다', async () => {
    const res = await loadArticlePractice(ARTICLE)
    // 문항 RPC 는 빈 목록을 돌려주므로 관문 통과 뒤의 no_items 가 맞다(관문 실패면 lookup_failed · not_opened)
    expect(res).toEqual(expect.objectContaining({ ok: false, reason: 'no_items', returnTextId: 'text-oldest' }))
    expect(db.rpcCalls.find((c) => c.name === 'get_chapter_content')?.params).toEqual({ p_text_id: 'text-oldest' })
  })

  it('loadOwnArticleReader: 가장 오래된 글의 Reader 본문으로 문장 번호를 만든다', async () => {
    const res = await loadOwnArticleReader(fakeClient() as never, ARTICLE, BODY, { harbor: 'The harbor was quiet.' })
    expect(db.contentReads).toEqual(['text-oldest'])
    expect(res).toEqual(expect.objectContaining({ textId: 'text-oldest', anchors: { harbor: expect.any(Number) } }))
  })
})

describe('그대로 지키는 것 — 0행 · 1행', () => {
  it('1행이면 그 행을 쓴다(세 조회 모두)', async () => {
    db.texts = [text('text-only', '2026-11-08T01:00:00.000Z')]
    expect(await startArticleLearning(ARTICLE)).toEqual({ ok: true, textId: 'text-only' })
    expect(await loadArticlePractice(ARTICLE)).toEqual(expect.objectContaining({ reason: 'no_items', returnTextId: 'text-only' }))
    expect((await loadOwnArticleReader(fakeClient() as never, ARTICLE, BODY, { harbor: 'The harbor was quiet.' }))?.textId).toBe('text-only')
  })

  it('0행이면 start-learning 은 새 행을 만들고, 연습은 not_opened, Reader 근거는 없다', async () => {
    db.texts = []
    expect(await startArticleLearning(ARTICLE)).toEqual({ ok: true, textId: 'text-new' })
    expect(db.inserts).toHaveLength(1)
    expect(await loadArticlePractice(ARTICLE)).toEqual({ ok: false, reason: 'not_opened' })
    expect(await loadOwnArticleReader(fakeClient() as never, ARTICLE, BODY, { harbor: 'The harbor was quiet.' })).toBeNull()
  })
})

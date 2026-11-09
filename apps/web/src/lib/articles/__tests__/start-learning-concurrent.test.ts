// apps/web/src/lib/articles/__tests__/start-learning-concurrent.test.ts
//
// 두 탭이 같은 기사로 동시에 학습을 시작할 때(SELECT→INSERT 경합) — 메모리 fake 로 재현한다. 실제 Auth · DB 0.
// ① 같은 프로세스 동시 호출은 INSERT 1회로 합쳐진다 ② 다른 요청이 이미 행을 넣은 경합에서는 INSERT 뒤 다시 읽어 정본(가장 오래된 행)으로 모은다
// ③ 행은 지우지 않는다 ④ 목록 dedupe 가 같은 정본을 고른다. DB UNIQUE 제약과 같은 보장은 아니다(프로세스가 다르면 중복 행은 남는다).
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { dedupeByMarker, pickCanonical } from '../canonical-text'

const USER = 'aaaaaaaa-0000-4000-8000-00000000000a'
const ARTICLE = 'bbbbbbbb-0000-4000-8000-00000000000b'
const MARKER = `article:${ARTICLE}`

type Row = Record<string, unknown>
const db = vi.hoisted(() => ({
  texts: [] as Row[],
  inserts: 0,
  deletes: 0,
  seq: 0,
  /** 첫 SELECT 이후 · INSERT 직전에 끼어드는 다른 요청(다른 서버 인스턴스의 탭)을 흉내 낸다. */
  raceBeforeInsert: null as null | (() => void),
  failReread: false,
}))

function chain(table: string) {
  const filters: { col: string; val: unknown }[] = []
  let asc: boolean | null = null
  let lim: number | null = null
  let selected = ''
  const run = () => {
    if (table === 'library_articles') return [{ title: 'T', author: null, content: 'Body.', cefr_level: 'B1', status: 'published', copyright_safe_in_kr: true }]
    let rows = db.texts.filter((r) => filters.every((f) => r[f.col] === f.val))
    if (asc !== null) rows = [...rows].sort((a, b) => String(a.created_at).localeCompare(String(b.created_at)))
    if (lim !== null) rows = rows.slice(0, lim)
    return rows
  }
  const self = {
    select: (cols?: string) => { selected = cols ?? ''; return self },
    eq: (col: string, val: unknown) => { filters.push({ col, val }); return self },
    order: (_c: string, o?: { ascending?: boolean }) => { asc = o?.ascending !== false; return self },
    limit: (n: number) => { lim = n; return self },
    maybeSingle: async () => ({ data: run()[0] ?? null, error: null }),
    then: (resolve: (v: unknown) => void) => {
      if (table === 'texts' && selected.includes('created_at') && db.failReread) return resolve({ data: null, error: { message: 'boom' } })
      return resolve({ data: run(), error: null })
    },
    delete: () => { db.deletes++; return self },
    insert: (row: Row) => ({
      select: () => ({
        single: async () => {
          await Promise.resolve()
          db.raceBeforeInsert?.()
          db.raceBeforeInsert = null
          db.inserts++
          const id = `text-${++db.seq}`
          db.texts.push({ ...row, id, created_at: `2026-11-09T00:00:0${db.seq}.000Z` })
          return { data: { id }, error: null }
        },
      }),
    }),
  }
  return self
}

vi.mock('@/lib/supabase/server', () => ({
  createClient: async () => ({
    auth: { getUser: async () => ({ data: { user: { id: USER } }, error: null }) },
    from: (t: string) => chain(t),
    rpc: async () => ({ data: null, error: null }),
  }),
}))

import { startArticleLearning } from '../start-learning'

beforeEach(() => {
  db.texts = []
  db.inserts = 0
  db.deletes = 0
  db.seq = 0
  db.raceBeforeInsert = null
  db.failReread = false
})

describe('startArticleLearning 동시 시작', () => {
  it('같은 프로세스의 동시 두 호출은 INSERT 한 번 · 같은 textId', async () => {
    const [a, b] = await Promise.all([startArticleLearning(ARTICLE), startArticleLearning(ARTICLE)])
    expect(a).toEqual({ ok: true, textId: 'text-1' })
    expect(b).toEqual(a)
    expect(db.inserts).toBe(1)
  })

  it('끝난 뒤 다시 부르면 진행 중 Promise 를 재사용하지 않고 기존 행을 다시 조회한다', async () => {
    await startArticleLearning(ARTICLE)
    const again = await startArticleLearning(ARTICLE)
    expect(again).toEqual({ ok: true, textId: 'text-1' })
    expect(db.inserts).toBe(1)
  })

  it('다른 요청이 먼저 행을 넣은 경합: 다시 읽어 가장 오래된 행으로 모으고 아무것도 지우지 않는다', async () => {
    db.raceBeforeInsert = () => {
      db.texts.push({ id: 'text-other-tab', user_id: USER, source_url: MARKER, created_at: '2026-11-08T23:59:59.000Z' })
    }
    const res = await startArticleLearning(ARTICLE)
    expect(res).toEqual({ ok: true, textId: 'text-other-tab' })
    expect(db.texts).toHaveLength(2) // 중복 행은 남는다 — DB 제약 같은 보장 아님
    expect(db.deletes).toBe(0)
    // 다음 진입도 같은 정본
    expect(await startArticleLearning(ARTICLE)).toEqual({ ok: true, textId: 'text-other-tab' })
  })

  it('다시 읽기가 실패하면 방금 만든 행으로 계속한다', async () => {
    db.failReread = true
    expect(await startArticleLearning(ARTICLE)).toEqual({ ok: true, textId: 'text-1' })
  })
})

describe('정본 규칙', () => {
  const rows = [
    { id: 'b', created_at: '2026-11-09T01:00:00Z', k: MARKER },
    { id: 'x', created_at: '2026-11-01T00:00:00Z', k: null },
    { id: 'a', created_at: '2026-11-08T01:00:00Z', k: MARKER },
    { id: 'c', created_at: '2026-11-08T01:00:00Z', k: MARKER },
  ]
  it('pickCanonical: 가장 오래된 created_at, 같으면 id 사전순', () => {
    expect(pickCanonical(rows.filter((r) => r.k))?.id).toBe('a')
    expect(pickCanonical([])).toBeNull()
  })
  it('dedupeByMarker: 마커별 정본만 남기고 순서·마커 없는 행은 유지', () => {
    expect(dedupeByMarker(rows, (r) => r.k).map((r) => r.id)).toEqual(['x', 'a'])
  })
})

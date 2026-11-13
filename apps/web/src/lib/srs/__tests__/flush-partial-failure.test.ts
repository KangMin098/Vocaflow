// apps/web/src/lib/srs/__tests__/flush-partial-failure.test.ts
//
// flushPendingSrsResults 의 **쓰기 중간 실패 뒤 재전송** — 같은 평가가 카드 D/S 에 두 번 적용되지 않는가.
//
// 멱등 가드는 (vocabulary_id, attempted_at) 의 learning_records 로 이미 적재된 평가를 거른다. 그런데 카드 update 와
// 기록 insert 가 떨어져 있으면, 두 번째 카드 update 가 실패한 순간 첫 카드는 update 만 되고 기록은 없다 → ok:false 로
// 큐가 남아 그대로 재전송 → 가드는 기록이 없으니 첫 카드에 같은 평가를 **다시** 적용한다(review_count 2 · D/S 두 번 이동).
// 서버 fake 는 메모리 표(vocabularies · learning_records) — 실제 Auth · DB 0. 실패 지점은 시험이 고른다.
import { beforeEach, describe, expect, it, vi } from 'vitest'

const USER = 'user-A'

type VocabRow = Record<string, unknown> & { id: string; user_id: string; word: string }
type RecordRow = { user_id: string; vocabulary_id: string; attempted_at: string; rating: number; module: string }

const db = vi.hoisted(() => ({
  vocab: [] as VocabRow[],
  records: [] as RecordRow[],
  failUpdateIds: new Set<string>(),
  failInsertVocabIds: new Set<string>(),
  updates: [] as { id: string; payload: Record<string, unknown> }[],
  failRecordSelect: false,
  hideRecordsFromSelect: false,
  uniqueIndex: false,
}))

type Filter = { op: 'eq' | 'in' | 'gte' | 'lte'; col: string; val: unknown }
function matches(row: Record<string, unknown>, f: Filter): boolean {
  const v = row[f.col]
  if (f.op === 'eq') return v === f.val
  if (f.op === 'in') return (f.val as unknown[]).includes(v)
  const a = Date.parse(String(v))
  const b = Date.parse(String(f.val))
  return f.op === 'gte' ? a >= b : a <= b
}

function chain(table: string, kind: 'select' | 'update', payload?: Record<string, unknown>) {
  const filters: Filter[] = []
  const self = {
    eq: (col: string, val: unknown) => { filters.push({ op: 'eq', col, val }); return self },
    in: (col: string, val: unknown) => { filters.push({ op: 'in', col, val }); return self },
    gte: (col: string, val: unknown) => { filters.push({ op: 'gte', col, val }); return self },
    lte: (col: string, val: unknown) => { filters.push({ op: 'lte', col, val }); return self },
    then: (resolve: (v: unknown) => void) => {
      const rows = (table === 'vocabularies' ? db.vocab : db.records) as Record<string, unknown>[]
      const hit = rows.filter((r) => filters.every((f) => matches(r, f)))
      if (kind === 'select' && table === 'learning_records' && db.failRecordSelect) return resolve({ data: null, error: { message: 'select failed' } })
      if (kind === 'select' && table === 'learning_records' && db.hideRecordsFromSelect) return resolve({ data: [], error: null })
      if (kind === 'select') return resolve({ data: hit.map((r) => ({ ...r })), error: null })
      for (const r of hit) {
        if (db.failUpdateIds.has(String(r.id))) return resolve({ data: null, error: { message: `update failed for ${r.id}` } })
        db.updates.push({ id: String(r.id), payload: payload! })
        Object.assign(r, payload)
      }
      return resolve({ data: null, error: null })
    },
  }
  return self
}

vi.mock('@/lib/supabase/server', () => ({
  createClient: async () => ({
    auth: { getUser: async () => ({ data: { user: { id: USER } }, error: null }) },
    rpc: async () => ({ data: null, error: null }),
    from: (table: string) => ({
      select: () => chain(table, 'select'),
      update: (payload: Record<string, unknown>) => chain(table, 'update', payload),
      insert: async (rows: RecordRow | RecordRow[]) => {
        const list = Array.isArray(rows) ? rows : [rows]
        if (list.some((r) => db.failInsertVocabIds.has(r.vocabulary_id))) return { data: null, error: { message: 'insert failed' } }
        if (db.uniqueIndex && list.some((r) => db.records.some((x) => x.user_id === r.user_id && x.vocabulary_id === r.vocabulary_id && Date.parse(x.attempted_at) === Date.parse(r.attempted_at))))
          return { data: null, error: { message: 'duplicate key', code: '23505' } }
        db.records.push(...list)
        return { data: null, error: null }
      },
    }),
  }),
}))

import { flushPendingSrsResults } from '../flush-actions'

const T1 = '2026-11-09T01:00:00.000Z'
const T2 = '2026-11-09T01:00:05.000Z'
const vocab = (id: string, word: string): VocabRow => ({
  id, user_id: USER, text_id: 't', word, meaning: '뜻', example_sentence: null, pronunciation: null,
  difficulty: 0, stability: 0, last_review_at: null, next_review_at: null, module_history: [], review_count: 0, created_at: T1,
})
const items = () => [
  { word: 'apple', rating: 3, reviewedAt: T1, module: 'flashcard', owner: USER },
  { word: 'banana', rating: 3, reviewedAt: T2, module: 'flashcard', owner: USER },
]
const card = (id: string) => db.vocab.find((r) => r.id === id)!
const recordsOf = (id: string) => db.records.filter((r) => r.vocabulary_id === id)

beforeEach(() => {
  db.vocab = [vocab('va', 'apple'), vocab('vb', 'banana')]
  db.records = []
  db.failUpdateIds = new Set()
  db.failInsertVocabIds = new Set()
  db.updates = []
  db.failRecordSelect = false
  db.hideRecordsFromSelect = false
  db.uniqueIndex = false
})

describe('쓰기 중간 실패 뒤 재전송은 같은 평가를 카드에 두 번 적용하지 않는다', () => {
  it('정상 경로: 카드 2장 각 1회 적용 · 기록 2건 · persisted 2 · 두 키 ACK', async () => {
    const res = await flushPendingSrsResults(items())
    expect(res).toMatchObject({ ok: true, persisted: 2, duplicated: 0 })
    expect(card('va').review_count).toBe(1)
    expect(card('vb').review_count).toBe(1)
    expect(recordsOf('va')).toHaveLength(1)
    expect(recordsOf('vb')).toHaveLength(1)
    expect(res.ok && res.acked).toEqual([`apple@${T1}@flashcard`, `banana@${T2}@flashcard`])
  })

  it('두 번째 카드 update 실패 → ok:false → 그대로 재전송: 첫 카드 D/S 는 한 번만 움직이고 기록도 한 건', async () => {
    db.failUpdateIds = new Set(['vb'])
    const first = await flushPendingSrsResults(items())
    expect(first.ok).toBe(false)
    const appleAfterFirst = { difficulty: card('va').difficulty, stability: card('va').stability }

    db.failUpdateIds = new Set()
    const second = await flushPendingSrsResults(items())
    expect(second.ok).toBe(true)

    expect(card('va').review_count).toBe(1)
    expect({ difficulty: card('va').difficulty, stability: card('va').stability }).toEqual(appleAfterFirst)
    expect(recordsOf('va')).toHaveLength(1)
    expect(card('vb').review_count).toBe(1)
    expect(recordsOf('vb')).toHaveLength(1)
    // 재전송 응답은 두 키를 모두 ACK 한다(첫 카드는 duplicated 로, 둘째는 persisted 로) — 큐가 비워질 수 있어야 한다
    expect(second.ok && second.acked).toEqual([`apple@${T1}@flashcard`, `banana@${T2}@flashcard`])
  })

  it('카드 update 는 됐는데 그 기록 insert 가 실패 → ok:false → 재전송 뒤에도 그 카드는 한 번만 적용', async () => {
    db.failInsertVocabIds = new Set(['va'])
    const first = await flushPendingSrsResults(items())
    expect(first.ok).toBe(false)

    db.failInsertVocabIds = new Set()
    const second = await flushPendingSrsResults(items())
    expect(second.ok).toBe(true)

    expect(card('va').review_count).toBe(1)
    expect(recordsOf('va')).toHaveLength(1)
    expect(card('vb').review_count).toBe(1)
    expect(recordsOf('vb')).toHaveLength(1)
  })

  it('실패한 요청에서는 어느 항목도 ACK 하지 않는다(큐가 남아야 재전송된다)', async () => {
    db.failUpdateIds = new Set(['vb'])
    const res = await flushPendingSrsResults(items())
    expect(res.ok).toBe(false)
    expect('acked' in res).toBe(false)
  })

  it('멱등 가드 조회가 실패하면 쓰지 않고 ok:false — 재전송 뒤에도 카드는 한 번만 적용', async () => {
    await flushPendingSrsResults(items())
    db.failRecordSelect = true
    const res = await flushPendingSrsResults(items())
    expect(res.ok).toBe(false)
    expect('acked' in res).toBe(false)
    expect(card('va').review_count).toBe(1)
    expect(recordsOf('va')).toHaveLength(1)
  })
})

describe('모르는 모듈 값은 module_history · learning_records 에 쓰지 않는다', () => {
  it('알 수 없는 module 항목은 건너뛰고 ACK, 같은 flush 의 정상 항목은 적용된다', async () => {
    const res = await flushPendingSrsResults([
      { word: 'apple', rating: 3, reviewedAt: T1, module: 'not-a-module', owner: USER },
      { word: 'banana', rating: 3, reviewedAt: T2, module: 'flashcard', owner: USER },
    ])
    expect(res).toMatchObject({ ok: true, persisted: 1, skipped: 1, duplicated: 0, unknownModule: 1 })
    expect(card('va').review_count).toBe(0)
    expect(card('va').module_history).toEqual([])
    expect(recordsOf('va')).toHaveLength(0)
    expect(db.records.every((r) => r.module === 'flashcard')).toBe(true)
    expect(card('vb').module_history).toEqual(['flashcard'])
    expect(res.ok && res.acked).toEqual([`apple@${T1}@not-a-module`, `banana@${T2}@flashcard`])
    expect(res.ok && res.skippedKeys).toEqual([`apple@${T1}@not-a-module`])
  })
})

describe('예전 module 별칭은 버리지 않고 정규화해 적용한다', () => {
  it('pirate_quest → pirate-quest 로 기록하고, 재전송은 같은 가드로 duplicated', async () => {
    const item = { word: 'apple', rating: 3, reviewedAt: T1, module: 'pirate_quest', owner: USER }
    const res = await flushPendingSrsResults([item])
    expect(res).toMatchObject({ ok: true, persisted: 1, skipped: 0, duplicated: 0, unknownModule: 0 })
    expect(recordsOf('va').map((r) => r.module)).toEqual(['pirate-quest'])
    expect(card('va').module_history).toEqual(['pirate-quest'])
    // ACK 키는 클라이언트 큐의 원래 키(word@reviewedAt@원래 module)여야 큐에서 지워진다
    expect(res.ok && res.acked).toEqual([`apple@${T1}@pirate_quest`])
    expect(res.ok && res.skippedKeys).toEqual([])
    const again = await flushPendingSrsResults([item])
    expect(again).toMatchObject({ ok: true, persisted: 0, duplicated: 1 })
    expect(card('va').review_count).toBe(1)
  })
})

describe('단어장에 없는 단어는 ACK 하되 skippedKeys 로 따로 알린다', () => {
  it('없는 단어는 skippedKeys · 중복 재전송은 skippedKeys 가 아니다(이미 저장됨)', async () => {
    const res = await flushPendingSrsResults([
      { word: 'nowhere', rating: 3, reviewedAt: T1, module: 'flashcard', owner: USER },
      { word: 'apple', rating: 3, reviewedAt: T2, module: 'flashcard', owner: USER },
    ])
    expect(res).toMatchObject({ ok: true, persisted: 1, skipped: 1 })
    expect(res.ok && res.skippedKeys).toEqual([`nowhere@${T1}@flashcard`])
    const again = await flushPendingSrsResults([{ word: 'apple', rating: 3, reviewedAt: T2, module: 'flashcard', owner: USER }])
    expect(again).toMatchObject({ ok: true, duplicated: 1 })
    expect(again.ok && again.skippedKeys).toEqual([])
  })
})

describe('동시 전송 경합 — UNIQUE(user_id, vocabulary_id, attempted_at) 위반은 중복으로 ACK 하고 되돌리지 않는다', () => {
  it('가드 조회가 먼저 적재된 기록을 못 본 경합: 23505 → ok · duplicated · 카드 되돌리기 없음 · 기록 1건', async () => {
    db.uniqueIndex = true
    await flushPendingSrsResults(items())
    db.hideRecordsFromSelect = true // 다른 요청이 읽은 직후 적재한 상황
    const res = await flushPendingSrsResults(items())
    expect(res).toMatchObject({ ok: true, persisted: 0, duplicated: 2 })
    expect(res.ok && res.acked).toEqual([`apple@${T1}@flashcard`, `banana@${T2}@flashcard`])
    expect(recordsOf('va')).toHaveLength(1)
    // 되돌리기 update 가 없다 — 첫 적재 1회 + 경합 요청의 같은 값 update 1회뿐(실제 경합은 두 요청이 같은 기준 카드를 읽어 같은 값을 쓴다)
    expect(db.updates.filter((u) => u.id === 'va')).toHaveLength(2)
  })
})

// apps/web/src/lib/game/__tests__/record-promote-failure.test.ts
//
// lazy 승격(세트 단어를 내 단어장에 담기)의 **조회 · 담기 실패**는 not-mine(세트에 없음 · 결합 실패 확정)이 아니다.
// 예전에는 shared_words 조회 오류 · insert 오류가 모두 null → not-mine 으로 접혀, 세트로 들어온 단어의 복습 등록이
// 조용히 빠지고 화면은 「아직 내 단어가 아니어서 반영되지 않아요」로 확정했다. 이제 ok:false(「저장 결과를 확인하지 못함」)로
// 돌려 다음 기록이 다시 담아 보게 한다. 세트에 정말 없을 때 · 뜻이 없을 때만 not-mine.
import { beforeEach, describe, expect, it, vi } from 'vitest'

type Res = { data: unknown; error: { code?: string; message: string } | null }
const ctl = vi.hoisted(() => ({
  sharedWords: { data: null, error: null } as Res,
  // vocabularies maybeSingle 응답 순서: ① 기존 내 행 조회 ② (경합 뒤) readOwnRow. 비면 null
  ownRows: [] as Res[],
  inserts: [] as Res[],
  updated: 0,
  insertCalls: 0,
}))

const row = {
  id: 'v1', user_id: 'u1', text_id: null, word: 'harvest', meaning: '수확', example_sentence: null, pronunciation: null,
  difficulty: 0, stability: 0, last_review_at: null, next_review_at: null, module_history: [], review_count: 0, created_at: '2026-01-01T00:00:00Z',
}
const src = { word: 'harvest', lemma: 'harvest', meaning_ko: '수확', example_en: null, source_sentence: null, pronunciation: null, part_of_speech: null, cefr_level: null }

function fakeClient() {
  return {
    auth: { getUser: async () => ({ data: { user: { id: 'u1' } } }) },
    from: (table: string) => {
      const q: Record<string, unknown> = {}
      for (const m of ['select', 'eq', 'ilike', 'limit', 'order']) q[m] = () => q
      q.maybeSingle = async () => (table === 'shared_words' ? ctl.sharedWords : (ctl.ownRows.shift() ?? { data: null, error: null }))
      q.insert = () => {
        ctl.insertCalls += 1
        const res = ctl.inserts.shift() ?? { data: null, error: { message: 'no insert response' } }
        const chain = { select: () => ({ single: async () => res }) }
        return chain
      }
      q.update = () => ({ eq: async () => { ctl.updated += 1; return { error: null } } })
      return q
    },
  }
}

vi.mock('@/lib/supabase/server', () => ({ createClient: async () => fakeClient() }))

import { recordGameResult } from '../record-result'

const input = { word: 'Harvest', isCorrect: true, module: 'wordblitz' as const, content: { type: 'set' as const, id: '00000000-0000-4000-8000-000000000001' } }

beforeEach(() => {
  ctl.sharedWords = { data: null, error: null }
  ctl.ownRows = []
  ctl.inserts = []
  ctl.updated = 0
  ctl.insertCalls = 0
})

describe('recordGameResult — 승격 실패 ≠ not-mine', () => {
  it('shared_words 조회 오류 → ok:false(결과 미확인) · not-mine 아님 · 카드 갱신 없음 · 원문 비노출', async () => {
    ctl.sharedWords = { data: null, error: { message: 'statement timeout' } }
    const r = await recordGameResult(input)
    expect(r.ok).toBe(false)
    if (r.ok) throw new Error('unreachable')
    expect(r.error).not.toContain('statement timeout')
    expect(ctl.insertCalls).toBe(0)
    expect(ctl.updated).toBe(0)
  })

  it('세트에 정말 없음(오류 없이 null) → not-mine(예전 그대로)', async () => {
    const r = await recordGameResult(input)
    expect(r).toEqual({ ok: true, updated: false, reason: 'not-mine' })
  })

  it('뜻이 비어 있음 → not-mine(담지 않는다)', async () => {
    ctl.sharedWords = { data: { ...src, meaning_ko: '  ' }, error: null }
    const r = await recordGameResult(input)
    expect(r).toEqual({ ok: true, updated: false, reason: 'not-mine' })
  })

  it('담기(insert) 실패 → ok:false · not-mine 아님', async () => {
    ctl.sharedWords = { data: src, error: null }
    ctl.inserts = [{ data: null, error: { code: '42501', message: 'permission denied' } }, { data: null, error: { code: '42501', message: 'permission denied' } }]
    const r = await recordGameResult(input)
    expect(r.ok).toBe(false)
    if (r.ok) throw new Error('unreachable')
    expect(r.error).not.toContain('permission denied')
    expect(ctl.updated).toBe(0)
  })

  it('담기 성공 → promoted · 카드 갱신', async () => {
    ctl.sharedWords = { data: src, error: null }
    ctl.inserts = [{ data: row, error: null }]
    const r = await recordGameResult(input)
    expect(r).toMatchObject({ ok: true, updated: true, promoted: true })
    expect(ctl.updated).toBe(1)
  })

  it('UNIQUE 경합(23505) → 이미 있는 내 행을 읽어 이어 간다(promoted 아님 · 카드 갱신)', async () => {
    ctl.sharedWords = { data: src, error: null }
    ctl.inserts = [{ data: null, error: { code: '23505', message: 'duplicate key' } }]
    ctl.ownRows = [{ data: null, error: null }, { data: row, error: null }]
    const r = await recordGameResult(input)
    expect(r).toMatchObject({ ok: true, updated: true, promoted: false })
    expect(ctl.updated).toBe(1)
  })

  it('UNIQUE 경합 뒤 내 행도 못 읽음 → ok:false(not-mine 아님)', async () => {
    ctl.sharedWords = { data: src, error: null }
    ctl.inserts = [{ data: null, error: { code: '23505', message: 'duplicate key' } }]
    ctl.ownRows = [{ data: null, error: null }, { data: null, error: { message: 'boom' } }]
    const r = await recordGameResult(input)
    expect(r.ok).toBe(false)
    expect(ctl.updated).toBe(0)
  })
})

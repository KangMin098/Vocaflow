// apps/web/src/app/api/admin/library/force-publish-book/translation-gate.test.ts
// 번역 권리 게이트 배선 — 미확인 번역본은 새 게시가 막히고, 이미 published 인 행은 그대로 둔다.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { translationHoldDecision } from '@/lib/library/translation-rights-gate'

const state: { row: Record<string, unknown> | null; updates: unknown[] } = { row: null, updates: [] }

vi.mock('@/lib/auth/require-admin-api', () => ({
  requireAdminApi: async () => ({ id: 'admin-1', role: 'admin' }),
}))

vi.mock('@supabase/supabase-js', () => ({
  createClient: () => ({
    from: () => ({
      select: () => ({
        eq: () => ({ maybeSingle: async () => ({ data: state.row, error: null }) }),
      }),
      update: (patch: unknown) => ({
        eq: async () => {
          state.updates.push(patch)
          return { error: null }
        },
      }),
    }),
  }),
}))

const { POST } = await import('./route')

function req(): Request {
  return new Request('http://localhost/api/admin/library/force-publish-book', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ book_id: 'b1' }),
  })
}

const base = { id: 'b1', copyright_safe_in_kr: true, language: 'en', curation_metadata: null, word_count: 3000, illustrations: null }

describe('force-publish-book 번역 권리 게이트', () => {
  beforeEach(() => {
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'http://example.test')
    vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', 'test-key')
    state.updates = []
  })
  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it('번역자 미상 Gutenberg 번역본(ready)은 400 TranslationRightsGate, UPDATE 없음', async () => {
    state.row = { ...base, status: 'ready', source: 'gutenberg', source_id: '1259', author: 'Dumas, Alexandre' }
    const res = await POST(req())
    expect(res.status).toBe(400)
    const j = (await res.json()) as { error: string; signals: string[] }
    expect(j.error).toBe('TranslationRightsGate')
    expect(j.signals).toContain('known_non_english_author')
    expect(state.updates).toEqual([])
  })

  it('SE 번역본 픽스처(Buddenbrooks · Lowe-Porter)는 400 TranslationRightsGate, UPDATE 없음', async () => {
    state.row = { ...base, status: 'ready', source: 'standard_ebooks', source_id: 'thomas-mann/buddenbrooks/h-t-lowe-porter', author: 'Thomas Mann' }
    const res = await POST(req())
    expect(res.status).toBe(400)
    expect(((await res.json()) as { error: string }).error).toBe('TranslationRightsGate')
    expect(state.updates).toEqual([])
  })

  it('SE 삽화가 조각만 있는 영어 원작(Through the Looking-Glass)은 게시된다', async () => {
    state.row = { ...base, status: 'ready', source: 'standard_ebooks', source_id: 'lewis-carroll/through-the-looking-glass/john-tenniel', author: 'Lewis Carroll' }
    const res = await POST(req())
    expect(res.status).toBe(200)
    expect(state.updates).toHaveLength(1)
  })

  it('사람 기록으로 확인된 번역본은 게시된다', async () => {
    state.row = {
      ...base,
      status: 'ready',
      source: 'standard_ebooks',
      source_id: 'leo-tolstoy/anna-karenina/constance-garnett',
      author: 'Leo Tolstoy',
      curation_metadata: { translation_rights: { status: 'verified' } },
    }
    const res = await POST(req())
    expect(res.status).toBe(200)
    expect(state.updates).toHaveLength(1)
  })

  it('영어 원작은 기존대로 게시된다', async () => {
    state.row = { ...base, status: 'ready', source: 'gutenberg', source_id: '1342', author: 'Austen, Jane' }
    const res = await POST(req())
    expect(res.status).toBe(200)
    expect(state.updates).toHaveLength(1)
  })

  it('짧은 삽화 텍스트는 도서로 발행하지 않는다', async () => {
    state.row = { ...base, status: 'ready', source: 'manual', word_count: 2999, illustrations: Array(4).fill({ url: '/scene.webp' }) }
    const res = await POST(req())
    expect(res.status).toBe(400)
    expect(await res.json()).toMatchObject({ error: 'BookLengthGate' })
    expect(state.updates).toEqual([])
  })

  it('본문과 원천 장면 그림을 갖춘 그림책은 짧아도 발행된다', async () => {
    state.row = { ...base, status: 'ready', source: 'book_dash', word_count: 78, illustrations: [{ url: '/scene.webp' }] }
    expect((await POST(req())).status).toBe(200)
    expect(state.updates).toHaveLength(1)
  })

  it('이미 published 인 미확인 번역본은 내리지 않고 already_published', async () => {
    state.row = { ...base, status: 'published', source: 'gutenberg', source_id: '1259', author: 'Dumas, Alexandre' }
    const res = await POST(req())
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ ok: true, already_published: true })
    expect(state.updates).toEqual([])
  })

  it('copyright_safe_in_kr=false 는 기존 CopyrightGate 가 먼저', async () => {
    state.row = { ...base, copyright_safe_in_kr: false, status: 'ready', source: 'gutenberg', source_id: '1342', author: 'Austen, Jane' }
    const res = await POST(req())
    expect(((await res.json()) as { error: string }).error).toBe('CopyrightGate')
  })
})

describe('translationHoldDecision (lcp/process 자동 게시 보류)', () => {
  it('미확인 번역본은 hold, 원작은 null', () => {
    expect(translationHoldDecision({ source: 'gutenberg', author: 'Dumas, Alexandre', raw_header: 'Translator: X' }, 2026)).toMatchObject({
      action: 'hold',
      reason: 'translation_rights_unverified',
    })
    expect(translationHoldDecision({ source: 'gutenberg', author: 'Austen, Jane', raw_header: 'Author: Jane Austen' }, 2026)).toBeNull()
  })
})

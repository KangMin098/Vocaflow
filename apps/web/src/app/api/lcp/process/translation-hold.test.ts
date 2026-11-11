// apps/web/src/app/api/lcp/process/translation-hold.test.ts
// 실제 POST 핸들러로 번역 권리 보류 경로를 확인한다 — 미확인 번역본은 auto_curate_book 을 부르지 않고
// status='ready' 로 둔다. supabase·ingest·analyze 는 모두 모의(실 DB·네트워크 없음).
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const state: {
  row: Record<string, unknown>
  rpcs: string[]
  updates: Record<string, unknown>[]
  raw: Record<string, unknown>
} = { row: {}, rpcs: [], updates: [], raw: {} }

vi.mock('@supabase/supabase-js', () => ({
  createClient: () => ({
    from: () => ({
      select: () => ({ eq: () => ({ single: async () => ({ data: state.row, error: null }) }) }),
      update: (patch: Record<string, unknown>) => ({
        eq: async () => {
          state.updates.push(patch)
          return { error: null }
        },
      }),
    }),
    rpc: async (fn: string) => {
      state.rpcs.push(fn)
      return { data: fn === 'auto_curate_book' ? { action: 'publish' } : null, error: null }
    },
  }),
}))

vi.mock('@vocaflow/library-pipeline', () => {
  const ingest = async () => state.raw
  return {
    ingestFromGutenberg: ingest,
    ingestFromStandardEbooks: ingest,
    ingestFromWikibooks: ingest,
    ingestFromWikisource: ingest,
    ingestFromLibriVox: ingest,
    ingestFromOpenStax: ingest,
    ingestFromSimpleWikipedia: ingest,
    ingestFromLit2Go: ingest,
    ingestFromStoryWeaver: ingest,
    normalizeBook: (r: unknown) => r,
    segmentBook: () => [{ index: 0, text: 'x' }],
    analyzeBook: async () => ({
      cefr_level: 'B1',
      cefr_confidence: 0.5,
      word_count: 1,
      chapter_count: 1,
      reading_minutes: 1,
      llm_cost_usd: 0,
      words: [],
    }),
  }
})

vi.mock('@/lib/library/cover-image', () => ({
  resolveCoverImageUrlWithSeed: async () => ({ url: null, via: 'seed' }),
}))

const { POST } = await import('./route')

function req(): Request {
  return new Request('http://localhost/api/lcp/process', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-LCP-Token': 'test-token' },
    body: JSON.stringify({ msg_id: 7, book_id: 'b1' }),
  })
}

function rawBook(over: Record<string, unknown>): Record<string, unknown> {
  return {
    title: 'T',
    author: null,
    language: 'en',
    license: 'public_domain',
    source_url: 'https://example.test',
    fetched_at: new Date(Date.UTC(2026, 10, 12)),
    raw_content: '',
    ...over,
  }
}

describe('POST /api/lcp/process — 번역 권리 보류 경로', () => {
  beforeEach(() => {
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'http://example.test')
    vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', 'test-key')
    vi.stubEnv('LCP_INTERNAL_TOKEN', 'test-token')
    state.rpcs = []
    state.updates = []
    vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    vi.spyOn(console, 'info').mockImplementation(() => undefined)
  })
  afterEach(() => {
    vi.unstubAllEnvs()
    vi.restoreAllMocks()
  })

  it('미확인 SE 번역본은 auto_curate_book 없이 ready + hold 결정', async () => {
    state.row = { source: 'standard_ebooks', source_id: 'thomas-mann/buddenbrooks/h-t-lowe-porter', curation_metadata: null }
    state.raw = rawBook({ author: 'Thomas Mann', translators: ['H. T. Lowe-Porter'] })
    const res = await POST(req())
    expect(res.status).toBe(200)
    const j = (await res.json()) as { decision: { action: string; reason: string } }
    expect(j.decision).toMatchObject({ action: 'hold', reason: 'translation_rights_unverified' })
    expect(state.rpcs).not.toContain('auto_curate_book')
    expect(state.rpcs).toContain('pgmq_archive')
    expect(state.updates.at(-1)).toEqual({ status: 'ready' })
  })

  it('Gutenberg 헤더에 Translator 가 있으면 보류', async () => {
    state.row = { source: 'gutenberg', source_id: '1259', curation_metadata: null }
    state.raw = rawBook({ author: 'Dumas, Alexandre', raw_content: 'Title: Twenty Years After\nTranslator: Unknown\n' })
    await POST(req())
    expect(state.rpcs).not.toContain('auto_curate_book')
  })

  it('영어 원작(삽화가 조각만 있는 Through the Looking-Glass)은 auto_curate_book 을 부른다', async () => {
    state.row = { source: 'standard_ebooks', source_id: 'lewis-carroll/through-the-looking-glass/john-tenniel', curation_metadata: null }
    state.raw = rawBook({ author: 'Lewis Carroll' })
    const res = await POST(req())
    const j = (await res.json()) as { decision: unknown }
    expect(state.rpcs).toContain('auto_curate_book')
    expect(j.decision).toEqual({ action: 'publish' })
  })

  it('사람 기록으로 확인된 번역본은 auto_curate_book 으로 진행', async () => {
    state.row = {
      source: 'standard_ebooks',
      source_id: 'thomas-mann/buddenbrooks/h-t-lowe-porter',
      curation_metadata: { translation_rights: { status: 'verified' } },
    }
    state.raw = rawBook({ author: 'Thomas Mann' })
    await POST(req())
    expect(state.rpcs).toContain('auto_curate_book')
  })
})

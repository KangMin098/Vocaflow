// apps/web/src/lib/play-factory/__tests__/dev-release-server-audit.test.ts
// 계약 판 16 — devGateFor 는 읽어 줄 책이면 읽어 줄 책 관문과 이끎 관문 모두 듣기 판정 기록(narrationAuditGate)을 통과해야 한다.
// 기록이 없으면 audit_missing 으로 열지 않는다. 그림 산책은 보지 않는다. 다른 관문 입력은 가짜로 통과시킨다.
import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))
vi.mock('@/lib/supabase/admin', () => ({ createAdminClient: () => { throw new Error('테스트는 가짜 client 를 넘긴다') } }))
const kind = { value: 'read_aloud' as 'read_aloud' | 'picture_walk' }
vi.mock('../open-book-eval', () => ({ evalOpenBook: () => ({ kind: kind.value, ok: true, reasons: [] }), usageMetaOf: () => null, clearClips: () => [] }))
vi.mock('../book-shelf-server', () => ({ checkBundleAgainstBook: async () => ({ passed: true }), loadStoryWords: async () => [] }))
vi.mock('../dev-release', () => ({ devReleaseGate: () => ({ ok: true, reasons: [], warnings: [] }) }))

import type { SupabaseClient } from '@supabase/supabase-js'
import { NARRATION_SCHEMA } from '@/lib/play-content/narration'
import { devGateFor } from '../dev-release-server'
import { clipsSha, NARRATION_AUDIT_SCHEMA, type NarrationAuditRecord } from '../narration-audit'

const client = (() => {
  const book = { source: 'storyweaver', license: 'CC BY 4.0', age_band: 'kids', illustrations: [], curation_metadata: null }
  const bookQ = { select: () => bookQ, eq: () => bookQ, single: async () => ({ data: book, error: null }) }
  const catQ = { select: () => catQ, eq: () => catQ, limit: async () => ({ data: [], error: null }) }
  return { from: (t: string) => (t === 'library_books' ? bookQ : catQ) } as unknown as SupabaseClient
})()

const SHA = 'e'.repeat(64)
const elements = {
  guide: { island: 1, voice: {} },
  narration_v2: { schema: NARRATION_SCHEMA, direction: {}, sentences: [{ id: 'p01s1', page: 1, text: 'He can sleep.', clear: { url: 'https://x/a.wav', sha256: 'a'.repeat(64), seconds: 1, model: 'gemini-3.8-flash-tts', voice: 'v', style: 's', made_at: 't' } }] },
}
const row = { book_id: 'b1', revision: 2, elements_sha256: SHA, elements } as never
const good: NarrationAuditRecord = {
  schema: NARRATION_AUDIT_SCHEMA, model: 'gemini-3.7-flash', served_models: ['gemini-3.7-flash'], runner_model: 'gemini-3.8-flash-tts',
  elements_sha256: SHA, clips_sha: clipsSha(elements), sets: ['clear'], clips: 1, heard: 1, meaning_changes: [], name_only: [], at: 't', tool: 'test',
}

describe('devGateFor — 듣기 판정 기록(판 16)', () => {
  beforeEach(() => { kind.value = 'read_aloud' })
  it('기록이 없으면 읽어 줄 책·이끎 모두 열지 않는다(audit_missing)', async () => {
    const g = await devGateFor(row, client)
    expect(g.ok).toBe(false)
    expect(g.reasons).toEqual(['narration.audit_missing'])
    expect(g.gates).toEqual([])
    expect(g.guide?.ok).toBe(false)
    expect(g.guide?.reasons).toContain('narration.audit_missing')
    expect(g.warnings).toContain('guide:narration.audit_missing')
  })
  it('통과 기록이면 read_aloud · guide 둘 다', async () => {
    const g = await devGateFor(row, client, { audit: good })
    expect(g).toMatchObject({ ok: true, reasons: [], gates: ['read_aloud', 'guide'] })
    expect(g.guide?.ok).toBe(true)
  })
  it('응답 모델이 러너 계열인 기록은 막는다(audit_same_model)', async () => {
    const g = await devGateFor(row, client, { audit: { ...good, served_models: ['gemini-3.8-flash'] } })
    expect(g.ok).toBe(false)
    expect(g.reasons).toEqual(['narration.audit_same_model'])
    expect(g.gates).toEqual([])
  })
  it('뜻 어긋남이 있는 기록은 막는다(audit_meaning)', async () => {
    const g = await devGateFor(row, client, { audit: { ...good, meaning_changes: [{ id: 'p01s1', set: 'clear', text: 'He can sleep.', heard: "He can't sleep.", kinds: ['negation'] }] } })
    expect(g.reasons).toEqual(['narration.audit_meaning'])
    expect(g.guide?.ok).toBe(false)
  })
  it('그림 산책은 듣기 판정을 보지 않는다', async () => {
    kind.value = 'picture_walk'
    const g = await devGateFor(row, client)
    expect(g).toMatchObject({ ok: true, reasons: [], gates: ['picture_walk'] })
  })
})

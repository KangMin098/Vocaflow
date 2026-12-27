// apps/web/src/lib/play-factory/__tests__/dev-release-action.test.ts
import { describe, expect, it } from 'vitest'
import { confirmRecords, devBoardRow, devReleaseClips, isSameSiteRequest, planDevRelease, type DevReleaseRow } from '../dev-release-action'
import type { PlayGuidePack } from '../guide-pack'

const SHA = 'a'.repeat(64)
const row = (extra: Partial<DevReleaseRow> = {}): DevReleaseRow => ({ status: 'draft', edition_id: null, elements: { level: 1, guide: {} }, elements_sha256: SHA, ...extra })
const pass = { ok: true, reasons: [] }

describe('planDevRelease', () => {
  it('release adds release:dev only when the gate passes, keeping other keys', () => {
    const p = planDevRelease(row(), SHA, 'release', pass)
    expect(p).toEqual({ ok: true, release: 'dev', elements: { level: 1, guide: {}, release: 'dev' } })
  })
  it('계약 판 11 — 통과한 관문을 dev_gates 로 남기고 해제 때 함께 뺀다', () => {
    const p = planDevRelease(row(), SHA, 'release', { ...pass, gates: ['read_aloud'] })
    expect(p).toEqual({ ok: true, release: 'dev', elements: { level: 1, guide: {}, release: 'dev', dev_gates: ['read_aloud'] } })
    expect(planDevRelease(row({ elements: { level: 1, release: 'dev', dev_gates: ['read_aloud'] } }), SHA, 'unrelease', null)).toEqual({ ok: true, release: 'prod', elements: { level: 1 } })
  })
  it('blocks release when the gate fails or is missing', () => {
    expect(planDevRelease(row(), SHA, 'release', { ok: false, reasons: ['dev.audio.x'] })).toMatchObject({ ok: false, code: 'gate' })
    expect(planDevRelease(row(), SHA, 'release', null)).toMatchObject({ ok: false, code: 'gate' })
  })
  it('rejects a stale sha (conditional update)', () => {
    expect(planDevRelease(row(), 'b'.repeat(64), 'release', pass)).toMatchObject({ ok: false, code: 'conflict' })
  })
  it('never touches approved (production) or edition bundles', () => {
    expect(planDevRelease(row({ status: 'approved' }), SHA, 'release', pass)).toMatchObject({ ok: false, code: 'status' })
    expect(planDevRelease(row({ status: 'approved', elements: { release: 'dev' } }), SHA, 'unrelease', null)).toMatchObject({ ok: false, code: 'status' })
    expect(planDevRelease(row({ edition_id: 'e' }), SHA, 'release', pass)).toMatchObject({ ok: false, code: 'edition' })
  })
  it('unrelease removes the key without a gate; noop when not dev', () => {
    expect(planDevRelease(row({ elements: { level: 1, release: 'dev' } }), SHA, 'unrelease', null)).toEqual({ ok: true, release: 'prod', elements: { level: 1 } })
    expect(planDevRelease(row(), SHA, 'unrelease', null)).toMatchObject({ ok: false, code: 'noop' })
    expect(planDevRelease(row({ elements: { release: 'dev' } }), SHA, 'release', pass)).toMatchObject({ ok: false, code: 'noop' })
  })
})

describe('isSameSiteRequest', () => {
  const url = 'http://localhost:3000/api/admin/play/dev-release'
  it('accepts same origin', () => {
    expect(isSameSiteRequest('http://localhost:3000', 'same-origin', url)).toBe(true)
    expect(isSameSiteRequest('http://localhost:3000', null, url)).toBe(true)
  })
  it('rejects cross-site, missing or null origin', () => {
    expect(isSameSiteRequest('http://evil.test', null, url)).toBe(false)
    expect(isSameSiteRequest('http://localhost:3000', 'cross-site', url)).toBe(false)
    expect(isSameSiteRequest(null, 'same-origin', url)).toBe(false)
    expect(isSameSiteRequest('null', null, url)).toBe(false)
    expect(isSameSiteRequest('not a url', null, url)).toBe(false)
  })
})

const guide = {
  voice: { open: 'guide/b-open', point: 'guide/b-point', link: 'guide/b-link' },
  page_notes: {
    page: 2, items: [], confirmed_by: 'ai:claude-subagent:notes', confirmed_at: '2026-12-16T01:00:00Z', confirmed_kind: 'ai_review',
    confirmations: [
      { actor: 'ai:codex:notes', kind: 'ai_review', ai_model: 'gpt-6-luna', at: '2026-12-16T02:00:00Z', verdict: 'confirmed' },
      { actor: 'u-human', kind: 'human', at: '2026-12-16T03:00:00Z', verdict: 'rejected', note: 'dot off' },
    ],
  },
  reviews: [{ role: 'english', actor: 'ai:codex', at: '2026-12-16T04:00:00Z', decision: 'approved', revision: 2, reviewer_kind: 'ai_review', ai_model: 'gpt-6-luna' }, { role: 'fact', actor: 'u2', at: '2026-12-16T05:00:00Z', decision: 'approved', revision: 2 }],
} as unknown as PlayGuidePack

describe('devReleaseClips', () => {
  it('counts English clips present in the voice index; Korean pip only as missing count', () => {
    expect(devReleaseClips(guide, { 'guide/b-open': '/a.wav', 'guide/b-link': '/c.wav' })).toEqual({ required: ['guide/b-open', 'guide/b-point', 'guide/b-link'], available: ['guide/b-open', 'guide/b-link'], koreanMissing: 3 })
    expect(devReleaseClips(undefined)).toEqual({ required: [], available: [], koreanMissing: 3 })
  })
})

describe('confirmRecords', () => {
  it('labels AI vs human as recorded and includes bundle_core.reviews', () => {
    const recs = confirmRecords(guide, { bundle_core: { reviews: [{ role: 'tone_safety', actor: 'ai:claude:tone', reviewer_kind: 'ai_review', ai_model: 'claude-sonnet', decision: 'approved', at: '2026-12-16T06:00:00Z' }, null, { actor: 'u3', decision: 'approved' }] } })
    expect(recs.map((r) => [r.source, r.kind, r.verdict])).toEqual([
      ['page_notes', 'ai_review', 'confirmed'],
      ['page_notes_confirmation', 'ai_review', 'confirmed'],
      ['page_notes_confirmation', 'human', 'rejected'],
      ['guide_review', 'ai_review', 'approved'],
      ['guide_review', 'human', 'approved'],
      ['bundle_core_review', 'ai_review', 'approved'],
      ['bundle_core_review', 'human', 'approved'],
    ])
    expect(recs[1].ai_model).toBe('gpt-6-luna')
  })
  it('handles missing guide/elements', () => {
    expect(confirmRecords(undefined, null)).toEqual([])
  })
})

describe('devBoardRow', () => {
  it('summarizes release, gate, clips and confirmations', () => {
    const r = devBoardRow({ id: 'i', book_id: 'b', title: 'T', revision: 3, status: 'draft', elements: { release: 'dev', guide } }, { ok: false, reasons: ['dev.audio.guide/b-point'], warnings: ['ready.variant.pip'] }, { 'guide/b-open': '/a.wav', 'guide/b-link': '/c.wav' })
    expect(r).toMatchObject({ release: 'dev', gateOk: false, reasons: ['dev.audio.guide/b-point'], warnings: ['ready.variant.pip'], englishClips: { have: 2, need: 3 }, koreanVoiceMissing: 3, confirmations: { ai: 1, human: 0, rejected: 1 } })
  })
})

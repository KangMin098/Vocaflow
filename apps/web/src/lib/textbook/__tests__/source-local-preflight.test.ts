// apps/web/src/lib/textbook/__tests__/source-local-preflight.test.ts
import { describe, expect, it } from 'vitest'

import { inspectLocalSource, searchLocalSources, replaySourceCandidate, searchScreenedSources } from '../source-local-preflight'
import { row, CONTENT } from '@/lib/csat/map/v62/factory-bridge/__tests__/dcp-fixture'

describe('local source preflight', () => {
  it('connects source policy and lossless coordinates to search without promoting HOLD or unjudged bodies', () => {
    const good = row()
    const replay = replaySourceCandidate(good, CONTENT)
    expect(replay.candidate).toBe(true)
    expect(replay.coordinate_errors).toBe(0)
    expect(replay.lost_units).toBe(0)
    expect(replaySourceCandidate(row({ gate: null }), CONTENT).candidate).toBe(false)
    expect(replaySourceCandidate(row({ copyright_safe_in_kr: false }), CONTENT).candidate).toBe(false)
    expect(replaySourceCandidate(good, `${CONTENT}\n\n${CONTENT}`).candidate).toBe(false)
    expect(replaySourceCandidate(good, 'Let be a graph with n vertices.').quality_holds).toContain('dropped-math')
    const candidate = { content: CONTENT, revision: 'r1', allowed: true, rights_expires_at: null }
    expect(searchScreenedSources([{ ...candidate, metadata: good }, { ...candidate, metadata: row({ id: 'unjudged', gate: null }) }], 'title', '2026-12-17T00:00:00Z').map((r) => r.id)).toEqual([good.id])
  })
  it('round trips Korean, emoji, CRLF, decomposed Unicode and math without deleting text', () => {
    const raw = '한글 😀 e\u0301\r\nA = B + C.\r\n\r\nNext paragraph.'
    const p = inspectLocalSource(raw)
    expect(p.text).toBe(raw.replace(/\r\n/g, '\n'))
    expect(p.unicode_normalization_pending).toBe(true)
    for (const para of p.paragraphs) expect(raw.slice(para.raw_start, para.raw_end).replace(/\r\n/g, '\n')).toBe(para.text)
    expect(p.text).toContain('A = B + C.')
    expect(p.raw_sha256).not.toBe(p.normalized_sha256)
  })
  it('reports repeated paragraphs, preserves possible refrains and is replay safe', () => {
    const raw = 'A repeated paragraph has enough text to demonstrate a duplicate without deleting a possible deliberate refrain.'
    const p = inspectLocalSource(`${raw}\n\n${raw}`)
    expect(p.duplicate_groups).toEqual([[0, 1]])
    expect(p.paragraphs).toHaveLength(2)
    expect(p.defects.some((d) => d.id === 'dup-paragraph')).toBe(true)
    expect(inspectLocalSource(p.text)).toEqual(p)
  })
  it('never ranks restricted, expired or invalid-expiry text and keeps stable IDs', () => {
    const row = { revision: 'r1', content: 'garden rain', allowed: true, rights_expires_at: null }
    const rows = [{ ...row, id: 'z' }, { ...row, id: 'a' }, { ...row, id: 'hold', allowed: false }, { ...row, id: 'expired', rights_expires_at: '2025-01-01' }, { ...row, id: 'invalid', rights_expires_at: 'bad' }]
    expect(searchLocalSources(rows, 'rain', '2026-12-17T00:00:00Z').map((r) => r.id)).toEqual(['a', 'z'])
    expect(() => searchLocalSources(rows, '', 'bad')).toThrow('invalid_search_time')
  })
})

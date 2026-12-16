// apps/web/src/lib/textbook/__tests__/source-local-preflight.test.ts
import { describe, expect, it } from 'vitest'

import { inspectLocalSource, searchLocalSources } from '../source-local-preflight'

describe('local source preflight', () => {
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

// apps/web/src/lib/textbook/source-local-preflight.ts
// Local, reversible inspection only. Never deletes paragraphs or grants source eligibility.
import { createHash } from 'node:crypto'

import { DEFECT_RULES } from '@vocaflow/library-pipeline'

const hash = (s: string) => createHash('sha256').update(s).digest('hex')
export const LOCAL_PREFLIGHT_VERSION = 'local-source-preflight/1'

/** Coordinates are UTF-16 code units, matching JS/DB excerpt consumers. End is exclusive. */
export function inspectLocalSource(raw: string) {
  let text = ''
  const offsets: number[] = []
  for (let i = 0; i < raw.length; i++) {
    if (raw[i] === '\r') {
      offsets.push(i)
      text += '\n'
      if (raw[i + 1] === '\n') i++
    } else {
      offsets.push(i)
      text += raw[i]
    }
  }
  offsets.push(raw.length)
  const paragraphs = [...text.matchAll(/[^\n]+(?:\n(?!\n)[^\n]+)*/g)].map((m) => {
    const start = m.index!
    const end = start + m[0].length
    return { text: m[0], start, end, raw_start: offsets[start]!, raw_end: offsets[end]!, sha256: hash(m[0]) }
  })
  const groups = new Map<string, number[]>()
  paragraphs.forEach((p, i) => {
    const key = p.text.normalize('NFC').replace(/\s+/g, ' ').trim()
    groups.set(key, [...(groups.get(key) ?? []), i])
  })
  return {
    version: LOCAL_PREFLIGHT_VERSION,
    coordinate_unit: 'utf16_code_units' as const,
    raw_sha256: hash(raw), normalized_sha256: hash(text), text, offsets, paragraphs,
    duplicate_groups: [...groups.values()].filter((g) => g.length > 1),
    defects: DEFECT_RULES.flatMap((rule) => { const evidence = rule.test(text); return evidence ? [{ id: rule.id, evidence }] : [] }),
    unicode_normalization_pending: text !== text.normalize('NFC'),
    eligibility: 'not_evaluated' as const,
    mutation: 'line_endings_only_no_deletion' as const,
  }
}

/** Stable local candidates. Declared permissions are filtered before ranking; their authenticity is not verified. */
export function searchLocalSources(rows: { id: string; revision: string; content: string; allowed: boolean; rights_expires_at: string | null }[], query: string, now: string) {
  const at = Date.parse(now)
  if (!Number.isFinite(at)) throw new Error('invalid_search_time')
  const terms = query.toLowerCase().split(/\s+/).filter(Boolean)
  return rows.filter((r) => r.allowed && (r.rights_expires_at === null || Date.parse(r.rights_expires_at) > at))
    .map((r) => ({ id: r.id, revision: r.revision, sha256: hash(r.content), eligibility: 'not_evaluated' as const, score: terms.filter((t) => r.content.toLowerCase().includes(t)).length }))
    .filter((r) => terms.length === 0 || r.score > 0)
    .sort((a, b) => b.score - a.score || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
}

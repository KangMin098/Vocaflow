// apps/web/src/lib/textbook/source-local-preflight.ts
// Local, reversible inspection only. Never deletes paragraphs or grants source eligibility.
import { createHash } from 'node:crypto'

import { DEFECT_RULES, evaluateSource, sourceEligibilityInput } from '@vocaflow/library-pipeline'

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

/** Read-only candidate screening, never a rights grant, content judgment or publication decision. */
export function replaySourceCandidate(row: Record<string, unknown>, content: string) {
  const before = evaluateSource(sourceEligibilityInput(row, row.has_items === true))
  const inspected = inspectLocalSource(content)
  const coordinate_errors = inspected.paragraphs.filter((p) => p.raw_start < 0 || p.raw_end > content.length || p.raw_start > p.raw_end ||
    content.slice(p.raw_start, p.raw_end).replace(/\r\n?/g, '\n') !== p.text).length
  // Reconstruct from *all* mapped UTF-16 units, including whitespace. Count lost/replaced units, not just length.
  let lost_units = 0
  for (let i = 0; i < inspected.text.length; i++) {
    const original = content.slice(inspected.offsets[i], inspected.offsets[i + 1]).replace(/\r\n?/g, '\n')
    if (original !== inspected.text[i]) lost_units++
  }
  const quality_holds: string[] = inspected.defects.map((d) => d.id)
  if (inspected.duplicate_groups.length) quality_holds.push('duplicate_paragraphs')
  if (coordinate_errors || lost_units) quality_holds.push('coordinate_or_text_loss')
  return { before, inspected, coordinate_errors, lost_units, quality_holds,
    candidate: before.status === 'eligible' && quality_holds.length === 0,
    assessment: 'rule_screening_only_not_content_or_rights_approval' as const }
}

export function searchScreenedSources(rows: { metadata: Record<string, unknown>; content: string; revision: string; allowed: boolean; rights_expires_at: string | null }[], query: string, now: string) {
  const screened = rows.map((r) => ({ ...r, report: replaySourceCandidate(r.metadata, r.content) }))
  return searchLocalSources(screened.filter((r) => r.report.candidate).map((r) => ({ id: String(r.metadata.id), revision: r.revision, content: r.report.inspected.text, allowed: r.allowed, rights_expires_at: r.rights_expires_at })), query, now)
    .map((r) => ({ ...r, eligibility: 'screened_candidate_not_admitted' as const }))
}

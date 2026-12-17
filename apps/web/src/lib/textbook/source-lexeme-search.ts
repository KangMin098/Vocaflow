import { createHash } from 'node:crypto'

import { replaySourceCandidate, type searchScreenedSources } from './source-local-preflight'

type Input = Parameters<typeof searchScreenedSources>[0]
const forms: Record<string, string[]> = {
  borrow: ['borrows','borrowed','borrowing'], lend: ['lends','lent','lending'],
  return: ['returns','returned','returning'], repair: ['repairs','repaired','repairing'],
  choose: ['chooses','chose','chosen','choosing'], decide: ['decides','decided','deciding'],
  prepare: ['prepares','prepared','preparing'], share: ['shares','shared','sharing'],
  save: ['saves','saved','saving'], spend: ['spends','spent','spending'],
  arrive: ['arrives','arrived','arriving'], leave: ['leaves','left','leaving'],
  follow: ['follows','followed','following'], notice: ['notices','noticed','noticing'],
  compare: ['compares','compared','comparing'], explain: ['explains','explained','explaining'],
  invite: ['invites','invited','inviting'], accept: ['accepts','accepted','accepting'],
  refuse: ['refuses','refused','refusing'], improve: ['improves','improved','improving'],
}
const judgementOnly = new Set(['content_unjudged', 'base_judgement', 'publication_gate_missing'])

/**
 * Shortlist for vocabulary editors, not automatic selection. E.g. "left" might
 * be directional. Always check sense, current access, revision and quotation
 * before use. No body, snippet, verdict or upgraded permissions in this output.
 */
export function findLexemeSources(rows: Input, targets: string[], now: string) {
  const at = Date.parse(now)
  if (!Number.isFinite(at)) throw new Error('invalid_search_time')
  const lookup = new Map<string, string>()
  for (const target of targets) {
    if (!/^[a-z]+$/.test(target)) throw new Error('invalid_lexeme')
    for (const form of [target, ...(Object.hasOwn(forms, target) ? forms[target]! : [])]) {
      if (lookup.has(form) && lookup.get(form) !== target) throw new Error('ambiguous_lexeme')
      lookup.set(form, target)
    }
  }
  // Revisions are opaque. A second instance could supersede or revoke the
  // first, even when one is disallowed. Fail closed before filtering access.
  const ids = new Set<string>()
  const ambiguous = new Set<string>()
  for (const row of rows) {
    const id = row?.metadata?.id
    if (typeof id !== 'string' || !id.trim()) continue
    if (ids.has(id)) ambiguous.add(id)
    ids.add(id)
  }
  const ranked = rows.flatMap(r => {
    const m = r?.metadata
    if (!m || typeof m.id !== 'string' || !m.id.trim() || ambiguous.has(m.id) ||
        typeof r.content !== 'string' || !r.content.trim()) return []
    if (r.allowed !== true || typeof r.revision !== 'string' || !r.revision.trim() ||
        m.license_class !== 'cc0' || m.copyright_safe_in_kr !== true ||
        !(r.rights_expires_at === null || Date.parse(r.rights_expires_at) > at)) return []
    const x = replaySourceCandidate(m, r.content)
    if (x.quality_holds.length) return []
    const pending = x.before.contentStatus === 'unjudged' &&
      x.before.blockers.includes('content_unjudged') && x.before.blockers.every(b => judgementOnly.has(b))
    if (!x.candidate && !pending) return []
    const hits = new Map<string, {target: string; inflected: boolean; start: number; end: number}>()
    for (const match of r.content.matchAll(/[\p{L}\p{N}_]+/gu)) {
      const form = match[0].toLowerCase()
      const target = lookup.get(form)
      if (!target || (hits.has(target) && (form !== target || !hits.get(target)?.inflected))) continue
      hits.set(target, {target, inflected: form !== target, start: match.index!, end: match.index! + match[0].length})
    }
    if (!hits.size) return []
    const cluster = createHash('sha256').update(r.content.normalize('NFC').replace(/\s+/g, ' ').trim()).digest('hex')
    return [{ id: m.id, revision: r.revision, sha256: x.inspected.raw_sha256, cluster,
      reviewOnly: !x.candidate, hits: [...hits.values()] }]
  }).sort((a,b) => Number(a.reviewOnly) - Number(b.reviewOnly) ||
    b.hits.length - a.hits.length || a.id.localeCompare(b.id))
  const seen = new Set<string>()
  const distinct = ranked.filter(r => {
    if (seen.has(r.cluster)) return false
    seen.add(r.cluster)
    return true
  })
  const candidates = distinct.filter(r => !r.reviewOnly)
  const pending = distinct.filter(r => r.reviewOnly)
  const measure = (list: typeof candidates, exact: boolean) => {
    const matches = list.map(r => r.hits.filter(h => !exact || !h.inflected))
    return { sources: matches.filter(h => h.length).length, pairs: matches.flat().length,
      targets: new Set(matches.flat().map(h => h.target)).size }
  }
  const stock = new Map<string, number>()
  for (const r of candidates) for (const h of r.hits) stock.set(h.target, (stock.get(h.target) ?? 0) + 1)
  const priority = (r: typeof pending[number]) => r.hits.reduce((sum,h) => sum + 1 / (1 + (stock.get(h.target) ?? 0)), 0)
  pending.sort((a,b) => priority(b) - priority(a) || a.id.localeCompare(b.id))
  return { scope: 'Both base and inflected matches can be homographs. No sense validation, content approval, admission or publication.',
    ambiguous_source_ids_excluded: ambiguous.size,
    base_only_targets: [...new Set(targets)].filter(t => !Object.hasOwn(forms, t)),
    offsets: 'raw UTF16 [start,end)', target_count: new Set(targets).size,
    exact_whole_token: measure(candidates,true), with_inflections: measure(candidates,false),
    deduplicated: ranked.length - distinct.length, candidates, unjudged_review_only: pending }
}

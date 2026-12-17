// scripts/textbook/everyen-source-replay.mts
// Bounded live SELECT only. Source text stays in memory; output contains hashes/counts, never raw bodies.
import { createRequire } from 'node:module'
import { readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { createHash } from 'node:crypto'

import { SOURCE_POLICY_SELECT, evaluateSource, sourceEligibilityInput } from '@vocaflow/library-pipeline'
import { findLexemeSources } from '../../apps/web/src/lib/textbook/source-lexeme-search'
import { replaySourceCandidate, searchScreenedSources } from '../../apps/web/src/lib/textbook/source-local-preflight'

const requireWeb = createRequire(resolve('apps/web/package.json'))
const { parse } = requireWeb('dotenv')
const { createClient } = requireWeb('@supabase/supabase-js')
const env = { ...parse(readFileSync(resolve('apps/web/.env.local'))), ...process.env }
const limit = Number(process.argv[2])
const out = process.argv[3]
if (![100, 1000].includes(limit) || !out) throw new Error('usage: everyen-source-replay.mts 100|1000 <new-report.json> [candidate-query]')
const candidateQuery = process.argv[4] ?? ''
const now = new Date().toISOString()
const client = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false, autoRefreshToken: false } })
const strata = [
  { label: 'original-accepted', source: 'original', verdict: 'use' },
  { label: 'original-unjudged', source: 'original', verdict: null },
  { label: 'nasa-accepted', source: 'nasa', verdict: 'use' },
  { label: 'usgs-accepted', source: 'usgs', verdict: 'use' },
]
const rows = new Map<string, Record<string, unknown>>()
const sampled: unknown[] = []
for (const s of strata) {
  // Declared CC0 and KR-safe only. No access/rights HOLD bodies are fetched or exported.
  const result = await client.from('library_articles').select(`${SOURCE_POLICY_SELECT},source,license,updated_at`).eq('source', s.source).in('status', ['ready', 'published']).order('id').limit(limit * 3)
  if (result.error) { sampled.push({ stratum: s.label, status: 'query_failed', code: result.error.code }); continue }
  if (!Array.isArray(result.data)) throw new Error('readonly_sample_missing')
  const accepted = result.data.filter((r: Record<string, unknown>) => r.license_class === 'cc0' && r.copyright_safe_in_kr === true &&
    !evaluateSource(sourceEligibilityInput(r, false)).blockers.includes('base_legal') &&
    (s.verdict === null ? !(r.gate as { verdict?: string } | null)?.verdict : (r.gate as { verdict?: string } | null)?.verdict === s.verdict)).slice(0, limit / strata.length)
  sampled.push({ stratum: s.label, status: 'read', metadata_scanned: result.data.length, eligible_for_local_read: accepted.length,
    outside_local_read_allowlist_metadata: result.data.filter((r: Record<string, unknown>) => r.license_class !== 'cc0' || r.copyright_safe_in_kr !== true).length,
    canonical_legal_hold_metadata: result.data.filter((r: Record<string, unknown>) => evaluateSource(sourceEligibilityInput(r, false)).blockers.includes('base_legal')).length })
  if (!accepted.length) continue
  const bodies = await client.from('library_articles').select('id,content,updated_at').eq('license_class','cc0').eq('copyright_safe_in_kr',true).in('status',['ready','published']).in('id', accepted.map((r: Record<string, unknown>) => r.id))
  if (bodies.error) { sampled.push({ stratum: s.label, status: 'body_query_failed', code: bodies.error.code }); continue }
  for (const row of accepted) {
    const body = bodies.data.find((r: Record<string, unknown>) => r.id === row.id)
    if (!body || !row.updated_at || row.updated_at !== body.updated_at) throw new Error('source_revision_changed_or_missing')
    rows.set(row.id, { ...row, content: body?.content })
  }
}
const counts: Record<string, number> = { sampled: rows.size, body_evaluable: 0, before_eligible: 0, after_candidate: 0, coordinates_failed: 0, loss_units: 0, duplicates: 0, formula_suspects: 0, unjudged: 0 }
const observations: unknown[] = []
const candidates: Parameters<typeof searchScreenedSources>[0] = []
for (const row of rows.values()) {
  if (typeof row.content !== 'string' || !row.content.trim()) continue
  counts.body_evaluable++
  const result = replaySourceCandidate(row, row.content)
  counts.before_eligible += Number(result.before.status === 'eligible')
  counts.after_candidate += Number(result.candidate)
  counts.coordinates_failed += result.coordinate_errors
  counts.loss_units += result.lost_units
  counts.duplicates += Number(result.inspected.duplicate_groups.length > 0)
  counts.formula_suspects += Number(result.inspected.defects.some((d) => /math|formula|equation/.test(d.id)))
  counts.unjudged += Number(result.before.contentStatus === 'unjudged')
  observations.push({ id: row.id, source: row.source, revision: row.updated_at ?? null, raw_sha256: result.inspected.raw_sha256, normalized_sha256: result.inspected.normalized_sha256,
    before: result.before.status, before_blockers: result.before.blockers, after_candidate: result.candidate, quality_holds: result.quality_holds, paragraphs: result.inspected.paragraphs.length,
    duplicate_groups: result.inspected.duplicate_groups.length, coordinate_errors: result.coordinate_errors, retained_code_units: result.inspected.text.length, loss_units: result.lost_units })
  candidates.push({ metadata: row, content: row.content, revision: String(row.updated_at ?? result.inspected.raw_sha256), allowed: true, rights_expires_at: null })
}
// Test legal/content HOLD using metadata-only copies, never granting access to restricted source bodies.
const first = candidates[0]
const hold_checks = first ? [false, null].map((safe) => ({ copyright_safe_in_kr: safe, candidate: replaySourceCandidate({ ...first.metadata, copyright_safe_in_kr: safe, license_class: 'restricted' }, first.content).candidate })) : []
if (hold_checks.some((r) => r.candidate)) throw new Error('rights_hold_screening_failed')
const ids = searchScreenedSources(candidates, candidateQuery, now).map((r) => r.id)
const targets = JSON.parse(readFileSync(resolve('scripts/textbook/everyen-pilot-lexemes.json'), 'utf8')).map((x: { word: string }) => x.word)
const vocabulary = findLexemeSources(candidates, targets, now)
const report = { vocabulary, schema: 'vf.everyen-source-replay/1', at: now, requested_max: limit, sampling: 'stable-ID purposive source/verdict strata, CC0+KR-safe declared metadata; not random or corpus-representative', strata: sampled, counts,
  before_eligibility_yield: counts.body_evaluable ? counts.before_eligible / counts.body_evaluable : null, after_screened_candidate_yield: counts.body_evaluable ? counts.after_candidate / counts.body_evaluable : null,
  normal_text_loss: { lost_utf16_units: counts.loss_units, method: 'every normalized unit mapped back to original slice; line endings only', semantic_sentence_loss: 'no content deletion; no editorial/semantic repair performed' },
  formula_repair_yield: 'unmeasured_without_original_files; suspects quarantined, never reconstructed', content_rejudgment: 'not_performed; unjudged retained', rights_hold_checks: hold_checks,
  candidate_search_query: candidateQuery, candidate_search_ids: ids, observations, database_writes: 0, external_model_body_transfers: 0, limitations: ['Metadata license declaration is not a new rights approval', 'No full original file/parser comparison', 'Unfilled strata not silently replaced', 'has_items not queried; false is only passed to non-admission eligibility observations', 'No learner supply or source content saved'] }
writeFileSync(resolve(out), JSON.stringify(report, null, 2) + '\n', { flag: 'wx' })
console.log(JSON.stringify({ output: resolve(out), counts, report_sha256: createHash('sha256').update(JSON.stringify(report)).digest('hex') }))

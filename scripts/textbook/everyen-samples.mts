// scripts/textbook/everyen-samples.mts
// Reproducible private A-D prototypes; no network, credentials, shared DB, publication or model API.
// tsx --tsconfig apps/web/tsconfig.json scripts/textbook/everyen-samples.mts --out <new-directory>
import { buildQuality } from '../../apps/web/src/lib/textbook/quality-package'
import { mkdirSync, readFileSync } from 'node:fs'
import { resolve, dirname, join } from 'node:path'
import { randomUUID } from 'node:crypto'

import { BRAND_CATALOG } from '@vocaflow/library-pipeline/textbook-brand-catalog'
import { SERIES_CATALOG } from '@vocaflow/library-pipeline/textbook-series-catalog'

import { prepared } from '../../apps/web/src/lib/csat/map/v62/factory-bridge/__tests__/dcp-fixture'
import { prepareFactoryOrderDraft } from '../../apps/web/src/lib/admin/factory-order-draft'
import { canonicalBody, draftInput, fixtureState, LINE, NOW, sha, stubReader } from '../../apps/web/src/lib/admin/__tests__/factory-order-draft.fixture'
import { buildPacket, buildManifestRecord, buildMaterials, canonicalDigest, itemDigest, renderSheet, sha256Hex, validateOutput, type ProductionOutput } from '../../apps/web/src/lib/csat/map/v62/factory-bridge/local-production'
import { evaluateFast, FAST_BUNDLE_SCHEMA, renderTeacher, reviewRequest } from '../../apps/web/src/lib/csat/map/v62/factory-bridge/fast-worksheet'
import { buildLocalRetry, mergeLocalRetry } from '../../apps/web/src/lib/csat/map/v62/factory-bridge/local-retry'
import { resolveStock, type StockCandidate } from '../../apps/web/src/lib/csat/map/v62/factory-bridge/stock-resolver'
import { inspectLocalSource, searchLocalSources } from '../../apps/web/src/lib/textbook/source-local-preflight'
import { renderLocalSample, samplePassage, validateLocalSample, SAMPLE_TYPE_SUPPORT, type LocalSampleVolume } from '../../apps/web/src/lib/textbook/local-sample'
import { writeNewFile } from './factory-order-draft.mjs'

const argv = process.argv.slice(2)
if (argv.length !== 2 || argv[0] !== '--out' || !argv[1]) throw new Error('usage: everyen-samples.mts --out <new-directory>')
const out = resolve(argv[1])
const dataPath = resolve('scripts/textbook/everyen-sample-content.json')
const bytes = readFileSync(dataPath)
const data = JSON.parse(bytes.toString('utf8')) as { producer: ProductionOutput['author']; rights: unknown; volumes: LocalSampleVolume[] }
// Validate every volume before creating output, so an unsupported extension cannot leave an apparent success.
for (const v of data.volumes) {
  const errors = validateLocalSample(v)
  if (!errors.length) errors.push(...buildQuality(v).contentHolds.map(h=>h.id+' '+h.detail))
  if (errors.length) throw new Error(`${v.id}:${errors.join(',')}`)
}
mkdirSync(dirname(out), { recursive: true })
mkdirSync(out) // exclusive; never overwrite an earlier run
const started = new Date().toISOString()
const runId = randomUUID()
const files: { name: string; sha256: string; bytes: number }[] = []
const write = (name: string, content: string) => {
  const p = join(out, name)
  mkdirSync(dirname(p), { recursive: true })
  writeNewFile(p, content)
  const reread = readFileSync(p)
  if (sha256Hex(reread) !== sha256Hex(content)) throw new Error(`readback_mismatch:${name}`)
  files.push({ name, sha256: sha256Hex(reread), bytes: reread.length })
}
const json = (name: string, value: unknown) => write(name, `${JSON.stringify(value, null, 2)}\n`)
try {
  json('planning.json', { schema: 'vf.everyen-sample-plan/1', input_sha256: sha256Hex(bytes), producer: data.producer, rights: data.rights, prototype: true, actual_model_api_calls: 0, db_writes: 0, claims: { publication: false, delivery: false, learning_effect: 'unverified' }, support: SAMPLE_TYPE_SUPPORT })
  for (const v of data.volumes) {
    const series = SERIES_CATALOG.find((s) => s.id === v.series)!
    const rung = series.rungs.find((r) => r.step === v.step)!
    json(`${v.id}/order.json`, { origin: v.origin, revision: 1, brand: BRAND_CATALOG.find((b) => b.id === series.brandId), series: { id: series.id, name: series.brand, intent: series.intent }, volume_step: rung.step, v_levels: rung.vLevels, goal: v.goal, activity_count: v.activities.length, prototype: true, review_words: v.review_words ?? [], new_words: v.new_words ?? [], content_sha256: canonicalDigest(v) })
    json(`${v.id}/result.json`, v)
    write(`${v.id}/student.html`, renderLocalSample(v, 'student'))
    json(`${v.id}/market-quality.json`, buildQuality(v))
    write(`${v.id}/teacher.html`, renderLocalSample(v, 'teacher'))
    json(`${v.id}/source-evidence.json`, v.activities.map((a) => {
      const text = samplePassage(v, a)
      return { activity_id: a.id, synthetic_original: true, source_sha256: sha256Hex(text), passage_ref: a.passage_ref ?? null, quotes: a.evidence_quotes.map((q) => ({ quote: q, start: text.indexOf(q), end: text.indexOf(q) + q.length, unit: 'utf16_code_units' })), review_target_sha256: canonicalDigest(a) }
    }))
  }

  // C: actual existing 1A -> 1B -> FAST path. Only demand/policy reader is a declared fixture.
  const v = data.volumes.find((x) => x.id === 'C-map')!
  const content = samplePassage(v, v.activities[0]!)
  const source = {
    snapshot_kind: 'synthetic_original', current_time: started,
    limitation: 'Locally authored original with synthetic eligibility metadata; no DB observation or rights approval',
    row: { id: '00000000-0000-4000-8000-000000000017', title: 'Two Signs', status: 'ready', article_v_level: 3, word_count: content.split(/\s+/).length, register: 'news', cefr_level: 'B1', syntax_score: { score: 60, sent_p90: 20, clause_depth_p90: 2 }, display_only: false, license_class: 'cc0', copyright_safe_in_kr: true, gate: { v: 2, at: started, by: 'synthetic-local-only', cv: 1, rv: 1, why: 'synthetic original preview', codes: [], genre: 'education', purpose: 'library', verdict: 'use', blockedBy: null, publishable: true }, windows: null, source: 'original', source_url: '', license: 'Synthetic CC0 metadata for isolated eligibility test; no rights grant', content, has_items: false },
  }
  const prep = { synthetic_demand: true, prepared: await prepared() }
  const request = { schema: 'vf.local-production-request/1', role: 'guided_practice', task: 'r.central_meaning', quantity: 3, item_types: ['main_point', 'topic', 'title'] }
  const packet = buildPacket({ prepared: prep, snapshot: source, request }, { runId, now: started })
  const output: ProductionOutput = {
    schema: 'vf.local-production-output/1', task_id: packet.task_id, packet_hash: packet.packet_hash, request_id: packet.body.request_id,
    order_hash: packet.body.order.order_hash, order_revision: packet.body.order.order_revision, source_digest: packet.body.source.source_digest,
    role: request.role, task: request.task, quantity: 3, author: data.producer,
    items: v.activities.map((a) => ({ id: a.id, type: a.type, stem: a.stem, choices: a.choices.map((text, n) => ({ key: String(n + 1), text })), answer: a.answer, evidence_quotes: a.evidence_quotes, explanation: a.explanation })),
  }
  const errors = validateOutput(packet, output)
  if (errors.length) throw new Error(errors.join(','))
  const fast = evaluateFast({ schema: FAST_BUNDLE_SCHEMA, packet, base_output: output, source_snapshot: source, edit: null, review: null }, source)
  const student = renderSheet(packet, output)
  const teacher = renderTeacher(fast)
  json('C-map/production/prepared.json', prep)
  json('C-map/production/source.json', source)
  json('C-map/production/request.json', request)
  json('C-map/production/chunk-01.json', packet)
  json('C-map/production/chunk-01.out.json', output)
  json('C-map/production/materials.json', buildMaterials(packet, output))
  json('C-map/production/review-request.json', reviewRequest(fast))
  write('C-map/production/student.html', student)
  write('C-map/production/teacher.html', teacher)
  const execution = { runId, startedAt: started, command: ['everyen-samples.mts', ...argv], node: process.version }
  json('C-map/production/manifest.json', buildManifestRecord(packet, output, [{ name: 'student.html', bytes: new TextEncoder().encode(student) }, { name: 'teacher.html', bytes: new TextEncoder().encode(teacher) }], execution))
  const retry = buildLocalRetry(packet, output, ['c-title'])
  const replacement = { ...output.items[1]!, stem: '글의 중심 생각과 사례를 함께 담는 제목으로 가장 적절한 것은?' }
  const retried = mergeLocalRetry(packet, output, retry, { retry_hash: retry.retry_hash, items: [replacement], author: data.producer })
  json('C-map/production/retry-request.json', retry)
  json('C-map/production/retry-result.json', retried)
  json('C-map/production/retry-review-status.json', { state: 'review_pending', reason: 'Changed stem is not covered by the initial blind review', regenerated_success_count: 0, retained: retried.retained })
  // Existing resolver, with isolated synthetic qualification/approval inputs; never real rights or stock.
  const candidate: StockCandidate = {
    artifact: { kind: 'csat_item', ref: 'synthetic-stock-1', contentType: 'check_task' }, currentRevision: 'synthetic-r1', passage: 'synthetic-passage', qualificationId: 'synthetic-q1', exposure: 'none',
    fq: { content: { id: 'synthetic-stock-1', revision: 'synthetic-r1' }, task: request.task, role: 'guided_practice', eligibleRoles: [], publicQualified: true, assessmentQualified: true, axes: Object.fromEntries(['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'].map((k) => [k, { state: 'pass' }])) as NonNullable<StockCandidate['fq']>['axes'] },
    approvals: [{ id: 'synthetic-approval', qualificationId: 'synthetic-q1', scope: 'public', approverRole: 'admin', revoked: false }],
  }
  const want = { task: request.task, role: 'guided_practice' as const, requested: 3 }
  json('C-map/stock-scenarios.json', { quantity_unit: 'activity', scope: 'real_resolver_with_synthetic_qualification_and_approval_inputs_not_live_stock', real_inventory: 'unmeasured', scenarios: {
    empty: resolveStock(want, 'ok', []), one_eligible: resolveStock(want, 'ok', [candidate]), read_error: resolveStock(want, 'error', []), not_installed: resolveStock(want, 'not_installed', []),
    stale_revision: resolveStock(want, 'ok', [{ ...candidate, currentRevision: 'synthetic-r2' }]),
    unknown_assessment_exposure: resolveStock({ ...want, role: 'independent_check' }, 'ok', [{ ...candidate, fq: { ...candidate.fq!, role: 'independent_check' }, approvals: [...candidate.approvals, { id: 'synthetic-assessment', qualificationId: 'synthetic-q1', scope: 'assessment', approverRole: 'admin', revoked: false }], exposure: null }]),
  } })
  const shortage = resolveStock(want, 'ok', [candidate]).newProductionNeeded!
  const lines = JSON.parse(canonicalBody()).lines
  lines[2] = { ...lines[2], n: shortage }
  const state = fixtureState()
  state.line = { ...state.line!, quantity: shortage }
  state.demand = { ...state.demand!, canonical: canonicalBody({ lines }), signature: sha(canonicalBody({ lines })) }
  const draft2 = await prepareFactoryOrderDraft(stubReader(state).reader, { demand_line_id: LINE, expected_signature: state.demand.signature, draft: draftInput() as never }, NOW)
  if (!draft2.ok) throw new Error(draft2.code)
  const shortagePacket = buildPacket({ prepared: { synthetic_demand: true, prepared: draft2 }, snapshot: source, request: { ...request, quantity: shortage } }, { runId, now: started })
  json('C-map/shortage-only/chunk-01.json', shortagePacket)
  const shortageOutput: ProductionOutput = { ...output, task_id: shortagePacket.task_id, packet_hash: shortagePacket.packet_hash, request_id: shortagePacket.body.request_id, order_hash: shortagePacket.body.order.order_hash, order_revision: shortagePacket.body.order.order_revision, source_digest: shortagePacket.body.source.source_digest, quantity: shortage, items: output.items.slice(1) }
  const shortageErrors = validateOutput(shortagePacket, shortageOutput)
  if (shortageErrors.length) throw new Error(shortageErrors.join(','))
  json('C-map/shortage-only/chunk-01.out.json', shortageOutput)
  json('C-map/shortage-only/receipt.json', { synthetic: true, requested: 3, reused: 1, produced: shortageOutput.items.length, new_packet_quantity: shortagePacket.body.request.quantity, limitations: ['local_draft_only', 'synthetic_stock_is_not_actual_release', 'different_order_requires_new_bound_review'] })

  const duplicate = 'A paragraph is deliberately repeated in this synthetic extraction defect set to test preservation and duplicate detection.'
  const raw = `한글 😀 e\u0301\r\nA = B + C.\r\n\r\n${duplicate}\r\n\r\n${duplicate}`
  const inspected = inspectLocalSource(raw)
  const search = searchLocalSources([{ id: 'held', revision: '1', content: 'garden', allowed: false, rights_expires_at: null }, { id: 'usable', revision: '1', content: 'garden', allowed: true, rights_expires_at: null }], 'garden', started)
  json('source-preflight.json', { synthetic: true, real_yield: 'unmeasured', raw, inspected, counts: { before_paragraphs: inspected.paragraphs.length, after_paragraphs: inspected.paragraphs.length, removed: 0, duplicate_groups: inspected.duplicate_groups.length, restricted_search_results: search.some((r) => r.id === 'held') ? 1 : 0 }, search })
  json('review-status.json', { state: 'review_pending', note: 'Separate blind AI review must be saved with target hashes. Structural validation is not independent content review; no authenticated UID or rights review.', targets: data.volumes.flatMap((x) => x.activities.map((a) => ({ id: a.id, sha256: canonicalDigest(a) }))) })
  write('index.html', `<!doctype html><html lang="ko"><head><meta charset="utf-8"><title>everyEN A–D local prototypes</title></head><body><h1>everyEN A–D 로컬 시제품</h1><p>합성 수요·직접 작성한 원문. 정규 권·등록·발행·공급 아님.</p><ul>${data.volumes.map((x) => `<li>${x.id}: <a href="${x.id}/student.html">학생용</a> · <a href="${x.id}/teacher.html">교사용</a></li>`).join('')}</ul></body></html>`)
  json('receipt.json', { schema: 'vf.everyen-sample-receipt/1', kind: 'actual_local_execution', run_id: runId, started_at: started, finished_at: new Date().toISOString(), producer: data.producer, input_sha256: sha256Hex(bytes), outputs: files.slice(), validation_errors: [], source_mode: 'synthetic_original', demand_mode: 'fixture_reader_real_prepare_service', review: 'pending_separate_evidence', not: ['authenticated_production', 'publication', 'delivery', 'rights_grant', 'learning_effect_validation', 'claude_execution'] })
  console.log(JSON.stringify({ out, files: files.length, activities: data.volumes.reduce((n, x) => n + x.activities.length, 0), packet: packet.task_id, validation_errors: [] }))
} catch (error) {
  json('failed.json', { error: String(error), completed_files: files.slice(), state: 'failed_partial_private_run' })
  throw error
}

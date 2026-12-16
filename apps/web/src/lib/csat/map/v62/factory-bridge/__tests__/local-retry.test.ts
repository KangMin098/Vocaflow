// apps/web/src/lib/csat/map/v62/factory-bridge/__tests__/local-retry.test.ts
import { describe, expect, it } from 'vitest'

import { planAdmission } from '../dcp-admission'
import { evaluateFast, FAST_BUNDLE_SCHEMA } from '../fast-worksheet'
import { buildLocalRetry, mergeLocalRetry } from '../local-retry'
import { packetOf, outputOf, reviewOf, fileSha, snapshot, prepared, request } from './dcp-fixture'
import { buildPacket } from '../local-production'

describe('selective retry and reviewer separation', () => {
  it('keeps synthetic original sources isolated even when they pass local eligibility', async () => {
    const source = { ...snapshot(), snapshot_kind: 'synthetic_original' }
    const draft = await prepared()
    const args = { snapshot: source, request: request() }
    expect(() => buildPacket({ ...args, prepared: { synthetic_demand: false, prepared: draft } }, { runId: 'r', now: '2026-12-17T00:00:00Z' })).toThrow('synthetic_source_requires_synthetic_demand')
    const packet = buildPacket({ ...args, prepared: { synthetic_demand: true, prepared: draft } }, { runId: 'r', now: '2026-12-17T00:00:00Z' })
    const output = outputOf(packet)
    const plan = planAdmission({ packet, output, outputSha256: fileSha(output), review: reviewOf(packet, output), currentSource: source })
    expect(plan.blockers).toContain('synthetic_source_isolated_only')
    expect(plan.real_admissible).toBe(false)
  })
  it('replaces exactly one rejected activity, preserving successful activities and replaying deterministically', async () => {
    const packet = await packetOf()
    const output = outputOf(packet)
    const request = buildLocalRetry(packet, output, [output.items[1]!.id])
    const replacement = { ...output.items[1]!, stem: '글 전체의 내용을 반영하는 제목으로 가장 적절한 것은?' }
    const response = { retry_hash: request.retry_hash, items: [replacement], author: { agent: 'retry-session', model: 'codex', method: 'direct_agent' } }
    const result = mergeLocalRetry(packet, output, request, response)
    expect(result.output.items[0]).toBe(output.items[0])
    expect(result.output.items[2]).toBe(output.items[2])
    expect(result.output.items[1]).toBe(replacement)
    expect(result.review).toBe('new_review_required')
    expect(result.output.author.sessions).toContain('retry-session')
    const oldReview = reviewOf(packet, output)
    expect(() => planAdmission({ packet, output: result.output, outputSha256: fileSha(result.output), review: oldReview, currentSource: snapshot() })).toThrow('review_target_mismatch')
    const selfReview = reviewOf(packet, result.output)
    selfReview.reviewer.session = 'retry-session'
    expect(() => planAdmission({ packet, output: result.output, outputSha256: fileSha(result.output), review: selfReview, currentSource: snapshot() })).toThrow('review_self_review')
    expect(mergeLocalRetry(packet, output, request, response)).toEqual(result)
    expect(() => mergeLocalRetry(packet, output, request, { ...response, retry_hash: 'bad' })).toThrow('retry_stale_or_tampered')
    expect(() => mergeLocalRetry(packet, { ...output, items: [replacement, ...output.items.slice(1)] }, request, response)).toThrow()
    expect(() => mergeLocalRetry(packet, output, request, { ...response, items: [output.items[0]!] })).toThrow('retry_replacement_ids')
    expect(() => buildLocalRetry(packet, output, ['unknown'])).toThrow('retry_ids_invalid')
    expect(() => buildLocalRetry(packet, output, [])).toThrow('retry_ids_invalid')
  })
  it('rejects the known producing session in admission and FAST but allows another session of the same model', async () => {
    const packet = await packetOf()
    const output = outputOf(packet)
    const review = reviewOf(packet, output)
    output.author.agent = review.reviewer.session
    const bound = { ...review, target: { ...review.target, output_sha256: fileSha(output) } }
    expect(() => planAdmission({ packet, output, outputSha256: fileSha(output), review: bound, currentSource: snapshot() })).toThrow('review_self_review')
    const bundle = { schema: FAST_BUNDLE_SCHEMA, packet, base_output: output, source_snapshot: snapshot(), edit: null, review: bound }
    expect(evaluateFast(bundle, snapshot()).review).toMatchObject({ status: 'review_rejected', code: 'review_self_review' })
    const other = { ...bound, reviewer: { ...bound.reviewer, session: 'independent-codex-session' } }
    expect(evaluateFast({ ...bundle, review: other }, snapshot()).review.status).toBe('reviewed')
    const edit = { order: output.items.map((i) => i.id), items: {}, editor: { kind: 'ai', agent: 'codex', session: other.reviewer.session, note: 'reviewer participated in editing' } }
    expect(evaluateFast({ ...bundle, edit, review: other }, snapshot()).review).toMatchObject({ status: 'review_rejected', code: 'review_self_review' })
  })
})

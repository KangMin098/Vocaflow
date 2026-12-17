// apps/web/src/lib/textbook/__tests__/local-sample-production.test.ts
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { readFileSync } from 'node:fs'
import { afterEach, describe, expect, it } from 'vitest'
import { reviewInput, inputHash, roles } from '../content-board'
import { LocalSampleProduction, sampleDigest } from '../local-sample-production'
import { type LocalSampleVolume, samplePassage } from '../local-sample'
const producer = '11111111-1111-4111-8111-111111111111'
const reviewer = '22222222-2222-4222-8222-222222222222'
const volumes = JSON.parse(readFileSync(join(process.cwd(), '../../scripts/textbook/everyen-sample-content.json'), 'utf8')).volumes as LocalSampleVolume[]
interface Result {
  quality_brief: string[]; quality: {contentHolds:unknown[]}; request_sha256:string; content_sha256:string
  repair: { volume_digest: string; failed_ids: string[]; replacements: LocalSampleVolume['activities'] }
  reasons: { id: string; why: string }[]
  packet_id: string; packet_digest: string; import_id: string; volume_digest: string; review_id: string
  volume: LocalSampleVolume; target: { packet_digest: string; volume_digest: string; items: { id: string; digest: string }[] }
  activities: { answer?: string }[]; student_html: string; correct: boolean; retained_items: { id: string; digest: string }[]
}
const dirs: string[] = []
afterEach(async () => { for (const dir of dirs.splice(0)) await rm(dir, { recursive: true }) })
describe('private immutable production contracts', () => {
  it.each(['A-reading', 'B-vocab-step3', 'D-syntax'])('binds new %s input, distinct operator review, feedback and resume', async (id) => {
    const original = volumes.find((v) => v.id === id) ?? volumes.find((v) => v.series === (id.startsWith('B') ? 'vocab' : id.startsWith('A') ? 'reading' : 'syntax'))!
    const volume = structuredClone(original)
    // genuinely new source text and item revision; unchanged evidence remains an exact substring.
    for (const a of volume.activities) if (a.passage) a.passage += ' A new private edition preserves this observation.'
    volume.id += '-new'; volume.goal += ' New input.'
    const dir = await mkdtemp(join(tmpdir(), 'vf-production-')); dirs.push(dir)
    const service = new LocalSampleProduction(dir, () => '2026-12-17T00:00:00Z')
    const packet = await service.execute(producer, { action: 'packet', order: { series: volume.series, step: volume.step, quantity: volume.activities.length, goal: volume.goal }, sources: volume.activities.map((a, i) => ({ id: `source-${i}`, title: 'Original new input', content: samplePassage(volume, a) })) }) as unknown as Result
    const imported = await service.execute(producer, { action: 'import', packet_id: packet.packet_id, packet_digest: packet.packet_digest, volume }) as unknown as Result
    const reference = { packet_id: packet.packet_id, import_id: imported.import_id }
    const resumed = await new LocalSampleProduction(dir, () => '2026-12-18T00:00:00Z').execute(reviewer, { action: 'resume', ...reference }) as unknown as Result
    expect(resumed.volume).toEqual(volume)
    expect(packet.quality_brief.length).toBeGreaterThan(0)
    expect(imported.quality).toBeDefined()
    expect(resumed.quality).toEqual(imported.quality)
    const board = roles.map(role=>({role,session:role==='key'?'TEST-CONTRACT-ONLY-NOT-ACTUAL-AI-REVIEW':role,models:['claude-fixture'],digest:inputHash(reviewInput(volume,{packet:resumed.target.packet_digest,importId:imported.import_id})),issues:[],answers:Object.fromEntries(volume.activities.map((a,i)=>[i+1,a.answer]))}))
    const review = { board, schema: 'vf.local-sample-review/1', ...resumed.target, reviewer: { kind: 'ai', model: 'claude', session: 'TEST-CONTRACT-ONLY-NOT-ACTUAL-AI-REVIEW' }, items: resumed.target.items.map((a) => ({ ...a, verdict: 'pass', why: 'Contract fixture only; does not attest actual independent content review.' })), conclusion: 'pass' }
    await expect(service.execute(producer, { action: 'review', ...reference, review })).rejects.toMatchObject({ code: 'self_review_forbidden' })
    await expect(service.execute(reviewer, { action: 'review', ...reference, review: { ...review, conclusion: 'fail' } })).rejects.toMatchObject({ code: 'review_conclusion_inconsistent' })
    await expect(service.execute(reviewer,{action:'review',...reference,review:{...review,board:[]}})).rejects.toMatchObject({code:'content_board_required'})
    const reviewed = await service.execute(reviewer, { action: 'review', ...reference, review }) as unknown as Result
    const shown = await service.execute(producer, { action: 'preview', ...reference, review_id: reviewed.review_id }) as unknown as Result
    expect(resumed.request_sha256).toBe(inputHash([resumed.content_sha256,resumed.target,resumed.quality.contentHolds]))
    expect(shown.quality).toEqual(resumed.quality)
    expect(shown.activities[0].answer).toBeUndefined()
    expect(shown.student_html).not.toContain(volume.activities[0]!.explanation.observation)
    const feedback = await service.execute(producer, { action: 'feedback', ...reference, review_id: reviewed.review_id, activity_id: 'activity-1', response: volume.activities[0]!.answer }) as unknown as Result
    expect(feedback.correct).toBe(true)
    const failedReview = await service.execute(reviewer, { action: 'review', ...reference, review: { ...review, conclusion: 'fail', items: review.items.map((a, i) => ({ ...a, verdict: i === 0 ? 'fail' : 'pass' })) } }) as unknown as Result
    await expect(service.execute(producer,{action:'preview',...reference,review_id:reviewed.review_id})).rejects.toMatchObject({code:'unresolved_objection'})
    await expect(service.execute(reviewer,{action:'review',...reference,review})).rejects.toMatchObject({code:'unresolved_objection'})
    const duplicate = await service.execute(producer, {action:'import',packet_id:packet.packet_id,packet_digest:packet.packet_digest,volume}) as unknown as Result
    await expect(service.execute(reviewer,{action:'review',...reference,import_id:duplicate.import_id,review})).rejects.toMatchObject({code:'content_board_required'})
    const refreshed = board.map(b=>({...b,digest:inputHash(reviewInput(volume,{packet:resumed.target.packet_digest,importId:duplicate.import_id}))}))
    await expect(service.execute(reviewer,{action:'review',...reference,import_id:duplicate.import_id,review:{...review,board:refreshed}})).rejects.toMatchObject({code:'unresolved_objection'})
    const plan = { action: 'repair-plan', ...reference, review_id: failedReview.review_id }
    await expect(service.execute(reviewer, plan)).rejects.toMatchObject({ code: 'producer_required' })
    await expect(service.execute(producer, { ...plan, review_id: reviewed.review_id })).rejects.toMatchObject({ code: 'retry_requires_failed_review' })
    const draft = await service.execute(producer, plan) as unknown as Result
    const first = volume.activities[0]!
    expect(draft.repair).toEqual({ volume_digest: imported.volume_digest, failed_ids: [first.id], replacements: [first] })
    expect(draft.reasons).toEqual([{ id: first.id, why: review.items[0]!.why }])
    await expect(service.execute(producer, { ...plan, action: 'retry', ...draft.repair })).rejects.toMatchObject({ code: 'retry_unchanged_item' })
    const replacement = { ...volume.activities[0]!, title: 'Revised failed item' }
    const retry = await service.execute(producer, { action: 'retry', ...reference, review_id: failedReview.review_id, volume_digest: imported.volume_digest, failed_ids: [replacement.id], replacements: [replacement] }) as unknown as Result
    expect(retry.quality).toBeDefined()
    await expect(service.execute(producer, { ...plan, import_id: retry.import_id })).rejects.toMatchObject({ code: 'retry_requires_failed_review' })
    expect(retry.retained_items).toEqual(volume.activities.slice(1).map((a) => ({ id: a.id, digest: sampleDigest(a) })))
    await expect(service.execute(producer, { action: 'preview', ...reference, import_id: retry.import_id, review_id: reviewed.review_id })).rejects.toMatchObject({ code: 'new_review_required' })
    await expect(service.execute(reviewer, { action: 'review', ...reference, import_id: retry.import_id, review })).rejects.toMatchObject({ code: 'review_binding_invalid' })
    await expect(service.execute(producer, { action: 'retry', ...reference, review_id: failedReview.review_id, volume_digest: imported.volume_digest, failed_ids: [replacement.id], replacements: [] })).rejects.toMatchObject({ code: 'revision_superseded' })
    await expect(service.execute(producer, {action:'resume',...reference})).resolves.toMatchObject({status:'superseded',import_id:retry.import_id})
    await expect(service.execute(producer, {action:'preview',...reference,review_id:reviewed.review_id})).rejects.toMatchObject({code:'revision_superseded'})
    const held = await service.execute(reviewer, { action: 'review', ...reference, import_id:duplicate.import_id, review: { ...review, board:refreshed, conclusion: 'hold',
      items: review.items.map((a) => ({ ...a, verdict: 'hold' })) } }) as unknown as Result
    const holdPlan = await service.execute(producer, { ...plan, review_id: held.review_id,import_id:duplicate.import_id }) as unknown as Result
    expect(holdPlan.repair.replacements).toEqual(volume.activities)
    await expect(service.execute(producer, { action: 'import', packet_id: packet.packet_id, packet_digest: 'edited', volume })).rejects.toMatchObject({ code: 'packet_changed' })
  })
  it('rejects fake actors and path traversal without reading any artifact', async () => {
    const service = new LocalSampleProduction('unused', () => '2026-12-17')
    await expect(service.execute('dev-bypass', {})).rejects.toMatchObject({ code: 'real_authenticated_uid_required' })
    await expect(service.execute(producer, { action: 'resume', packet_id: '../secret', import_id: producer })).rejects.toMatchObject({ code: 'invalid_artifact_id' })
  })
})

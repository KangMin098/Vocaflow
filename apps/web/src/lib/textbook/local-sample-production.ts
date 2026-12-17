// apps/web/src/lib/textbook/local-sample-production.ts
// Immutable, private local authoring artifacts; authenticated actor IDs are supplied by the API guard only.
import { createHash, randomUUID } from 'node:crypto'
import { readdir, mkdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'

import { SERIES_CATALOG } from '@vocaflow/library-pipeline/textbook-series-catalog'

import { canonicalJson } from '@/lib/csat/map/v62/canonical-json'
import { parseLocalSample, renderLocalSample, samplePassage, sampleIntroduction, studentSamplePassage, type LocalSampleVolume } from './local-sample'
import { contentDecision, inputHash, reviewInput, type Ballot } from './content-board'
import { qualityBrief } from './quality-brief'
import { objectiveError, placementValid, routeMatrix } from './studio-catalog'
import { buildQuality } from './quality-package'

export const sampleDigest = (value: unknown) => createHash('sha256').update(canonicalJson(value)).digest('hex')
const object = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v)
const exact = (v: Record<string, unknown>, keys: string[]) => Object.keys(v).sort().join() === [...keys].sort().join()
const uuid = (v: unknown): v is string => typeof v === 'string' && /^[a-f0-9]{8}-[a-f0-9]{4}-[1-5][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(v)
export class SampleProductionError extends Error {
  constructor(public code: string, public status = 409) { super(code) }
}
interface Packet {
  schema: 'vf.local-sample-packet/1'; id: string; revision: 1; producer_uid: string; issued_at: string
  order: { series: string; step: number; quantity: number; goal: string }
  sources: { id: string; title: string; content: string }[]
  scope: 'local_synthetic_original_only'
}
interface Imported { id: string; packet_id: string; packet_digest: string; volume: LocalSampleVolume; volume_digest: string; previous_import: string | null; replaced_ids: string[] }
interface Review {
  board?: Ballot[]
  schema: 'vf.local-sample-review/1'; packet_digest: string; volume_digest: string
  reviewer: { kind: 'ai'; model: 'claude'; session: string }
  items: { id: string; digest: string; verdict: 'pass' | 'fail' | 'hold'; why: string }[]
  conclusion: 'pass' | 'fail' | 'hold'
}
const scope = { local_private_only: true, app_supply: false, mastery_recorded: false, database_writes: false, rights: 'uploader_statement_unverified', ai_identity_attested: false }

export class LocalSampleProduction {
  constructor(private directory: string, private now: () => string) {}
  private async save(name: string, value: unknown) {
    await mkdir(this.directory, { recursive: true })
    await writeFile(join(this.directory, name), JSON.stringify(value), { flag: 'wx', mode: 0o600 })
  }
  private async load<T>(id: unknown, kind: string): Promise<T> {
    if (!uuid(id)) throw new SampleProductionError('invalid_artifact_id', 400)
    try { return JSON.parse(await readFile(join(this.directory, `${kind}-${id}.json`), 'utf8')) as T }
    catch (e) { if ((e as NodeJS.ErrnoException).code === 'ENOENT') throw new SampleProductionError('artifact_not_found', 404); throw e }
  }
  private async packet(id: unknown) { return this.load<Packet>(id, 'packet') }
  private async imported(packet: Packet, id: unknown) {
    const imported = await this.load<Imported>(id, 'import')
    if (imported.id !== id || imported.packet_id !== packet.id || imported.packet_digest !== sampleDigest(packet) || imported.volume_digest !== sampleDigest(imported.volume)) throw new SampleProductionError('artifact_binding_changed')
    parseLocalSample(imported.volume)
    return imported
  }
  private bindVolume(packet: Packet, value: unknown) {
    const volume = parseLocalSample(value)
    if (volume.series !== packet.order.series || volume.step !== packet.order.step || volume.activities.length !== packet.order.quantity || volume.goal !== packet.order.goal) throw new SampleProductionError('order_mismatch')
    for (const activity of volume.activities) if (!packet.sources.some((s) => s.content === samplePassage(volume, activity))) throw new SampleProductionError('source_not_in_packet')
    const missing=objectiveError(volume)
    if(missing) throw new SampleProductionError(missing,422)
    return volume
  }
  private async objections(artifact:Imported) {
    const ids=new Set<string>()
    for(const file of await readdir(this.directory)) {
      if (!/^review-[0-9a-f-]+\.json$/i.test(file)) continue
      const prior=JSON.parse(await readFile(join(this.directory,file),'utf8'))
      if(prior.import_id===artifact.id || prior.review.volume_digest===artifact.volume_digest) for(const item of prior.review.items) if(item.verdict!=='pass') ids.add(item.id)
    }
    return ids
  }
  private checkBoard(artifact:Imported, review:Review) {
    if (!review.board && review.conclusion!=='pass') return
    try {
      if (!review.board || review.board.find(b=>b.role==='key')?.session!==review.reviewer.session) throw Error()
      const result=contentDecision(artifact.volume,review.board,{packet:artifact.packet_digest,importId:artifact.id})
      for(const item of result.items) {
        const opinion=review.items.find(i=>i.id===item.id)
        if(!opinion || (item.verdict!=='pass' && opinion.verdict==='pass') || (item.verdict==='fail' && opinion.verdict!=='fail')) throw Error()
      }
    } catch { throw new SampleProductionError('content_board_required',422) }
  }
  async execute(actorUid: string, input: unknown) {
    if (!uuid(actorUid)) throw new SampleProductionError('real_authenticated_uid_required', 403)
    if (!object(input) || typeof input.action !== 'string') throw new SampleProductionError('request_shape', 400)
    if (input.action === 'packet') {
      if (!exact(input, ['action', 'order', 'sources']) || !object(input.order) || !exact(input.order, ['series', 'step', 'quantity', 'goal',...('placement' in input.order?['placement']:[])]) ||
        !['reading', 'vocab', 'syntax'].includes(String(input.order.series)) || !Number.isInteger(input.order.step) || !Number.isInteger(input.order.quantity) ||
        Number(input.order.quantity) < 1 || Number(input.order.quantity) > 120 || typeof input.order.goal !== 'string' || !input.order.goal.trim() || input.order.goal.length > 2000 ||
        !Array.isArray(input.sources) || !input.sources.length || input.sources.length > 120 || input.sources.some((s) => !object(s) || !exact(s, ['id', 'title', 'content']) ||
          !['id', 'title', 'content'].every((key) => typeof s[key] === 'string' && (s[key] as string).trim().length > 0 && (s[key] as string).length < 30000))) throw new SampleProductionError('packet_input_invalid', 400)
      if (new Set(input.sources.map((s) => s.id)).size !== input.sources.length) throw new SampleProductionError('duplicate_source_id', 400)
      const order = input.order as unknown as Packet['order']
      if (order.series==='vocab' && (order.quantity<2 || new Set(input.sources.map(s=>s.content.trim())).size<2)) {
        throw new SampleProductionError('vocab_requires_choice_and_new_context',400)
      }
      if (!SERIES_CATALOG.some((s) => s.intent === 'active' && s.id === order.series && s.rungs.some((r) => r.step === order.step))) throw new SampleProductionError('inactive_order_rung', 400)
      if (!routeMatrix().some(r=>r.series===order.series && r.step===order.step && r.local))
        throw new SampleProductionError('no_local_renderer',422)
      if (('placement' in input.order || (order.series==='vocab' && order.step>=4)) &&
        !placementValid(input.order.placement,order.step)) throw new SampleProductionError('placement_required',422)
      const packet: Packet = { schema: 'vf.local-sample-packet/1', id: randomUUID(), revision: 1, producer_uid: actorUid, issued_at: this.now(), order: input.order as unknown as Packet['order'], sources: input.sources, scope: 'local_synthetic_original_only' }
      await this.save(`packet-${packet.id}.json`, packet)
      return { status: 'ok', scope, quality_brief: qualityBrief(order.series, order.goal), packet_id: packet.id, packet_digest: sampleDigest(packet), packet: { ...packet, producer_uid: undefined, producer_uid_sha256: sampleDigest(actorUid) } }
    }
    const fields: Record<string, string[]> = {
      import: ['action', 'packet_id', 'packet_digest', 'volume'], resume: ['action', 'packet_id', 'import_id'],
      review: ['action', 'packet_id', 'import_id', 'review'], preview: ['action', 'packet_id', 'import_id', 'review_id'],
      feedback: ['action', 'packet_id', 'import_id', 'review_id', 'activity_id', 'response'],
      'repair-plan': ['action', 'packet_id', 'import_id', 'review_id'],
      retry: ['action', 'packet_id', 'import_id', 'review_id', 'volume_digest', 'failed_ids', 'replacements'],
    }
    if (!fields[input.action] || !exact(input, fields[input.action]!)) throw new SampleProductionError('request_shape', 400)
    const packet = await this.packet(input.packet_id)
    if (input.action === 'import') {
      if (actorUid !== packet.producer_uid) throw new SampleProductionError('producer_required', 403)
      if (input.packet_digest !== sampleDigest(packet)) throw new SampleProductionError('packet_changed')
      const volume = this.bindVolume(packet, input.volume)
      const imported: Imported = { id: randomUUID(), packet_id: packet.id, packet_digest: sampleDigest(packet), volume, volume_digest: sampleDigest(volume), previous_import: null, replaced_ids: [] }
      const quality = buildQuality(volume)
      await this.save(`import-${imported.id}.json`, imported)
      return { status: 'ok', scope, quality, import_id: imported.id, volume_digest: imported.volume_digest, review_required: true }
    }
    const imported = await this.imported(packet, input.import_id)
    // One immutable successor per imported revision. Exclusive creation also
    // serializes concurrent retries without changing the original evidence.
    const h = sampleDigest(['vf.retry/1', imported.id])
    const successor = [h.slice(0,8), h.slice(8,12), '4'+h.slice(13,16), '8'+h.slice(17,20), h.slice(20,32)].join('-')
    try {
      await readFile(join(this.directory, `import-${successor}.json`))
      if (input.action === 'resume' && actorUid === packet.producer_uid) {
        const next = await this.imported(packet, successor)
        if (next.previous_import !== imported.id) throw new SampleProductionError('artifact_binding_changed')
        return { status:'superseded', scope, import_id:next.id }
      }
      throw new SampleProductionError('revision_superseded')
    } catch (e) { if ((e as NodeJS.ErrnoException).code !== 'ENOENT') throw e }
    const target = { packet_digest: imported.packet_digest, volume_digest: imported.volume_digest, items: imported.volume.activities.map((a) => ({ id: a.id, digest: sampleDigest(a) })) }
    if (input.action === 'resume') {
      const content_input=reviewInput(imported.volume,{packet:imported.packet_digest,importId:imported.id})
      const quality=buildQuality(imported.volume)
      const content_sha256=inputHash(content_input)
      const request_sha256=inputHash([content_sha256,target,quality.contentHolds])
      return { status: 'ok', scope, content_input, content_sha256, request_sha256, quality, packet_id: packet.id, import_id: imported.id, target, review_required: true, volume: imported.volume }
    }
    if (input.action === 'retry' || input.action === 'repair-plan') {
      if (actorUid !== packet.producer_uid) throw new SampleProductionError('producer_required', 403)
      const prior = await this.load<{ id: string; import_id: string; reviewer_uid: string; review: Review }>(input.review_id, 'review')
      const review = prior.review
      const rejected = review.items.filter((a) => a.verdict !== 'pass')
      if (prior.id !== input.review_id || prior.import_id !== imported.id || !uuid(prior.reviewer_uid) || prior.reviewer_uid === packet.producer_uid ||
        review.packet_digest !== imported.packet_digest || review.volume_digest !== imported.volume_digest ||
        !rejected.length || review.conclusion !== (rejected.some((a) => a.verdict === 'fail') ? 'fail' : 'hold') ||
        review.items.length !== target.items.length || !target.items.every((t) => review.items.some((a) => a.id === t.id && a.digest === t.digest))) {
        throw new SampleProductionError('retry_requires_failed_review')
      }
      const ids = [...new Set([...rejected.map((a) => a.id), ...await this.objections(imported)])]
      if (input.action === 'repair-plan') {
        const replacements = imported.volume.activities.filter((a) => ids.includes(a.id))
        return { status: 'ok', scope, repair: { volume_digest: imported.volume_digest, failed_ids: ids, replacements },
          reasons: ids.map(id=>({id,why:rejected.find(a=>a.id===id)?.why??'동일 판본의 다른 검수에서 제기된 미해결 이견'})) }
      }
      const failed = input.failed_ids
      if (!Array.isArray(failed) || failed.length !== ids.length || !ids.every((id) => failed.includes(id))) throw new SampleProductionError('retry_requires_failed_review')
      if (input.volume_digest !== imported.volume_digest || !Array.isArray(failed) || !failed.length || new Set(failed).size !== failed.length ||
        !failed.every((id) => typeof id === 'string' && imported.volume.activities.some((a) => a.id === id)) || !Array.isArray(input.replacements) ||
        input.replacements.length !== failed.length || input.replacements.some((a) => !object(a) || !failed.includes(a.id) || !imported.volume.activities.some((old) => old.id === a.id && old.type === a.type)) || new Set(input.replacements.map((a) => a.id)).size !== failed.length) throw new SampleProductionError('retry_scope_changed')
      const replacements = input.replacements as unknown as LocalSampleVolume['activities']
      const merged = this.bindVolume(packet, { ...imported.volume, activities: imported.volume.activities.map((a) => replacements.find((r) => r.id === a.id) ?? a) })
      if (merged.activities.some((a) => failed.includes(a.id) && target.items.some((t) => t.id === a.id && t.digest === sampleDigest(a)))) {
        throw new SampleProductionError('retry_unchanged_item')
      }
      const quality = buildQuality(merged)
      const next: Imported = { ...imported, id: successor, volume: merged, volume_digest: sampleDigest(merged), previous_import: imported.id, replaced_ids: input.failed_ids as string[] }
      try { await this.save(`import-${next.id}.json`, next) }
      catch (e) {
        if ((e as NodeJS.ErrnoException).code === 'EEXIST') throw new SampleProductionError('revision_superseded')
        throw e
      }
      return { status: 'ok', scope, quality, import_id: next.id, volume_digest: next.volume_digest, review_required: true, retained_items: merged.activities.filter((a) => !next.replaced_ids.includes(a.id)).map((a) => ({ id: a.id, digest: sampleDigest(a) })) }
    }
    if (input.action === 'review') {
      if (actorUid === packet.producer_uid) throw new SampleProductionError('self_review_forbidden', 403)
      const r = input.review
      if (!object(r) || !exact(r, ['schema', 'packet_digest', 'volume_digest', 'reviewer', 'items', 'conclusion', ...('board' in r ? ['board'] : [])]) || r.schema !== 'vf.local-sample-review/1' ||
        r.packet_digest !== target.packet_digest || r.volume_digest !== target.volume_digest || !object(r.reviewer) || !exact(r.reviewer, ['kind', 'model', 'session']) ||
        r.reviewer.kind !== 'ai' || r.reviewer.model !== 'claude' || typeof r.reviewer.session !== 'string' || !r.reviewer.session.trim() || !['pass', 'fail', 'hold'].includes(String(r.conclusion)) ||
        !Array.isArray(r.items) || r.items.length !== target.items.length || new Set(r.items.map((a) => object(a) ? a.id : null)).size !== target.items.length || r.items.some((a) =>
          !object(a) || !exact(a, ['id', 'digest', 'verdict', 'why']) || !target.items.some((t) => t.id === a.id && t.digest === a.digest) || !['pass', 'fail', 'hold'].includes(String(a.verdict)) || typeof a.why !== 'string' || a.why.trim().length < 12) ||
        (r.conclusion === 'pass' && r.items.some((a) => a.verdict !== 'pass'))) throw new SampleProductionError('review_binding_invalid')
      const conclusion = r.items.some((a) => a.verdict === 'fail') ? 'fail' : r.items.some((a) => a.verdict === 'hold') ? 'hold' : 'pass'
      if (r.conclusion !== conclusion) throw new SampleProductionError('review_conclusion_inconsistent')
      this.checkBoard(imported,r as unknown as Review)
      if(conclusion==='pass' && (await this.objections(imported)).size) throw new SampleProductionError('unresolved_objection')
      const id = randomUUID()
      await this.save(`review-${id}.json`, { id, import_id: imported.id, reviewer_uid: actorUid, submitted_at: this.now(), review: r as unknown as Review })
      return { status: 'ok', scope, review_id: id, conclusion: r.conclusion, authenticated_operator_sha256: sampleDigest(actorUid), ai_review: r.reviewer }
    }
    const record = await this.load<{ import_id: string; reviewer_uid: string; review: Review }>(input.review_id, 'review')
    if (record.import_id !== imported.id || record.reviewer_uid === packet.producer_uid || record.review.volume_digest !== imported.volume_digest || record.review.packet_digest !== imported.packet_digest || record.review.conclusion !== 'pass') throw new SampleProductionError('new_review_required')
    this.checkBoard(imported,record.review)
    if ((await this.objections(imported)).size) throw new SampleProductionError('unresolved_objection')
    if (input.action === 'preview') return { status: 'ok', scope, digest: imported.volume_digest, review: 'authenticated_operator_submitted_ai_review',
      quality: buildQuality(imported.volume),
      introduction: sampleIntroduction(imported.volume),
      activities: imported.volume.activities.map((a, i) => ({ id: `activity-${i + 1}`, title: a.title, stem: a.stem, passage: studentSamplePassage(imported.volume, a), choices: a.choices })),
      student_html: renderLocalSample(imported.volume, 'student'), teacher_html: renderLocalSample(imported.volume, 'teacher') }
    const activity = imported.volume.activities.find((_, i) => `activity-${i + 1}` === input.activity_id)
    if (!activity || typeof input.response !== 'string' || input.response.length > 100 || (activity.choices.length ? !/^[1-5]$/.test(input.response) : !input.response.trim())) throw new SampleProductionError('response_invalid', 400)
    return { status: 'ok', scope, activity_id: input.activity_id, correct: input.response.trim() === activity.answer, answer: activity.answer, evidence_quotes: activity.evidence_quotes, explanation: activity.explanation }
  }
}

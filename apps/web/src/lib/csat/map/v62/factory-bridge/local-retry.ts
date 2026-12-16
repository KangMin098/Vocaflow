// apps/web/src/lib/csat/map/v62/factory-bridge/local-retry.ts
// Semantic failures only: retain successful items byte-for-byte; revised output requires fresh review.
import { canonicalDigest, checkPacketIntegrity, itemDigest, LocalProductionError, validateOutput, type AuthoredItem, type ProductionOutput, type ProductionPacket } from './local-production'

export function buildLocalRetry(packet: ProductionPacket, output: ProductionOutput, failedIds: string[]) {
  checkPacketIntegrity(packet)
  const errors = validateOutput(packet, output)
  if (errors.length) throw new LocalProductionError('retry_base_invalid', errors)
  const all = new Set(output.items.map((it) => it.id))
  if (!failedIds.length || new Set(failedIds).size !== failedIds.length || failedIds.some((id) => !all.has(id))) throw new LocalProductionError('retry_ids_invalid')
  const body = {
    schema: 'vf.local-production-retry/1' as const,
    packet_hash: packet.packet_hash,
    base_output_hash: canonicalDigest(output),
    failed_ids: [...failedIds].sort(),
    retained: output.items.filter((it) => !failedIds.includes(it.id)).map((it) => ({ id: it.id, sha256: itemDigest(it) })),
  }
  return { ...body, retry_hash: canonicalDigest(body) }
}

export function mergeLocalRetry(packet: ProductionPacket, base: ProductionOutput, request: ReturnType<typeof buildLocalRetry>, response: { retry_hash: string; items: AuthoredItem[]; author: ProductionOutput['author'] }) {
  const expected = buildLocalRetry(packet, base, request.failed_ids)
  if (canonicalDigest(request) !== canonicalDigest(expected) || response.retry_hash !== expected.retry_hash) throw new LocalProductionError('retry_stale_or_tampered')
  if (!Array.isArray(response.items) || response.items.length !== request.failed_ids.length || new Set(response.items.map((i) => i.id)).size !== request.failed_ids.length || response.items.some((i) => !request.failed_ids.includes(i.id))) throw new LocalProductionError('retry_replacement_ids')
  if (!response.author || typeof response.author.agent !== 'string' || !response.author.agent.trim() || typeof response.author.model !== 'string' || !response.author.model.trim() || typeof response.author.method !== 'string' || !response.author.method.trim()) throw new LocalProductionError('retry_author_required')
  const replacements = new Map(response.items.map((i) => [i.id, i]))
  const output = { ...base, author: { ...base.author, sessions: [...new Set([base.author.agent, ...(base.author.sessions ?? []), response.author.agent])] }, items: base.items.map((it) => replacements.get(it.id) ?? it) }
  const errors = validateOutput(packet, output)
  if (errors.length) throw new LocalProductionError('retry_output_invalid', errors)
  return { output, retry_author: response.author, review: 'new_review_required' as const, retained: expected.retained, output_hash: canonicalDigest(output) }
}

// apps/web/src/lib/play-factory/story-review.ts
import 'server-only'
import path from 'node:path'
import { readdir } from 'node:fs/promises'
import { directoryWithoutLinks, existingBytes, locateReceipt, writeImmutable, type PlayStoryAssetLocator } from './story-assets'
import { canonicalStoryJson, storyRequestHash } from './story-request'

export const storyReviewChecks = ['word_picture', 'character_style', 'child_safety', 'provenance', 'pronunciation'] as const
export type StoryReviewCheck = typeof storyReviewChecks[number]
export type StoryReviewVerdict = 'pass' | 'fail' | 'unknown'
export interface PlayStoryReviewInput { receiptHash: string; model: 'codex' | 'claude'; checks: Record<StoryReviewCheck, StoryReviewVerdict>; notes: string }
export interface PlayStoryProducer { schemaVersion: 1; kind: 'play_story_producer_attestation'; actorId: string; receiptHash: string; attestation: 'operator_supplied_unverified' }
export interface PlayStoryReview extends PlayStoryReviewInput { schemaVersion: 1; kind: 'play_story_content_review'; actorId: string; producerId: string; reviewHash: string; state: 'approved_for_preview' | 'pending' | 'changes_requested' }
type Options = { storageRoot?: string }
export function validateStoryReviewActor(actor: unknown): asserts actor is string {
  if (typeof actor !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(actor)) throw new Error('실제 로그인한 관리자 계정이 필요합니다.')
}
function exactKeys(value: unknown, keys: readonly string[]): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value) && Object.keys(value).length === keys.length && Object.keys(value).every(key => keys.includes(key))
}
export function parseStoryReviewInput(value: unknown): PlayStoryReviewInput {
  if (!exactKeys(value, ['receiptHash', 'model', 'checks', 'notes']) || typeof value.receiptHash !== 'string' || !/^[a-f0-9]{64}$/.test(value.receiptHash) || typeof value.model !== 'string' || !['codex', 'claude'].includes(value.model) || !exactKeys(value.checks, storyReviewChecks) || !Object.values(value.checks).every(item => typeof item === 'string' && ['pass', 'fail', 'unknown'].includes(item)) || typeof value.notes !== 'string' || value.notes.trim().length < 20 || value.notes.length > 5000 || /[\x00-\x08\x0b\x0c\x0e-\x1f]/.test(value.notes)) throw new Error('현재 영수증 해시·검수 모델·다섯 판정·20~5000자 근거를 확인하세요.')
  return { receiptHash: value.receiptHash, model: value.model as 'codex' | 'claude', checks: { ...value.checks } as PlayStoryReviewInput['checks'], notes: value.notes.trim() }
}
async function producerAt(directory: string, receiptHash: string): Promise<PlayStoryProducer | null> {
  const bytes = await existingBytes(path.join(directory, 'producer.json'))
  if (!bytes) return null
  if (bytes.length > 4096) throw new Error('제작자 기록 크기가 잘못됐습니다.')
  const value = JSON.parse(bytes.toString('utf8'))
  if (!exactKeys(value, ['schemaVersion', 'kind', 'actorId', 'receiptHash', 'attestation']) || value.schemaVersion !== 1 || value.kind !== 'play_story_producer_attestation' || value.receiptHash !== receiptHash || value.attestation !== 'operator_supplied_unverified') throw new Error('제작자 기록이 현재 자산과 다릅니다.')
  validateStoryReviewActor(value.actorId)
  return value as unknown as PlayStoryProducer
}
/** Authenticated upload attestation, not independent proof of tool origin. First actor wins. */
export async function recordPlayStoryProducer(locator: PlayStoryAssetLocator, actorId: string, options: Options = {}): Promise<PlayStoryProducer> {
  validateStoryReviewActor(actorId)
  const { directory, receipt } = await locateReceipt(locator, options)
  const receiptHash = storyRequestHash(receipt)
  const existing = await producerAt(directory, receiptHash)
  if (existing) return existing
  const producer: PlayStoryProducer = { schemaVersion: 1, kind: 'play_story_producer_attestation', actorId: actorId.toLowerCase(), receiptHash, attestation: 'operator_supplied_unverified' }
  try { await writeImmutable(path.join(directory, 'producer.json'), Buffer.from(`${JSON.stringify(producer, null, 2)}\n`)) }
  catch (error) { const raced = await producerAt(directory, receiptHash); if (raced) return raced; throw error }
  return producer
}
function reviewRecord(value: unknown, receiptHash: string, producer: PlayStoryProducer): PlayStoryReview {
  if (!exactKeys(value, ['receiptHash', 'model', 'checks', 'notes', 'schemaVersion', 'kind', 'actorId', 'producerId', 'reviewHash', 'state'])) throw new Error('검수 기록 형식이 잘못됐습니다.')
  const input = parseStoryReviewInput({ receiptHash: value.receiptHash, model: value.model, checks: value.checks, notes: value.notes })
  validateStoryReviewActor(value.actorId)
  if (input.receiptHash !== receiptHash || value.producerId !== producer.actorId || value.actorId.toLowerCase() === producer.actorId.toLowerCase() || value.schemaVersion !== 1 || value.kind !== 'play_story_content_review') throw new Error('독립 검수자·현재 자산 연결이 잘못됐습니다.')
  const state = Object.values(input.checks).includes('fail') ? 'changes_requested' : Object.values(input.checks).every(check => check === 'pass') ? 'approved_for_preview' : 'pending'
  const base = { ...input, schemaVersion: 1 as const, kind: 'play_story_content_review' as const, actorId: value.actorId.toLowerCase(), producerId: producer.actorId, state: state as PlayStoryReview['state'] }
  if (value.state !== state || value.reviewHash !== storyRequestHash(base) || canonicalStoryJson(value) !== canonicalStoryJson({ ...base, reviewHash: value.reviewHash })) throw new Error('검수 기록 무결성이 다릅니다.')
  return { ...base, reviewHash: value.reviewHash as string }
}
export async function readStoryReview(locator: PlayStoryAssetLocator, options: Options = {}) {
  const { directory, receipt } = await locateReceipt(locator, options)
  const receiptHash = storyRequestHash(receipt), producer = await producerAt(directory, receiptHash)
  const reviews: PlayStoryReview[] = []
  const reviewDirectory = path.join(directory, 'reviews')
  try {
    await directoryWithoutLinks(reviewDirectory, false)
    for (const name of (await readdir(reviewDirectory)).sort()) {
      if (!/^[a-f0-9]{64}\.json$/.test(name)) { if (/^\.asset-[a-f0-9-]+\.tmp$/.test(name)) continue; throw new Error('알 수 없는 검수 기록 파일입니다.') }
      const bytes = await existingBytes(path.join(reviewDirectory, name))
      if (!producer || !bytes || bytes.length > 40_000) throw new Error('검수 기록 연결이 잘못됐습니다.')
      const review = reviewRecord(JSON.parse(bytes.toString('utf8')), receiptHash, producer)
      if (`${review.reviewHash}.json` !== name) throw new Error('검수 기록 파일 해시가 다릅니다.')
      reviews.push(review)
    }
  } catch (error) { if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error }
  const gateState = !producer ? 'awaiting_producer' : reviews.some(review => review.state === 'changes_requested') ? 'changes_requested' : reviews.some(review => review.state === 'approved_for_preview') ? 'approved_for_preview' : 'pending'
  return { receipt, receiptHash, producer, reviews, gateState }
}
export async function submitStoryReview(locator: PlayStoryAssetLocator, value: unknown, options: Options & { actorId: string }) {
  validateStoryReviewActor(options.actorId)
  const input = parseStoryReviewInput(value), bundle = await readStoryReview(locator, options)
  if (input.receiptHash !== bundle.receiptHash) throw new Error('자산이 변경됐습니다. 현재 파일을 다시 검수하세요.')
  if (!bundle.producer) throw new Error('제작자 미확인 자료입니다. 실제 제작자가 로그인해 원본 파일을 입고해야 합니다.')
  const actorId = options.actorId.toLowerCase()
  if (actorId === bundle.producer.actorId.toLowerCase()) throw new Error('제작자와 다른 검수자가 필요합니다.')
  const state = Object.values(input.checks).includes('fail') ? 'changes_requested' : Object.values(input.checks).every(check => check === 'pass') ? 'approved_for_preview' : 'pending'
  const base = { ...input, schemaVersion: 1 as const, kind: 'play_story_content_review' as const, actorId, producerId: bundle.producer.actorId, state: state as PlayStoryReview['state'] }
  const review: PlayStoryReview = { ...base, reviewHash: storyRequestHash(base) }
  const { directory, receipt: currentReceipt } = await locateReceipt(locator, options)
  if (storyRequestHash(currentReceipt) !== input.receiptHash) throw new Error('자산이 변경됐습니다. 현재 파일을 다시 검수하세요.')
  const reviewDirectory = await directoryWithoutLinks(path.join(directory, 'reviews'))
  const file = path.join(reviewDirectory, `${review.reviewHash}.json`)
  const replayed = !!await existingBytes(file)
  await writeImmutable(file, Buffer.from(`${JSON.stringify(review, null, 2)}\n`))
  const current = await readStoryReview(locator, options)
  if (current.receiptHash !== input.receiptHash) throw new Error('자산이 변경됐습니다. 현재 파일을 다시 검수하세요.')
  return { review, replayed, gateState: current.gateState }
}

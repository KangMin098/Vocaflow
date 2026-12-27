// apps/web/src/lib/play-factory/__tests__/story-review.test.ts
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cp, mkdtemp, rm, writeFile, readFile, readdir, symlink } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
vi.mock('server-only', () => ({}))
import { readStoryReview, recordPlayStoryProducer, submitStoryReview, validateStoryReviewActor, type PlayStoryReviewInput } from '../story-review'
const producer = '11111111-1111-4111-8111-111111111111', reviewer = '22222222-2222-4222-8222-222222222222'
const locator = { id: 'pip-snack', revision: 2, briefHash: '5639f1b3c5ad7c01d767148ba3fbcca98229cd14ba109a5c12f4dbf3b8c0d171' }
const roots: string[] = []
afterEach(async () => { for (const root of roots.splice(0)) { if (!path.basename(root).startsWith('play-story-review-')) throw new Error('Unsafe temporary cleanup'); await rm(root, { recursive: true, force: true }) } })
async function setup() {
  const storageRoot = await mkdtemp(path.join(tmpdir(), 'play-story-review-')); roots.push(storageRoot)
  const relative = path.join(locator.id, 'r2', locator.briefHash), directory = path.join(storageRoot, relative)
  await cp(path.resolve('content/play-story-assets', relative), directory, { recursive: true })
  // 작업 폴더에 남은 실제 제작자 · 검수 기록(추적 안 됨)은 시험 사본에서 뺀다 — 저장소 고정 자료만 쓴다.
  await rm(path.join(directory, 'producer.json'), { force: true }); await rm(path.join(directory, 'reviews'), { recursive: true, force: true })
  return { storageRoot, directory }
}
async function input(storageRoot: string): Promise<PlayStoryReviewInput> {
  return { receiptHash: (await readStoryReview(locator, { storageRoot })).receiptHash, model: 'codex', checks: { word_picture: 'pass', character_style: 'pass', child_safety: 'pass', provenance: 'pass', pronunciation: 'pass' }, notes: 'Four scenes and every audio clip were independently checked against this exact revision.' }
}
describe('independent private story reviews', () => {
  it('keeps CLI producer unknown and refuses review before authenticated upload attestation', async () => {
    const { storageRoot } = await setup()
    expect((await readStoryReview(locator, { storageRoot })).producer).toBeNull()
    await expect(submitStoryReview(locator, await input(storageRoot), { storageRoot, actorId: reviewer })).rejects.toThrow('제작자 미확인')
  })
  it('binds the first authenticated producer, preserves it on another actor replay and keeps receipt unchanged', async () => {
    const { storageRoot, directory } = await setup(), before = await readFile(path.join(directory, 'receipt.json'))
    const first = await recordPlayStoryProducer(locator, producer, { storageRoot })
    expect(first.attestation).toBe('operator_supplied_unverified')
    expect(await recordPlayStoryProducer(locator, reviewer, { storageRoot })).toEqual(first)
    expect(await readFile(path.join(directory, 'receipt.json'))).toEqual(before)
  })
  it('refuses producer self-review even with uppercase actor identity', async () => {
    const { storageRoot } = await setup(); await recordPlayStoryProducer(locator, producer, { storageRoot })
    await expect(submitStoryReview(locator, await input(storageRoot), { storageRoot, actorId: producer.toUpperCase() })).rejects.toThrow('다른 검수자')
  })
  it.each(['unknown', 'fail', 'pass'] as const)('retains %s as pending, changes requested or preview approval only', async verdict => {
    const { storageRoot } = await setup(); await recordPlayStoryProducer(locator, producer, { storageRoot })
    const value = await input(storageRoot); value.checks.pronunciation = verdict
    const result = await submitStoryReview(locator, value, { storageRoot, actorId: reviewer })
    expect(result.review.state).toBe(verdict === 'unknown' ? 'pending' : verdict === 'fail' ? 'changes_requested' : 'approved_for_preview')
    expect(result.review.actorId).toBe(reviewer)
    expect((await readStoryReview(locator, { storageRoot })).receipt.state).toBe('awaiting_review')
    expect((await submitStoryReview(locator, value, { storageRoot, actorId: reviewer })).replayed).toBe(true)
  })
  it('appends different conclusions without overwriting rejected evidence', async () => {
    const { storageRoot, directory } = await setup(); await recordPlayStoryProducer(locator, producer, { storageRoot })
    const value = await input(storageRoot); value.checks.child_safety = 'fail'
    await submitStoryReview(locator, value, { storageRoot, actorId: reviewer })
    value.checks.child_safety = 'pass'
    const laterPass = await submitStoryReview(locator, value, { storageRoot, actorId: reviewer })
    expect(laterPass.review.state).toBe('approved_for_preview')
    expect(laterPass.gateState).toBe('changes_requested')
    expect((await readStoryReview(locator, { storageRoot })).reviews).toHaveLength(2)
    expect((await readStoryReview(locator, { storageRoot })).gateState).toBe('changes_requested')
    expect(await readdir(path.join(directory, 'reviews'))).toHaveLength(2)
  })
  it('rejects a stale receipt hash and spoofed client actor', async () => {
    const { storageRoot } = await setup(); await recordPlayStoryProducer(locator, producer, { storageRoot })
    const value = await input(storageRoot)
    await expect(submitStoryReview(locator, { ...value, receiptHash: 'f'.repeat(64) }, { storageRoot, actorId: reviewer })).rejects.toThrow('자산이 변경')
    await expect(submitStoryReview(locator, { ...value, actorId: reviewer }, { storageRoot, actorId: reviewer })).rejects.toThrow('다섯 판정')
  })
  it('rejects changed image bytes before serving review evidence', async () => {
    const { storageRoot, directory } = await setup(); await writeFile(path.join(directory, 'atlas.png'), Buffer.from('corrupt'))
    await expect(readStoryReview(locator, { storageRoot })).rejects.toThrow()
  })
  it('rejects array coercion for both model and verdict values', async () => {
    const { storageRoot } = await setup(); await recordPlayStoryProducer(locator, producer, { storageRoot })
    const value = await input(storageRoot)
    await expect(submitStoryReview(locator, { ...value, model: ['codex'] }, { storageRoot, actorId: reviewer })).rejects.toThrow()
    await expect(submitStoryReview(locator, { ...value, checks: { ...value.checks, pronunciation: ['fail'] } }, { storageRoot, actorId: reviewer })).rejects.toThrow()
  })
  it('rejects a junction replacing the private review directory', async () => {
    const { storageRoot, directory } = await setup(); await recordPlayStoryProducer(locator, producer, { storageRoot })
    await submitStoryReview(locator, await input(storageRoot), { storageRoot, actorId: reviewer })
    const reviewDirectory = path.join(directory, 'reviews'), target = path.join(storageRoot, 'outside')
    await cp(reviewDirectory, target, { recursive: true }); await rm(reviewDirectory, { recursive: true }); await symlink(target, reviewDirectory, 'junction')
    await expect(readStoryReview(locator, { storageRoot })).rejects.toThrow()
  })
  it('rejects a producer attestation for another receipt hash', async () => {
    const { storageRoot, directory } = await setup(), attestation = await recordPlayStoryProducer(locator, producer, { storageRoot })
    await writeFile(path.join(directory, 'producer.json'), JSON.stringify({ ...attestation, receiptHash: 'f'.repeat(64) }))
    await expect(readStoryReview(locator, { storageRoot })).rejects.toThrow('현재 자산')
  })
  it.each(['00000000-0000-0000-0000-000000000000', 'dev-admin', '', 'not-an-id'])('rejects non-authenticated identity %s', actor => { expect(() => validateStoryReviewActor(actor)).toThrow() })
})

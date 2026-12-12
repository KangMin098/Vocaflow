// apps/web/src/lib/play-factory/__tests__/story-publication.test.ts
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cp, mkdtemp, rm, writeFile, readFile, mkdir } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
vi.mock('server-only', () => ({}))
const safeGate = vi.hoisted(() => vi.fn(async () => ({})))
vi.mock('../server', () => ({ prepareStoryProductionRequest: safeGate }))
import { readStoryReview, recordPlayStoryProducer, submitStoryReview } from '../story-review'
import { readStoryPreview, saveStoryPreview } from '../story-preview'
import * as previewModule from '../story-preview'
import { listPublishedStories, parseStoryPublicationInput, publishStory, readPublishedStoryMedia, readStoryPublication, withdrawStory } from '../story-publication'
import { storyRequestHash } from '../story-request'
const producer = '11111111-1111-4111-8111-111111111111', reviewer = '22222222-2222-4222-8222-222222222222'
const locator = { id: 'pip-snack', revision: 2, briefHash: '5639f1b3c5ad7c01d767148ba3fbcca98229cd14ba109a5c12f4dbf3b8c0d171' }
const roots: string[] = []
beforeEach(() => { safeGate.mockReset(); safeGate.mockResolvedValue({}) })
afterEach(async () => { vi.restoreAllMocks(); for (const root of roots.splice(0)) { if (!path.basename(root).startsWith('play-story-publication-')) throw new Error('Unsafe cleanup'); await rm(root, { recursive: true, force: true }) } })
async function setup(approved = true) {
  const storageRoot = await mkdtemp(path.join(tmpdir(), 'play-story-publication-')); roots.push(storageRoot)
  const relative = path.join(locator.id, 'r2', locator.briefHash), directory = path.join(storageRoot, relative)
  await cp(path.resolve('content/play-story-assets', relative), directory, { recursive: true })
  await recordPlayStoryProducer(locator, producer, { storageRoot })
  const review = { receiptHash: (await readStoryReview(locator, { storageRoot })).receiptHash, model: 'codex', checks: { word_picture: 'pass', character_style: 'pass', child_safety: 'pass', provenance: 'pass', pronunciation: approved ? 'pass' : 'unknown' }, notes: 'Synthetic fixtures only; no review or publication of the real candidate.' }
  await submitStoryReview(locator, review, { storageRoot, actorId: reviewer })
  return { storageRoot, directory, review }
}
async function ready(storageRoot: string) {
  const current = await readStoryPreview(locator, { storageRoot }), scenes = current.receipt.request.scenes.map(scene => scene.id)
  const common = { receiptHash: current.receiptHash, reviewSetHash: current.reviewSetHash, engine: 'webkit', scenes, audio: [...scenes], repeat: true, returned: true, notes: 'Synthetic evidence for both pad orientations and all four scenes.' }
  const landscape = await saveStoryPreview(locator, { ...common, orientation: 'landscape', viewport: { width: 1194, height: 834 } }, { storageRoot, actorId: producer })
  const portrait = await saveStoryPreview(locator, { ...common, orientation: 'portrait', viewport: { width: 834, height: 1194 } }, { storageRoot, actorId: producer })
  return { receiptHash: current.receiptHash, reviewSetHash: current.reviewSetHash, previewHashes: { landscape: landscape.preview.previewHash, portrait: portrait.preview.previewHash } }
}
describe('private revision publication catalog', () => {
  it('starts empty without writing or adding the actual candidate', async () => {
    const { storageRoot } = await setup()
    expect(await listPublishedStories({ storageRoot })).toEqual({ stories: [], managedIds: [] })
    expect((await readStoryPublication(locator, { storageRoot })).publication).toBeNull()
  })
  it('publishes exact pins, sanitizes catalog, serves current bytes and replays with first actor', async () => {
    const { storageRoot, directory } = await setup(), input = await ready(storageRoot)
    const first = await publishStory(locator, input, { storageRoot, actorId: producer })
    expect(first.replayed).toBe(false)
    const second = await publishStory(locator, input, { storageRoot, actorId: reviewer })
    expect(second.replayed).toBe(true); expect(second.publication?.actorId).toBe(producer)
    const catalog = await listPublishedStories({ storageRoot })
    expect(catalog.managedIds).toEqual(['pip-snack']); expect(catalog.stories).toHaveLength(1)
    expect(catalog.stories[0]).not.toHaveProperty('actorId'); expect(catalog.stories[0]).not.toHaveProperty('request')
    expect((await readPublishedStoryMedia({ id: locator.id, revision: 2, publicationHash: first.publication!.publicationHash, file: 'image' }, { storageRoot })).bytes).toEqual(await readFile(path.join(directory, 'atlas.png')))
    expect(safeGate).toHaveBeenCalled()
  })
  it('rejects unknown pronunciation before publication', async () => {
    const { storageRoot } = await setup(false)
    await expect(publishStory(locator, { receiptHash: 'a'.repeat(64), reviewSetHash: 'b'.repeat(64), previewHashes: { landscape: 'c'.repeat(64), portrait: 'd'.repeat(64) } }, { storageRoot, actorId: producer })).rejects.toThrow('독립 내용')
    expect(await listPublishedStories({ storageRoot })).toEqual({ stories: [], managedIds: [] })
  })
  it('requires both current orientations and current hashes', async () => {
    const { storageRoot } = await setup(), input = await ready(storageRoot)
    for (const patch of [{ receiptHash: '0'.repeat(64) }, { reviewSetHash: '0'.repeat(64) }, { previewHashes: { ...input.previewHashes, portrait: input.previewHashes.landscape } }]) await expect(publishStory(locator, { ...input, ...patch }, { storageRoot, actorId: producer })).rejects.toThrow('다시 확인')
  })
  it('rechecks current V0 and safe status on publish and every catalog/media access', async () => {
    const { storageRoot } = await setup(), input = await ready(storageRoot)
    safeGate.mockRejectedValue(new Error('Unsafe current word'))
    await expect(publishStory(locator, input, { storageRoot, actorId: producer })).rejects.toThrow('Unsafe')
    safeGate.mockResolvedValue({})
    const published = await publishStory(locator, input, { storageRoot, actorId: producer })
    safeGate.mockRejectedValue(new Error('Unsafe current word'))
    expect(await listPublishedStories({ storageRoot })).toEqual({ stories: [], managedIds: ['pip-snack'] })
    await expect(readPublishedStoryMedia({ ...locator, publicationHash: published.publication!.publicationHash, file: 'image' }, { storageRoot })).rejects.toThrow()
  })
  it('withdraws without deletion, preserves first actor and blocks same-revision republication', async () => {
    const { storageRoot, directory } = await setup(), input = await ready(storageRoot), result = await publishStory(locator, input, { storageRoot, actorId: producer }), publicationHash = result.publication!.publicationHash
    const first = await withdrawStory(locator, { publicationHash, reason: 'Synthetic withdrawal evidence preserving all source assets.' }, { storageRoot, actorId: reviewer })
    const replay = await withdrawStory(locator, { publicationHash, reason: 'Another valid reason does not overwrite the first withdrawal.' }, { storageRoot, actorId: producer })
    expect(replay.replayed).toBe(true); expect(replay.withdrawal).toEqual(first.withdrawal)
    expect(await readFile(path.join(directory, 'receipt.json'))).toBeTruthy()
    expect(await listPublishedStories({ storageRoot })).toEqual({ stories: [], managedIds: ['pip-snack'] })
    await expect(publishStory(locator, input, { storageRoot, actorId: producer })).rejects.toThrow('철회')
    await expect(readPublishedStoryMedia({ ...locator, publicationHash, file: 'scene-1' }, { storageRoot })).rejects.toThrow('현재 발행')
  })
  it('omits altered current bytes but preserves shadow identity', async () => {
    const { storageRoot, directory } = await setup(), input = await ready(storageRoot)
    const published = await publishStory(locator, input, { storageRoot, actorId: producer })
    await writeFile(path.join(directory, 'scene-1.wav'), 'corrupt')
    expect(await listPublishedStories({ storageRoot })).toEqual({ stories: [], managedIds: ['pip-snack'] })
    const status = await readStoryPublication(locator, { storageRoot })
    expect(status.gateError).toBeTruthy(); expect(status.publication).toEqual(published.publication)
    expect((await withdrawStory(locator, { publicationHash: published.publication!.publicationHash, reason: 'The current bytes are damaged; preserve and withdraw this revision.' }, { storageRoot, actorId: reviewer })).withdrawal).toBeTruthy()
  })
  it('never falls back to a prior revision after the highest publication is withdrawn', async () => {
    const { storageRoot } = await setup(), input = await ready(storageRoot)
    const current = (await publishStory(locator, input, { storageRoot, actorId: producer })).publication!
    const { publicationHash, ...base } = current
    const previousBase = { ...base, revision: 1 }, previous = { ...previousBase, publicationHash: storyRequestHash(previousBase) }
    await writeFile(path.join(storageRoot, 'publications', locator.id, 'r1.json'), JSON.stringify(previous))
    await withdrawStory(locator, { publicationHash, reason: 'Withdraw the newest revision without reviving any older publication.' }, { storageRoot, actorId: reviewer })
    expect(await listPublishedStories({ storageRoot })).toEqual({ stories: [], managedIds: ['pip-snack'] })
    await expect(readPublishedStoryMedia({ id: locator.id, revision: 1, publicationHash: previous.publicationHash, file: 'image' }, { storageRoot })).rejects.toThrow('현재 발행')
  })
  it.each(['null', 'false', '0'])('does not resurrect a publication with a corrupted %s withdrawal', async tombstone => {
    const { storageRoot } = await setup(), input = await ready(storageRoot)
    const published = await publishStory(locator, input, { storageRoot, actorId: producer }), publicationHash = published.publication!.publicationHash
    await withdrawStory(locator, { publicationHash, reason: 'Synthetic withdrawal evidence must never be replaced by absence.' }, { storageRoot, actorId: reviewer })
    await writeFile(path.join(storageRoot, 'withdrawals', `${publicationHash}.json`), tombstone)
    expect(await listPublishedStories({ storageRoot })).toEqual({ stories: [], managedIds: ['pip-snack'] })
    await expect(readPublishedStoryMedia({ ...locator, publicationHash, file: 'image' }, { storageRoot })).rejects.toThrow()
    await expect(publishStory(locator, input, { storageRoot, actorId: producer })).rejects.toThrow()
  })
  it('invalidates publication when new review evidence changes the pinned set', async () => {
    const { storageRoot, review } = await setup(), input = await ready(storageRoot)
    await publishStory(locator, input, { storageRoot, actorId: producer })
    await submitStoryReview(locator, { ...review, notes: `${review.notes} Additional evidence.` }, { storageRoot, actorId: reviewer })
    expect(await listPublishedStories({ storageRoot })).toEqual({ stories: [], managedIds: ['pip-snack'] })
  })
  it.each([false, true])('rejects final-snapshot review races for replay=%s', async replay => {
    const { storageRoot, review } = await setup(), input = await ready(storageRoot)
    if (replay) await publishStory(locator, input, { storageRoot, actorId: producer })
    const original = previewModule.readStoryPreview
    let calls = 0
    vi.spyOn(previewModule, 'readStoryPreview').mockImplementation(async (...args) => {
      if (++calls === (replay ? 3 : 4)) await submitStoryReview(locator, { ...review, notes: `${review.notes} Concurrent final snapshot update.` }, { storageRoot, actorId: reviewer })
      return original(...args)
    })
    await expect(publishStory(locator, input, { storageRoot, actorId: producer })).rejects.toThrow('다시 확인')
    expect(calls).toBe(replay ? 3 : 4)
  })
  it('serializes concurrent identical publication attempts without changing first record', async () => {
    const { storageRoot } = await setup(), input = await ready(storageRoot)
    const results = await Promise.all([producer, reviewer].map(actorId => publishStory(locator, input, { storageRoot, actorId })))
    expect(results[0].publication).toEqual(results[1].publication)
    expect((await listPublishedStories({ storageRoot })).stories).toHaveLength(1)
  })
  it('rejects a different same revision instead of overwriting', async () => {
    const { storageRoot } = await setup(), input = await ready(storageRoot)
    await publishStory(locator, input, { storageRoot, actorId: producer })
    await expect(publishStory({ ...locator, briefHash: '0'.repeat(64) }, input, { storageRoot, actorId: producer })).rejects.toThrow()
  })
  it('fails closed on catalog corruption rather than restoring legacy stories', async () => {
    const { storageRoot } = await setup(), input = await ready(storageRoot)
    await publishStory(locator, input, { storageRoot, actorId: producer })
    await writeFile(path.join(storageRoot, 'publications', locator.id, 'r3.json'), '{}')
    await expect(listPublishedStories({ storageRoot })).rejects.toThrow('형식')
  })
  it('blocks unknown catalog paths and forged publication records', async () => {
    const { storageRoot } = await setup()
    await mkdir(path.join(storageRoot, 'publications', 'unknown_name'), { recursive: true })
    await expect(listPublishedStories({ storageRoot })).rejects.toThrow('주소')
  })
  it.each([{}, { receiptHash: 'bad' }, { receiptHash: 'a'.repeat(64), reviewSetHash: 'b'.repeat(64), previewHashes: { landscape: 'c'.repeat(64), portrait: 'd'.repeat(64) }, actorId: producer }])('rejects malformed caller pins %j', value => { expect(() => parseStoryPublicationInput(value)).toThrow() })
  it('requires authenticated actors for both mutations', async () => {
    await expect(publishStory(locator, {}, { actorId: 'anonymous' })).rejects.toThrow('로그인')
    await expect(withdrawStory(locator, {}, { actorId: 'anonymous' })).rejects.toThrow('로그인')
  })
})

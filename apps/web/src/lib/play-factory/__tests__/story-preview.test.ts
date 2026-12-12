// apps/web/src/lib/play-factory/__tests__/story-preview.test.ts
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cp, mkdtemp, rm, writeFile, readFile, readdir } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
vi.mock('server-only', () => ({}))
import { readStoryReview, recordPlayStoryProducer, submitStoryReview } from '../story-review'
import { parseStoryPreviewInput, readStoryPreview, saveStoryPreview } from '../story-preview'
const producer = '11111111-1111-4111-8111-111111111111', reviewer = '22222222-2222-4222-8222-222222222222'
const locator = { id: 'pip-snack', revision: 2, briefHash: '5639f1b3c5ad7c01d767148ba3fbcca98229cd14ba109a5c12f4dbf3b8c0d171' }
const roots: string[] = []
afterEach(async () => { for (const root of roots.splice(0)) { if (!path.basename(root).startsWith('play-story-preview-')) throw new Error('Unsafe temporary cleanup'); await rm(root, { recursive: true, force: true }) } })
async function setup(approved = true) {
  const storageRoot = await mkdtemp(path.join(tmpdir(), 'play-story-preview-')); roots.push(storageRoot)
  const relative = path.join(locator.id, 'r2', locator.briefHash), directory = path.join(storageRoot, relative)
  await cp(path.resolve('content/play-story-assets', relative), directory, { recursive: true })
  await recordPlayStoryProducer(locator, producer, { storageRoot })
  const review = { receiptHash: (await readStoryReview(locator, { storageRoot })).receiptHash, model: 'codex', checks: { word_picture: 'pass', character_style: 'pass', child_safety: 'pass', provenance: 'pass', pronunciation: approved ? 'pass' : 'unknown' }, notes: 'Synthetic review fixture only, never approval of the real candidate.' }
  await submitStoryReview(locator, review, { storageRoot, actorId: reviewer })
  return { storageRoot, directory, review }
}
async function input(storageRoot: string) {
  const bundle = await readStoryPreview(locator, { storageRoot }), scenes = bundle.receipt.request.scenes.map(scene => scene.id)
  return { receiptHash: bundle.receiptHash, reviewSetHash: bundle.reviewSetHash, orientation: 'landscape' as const, engine: 'webkit' as const, viewport: { width: 1194, height: 834 }, scenes, audio: [...scenes], repeat: true as const, returned: true as const, notes: 'Operator fixture attests four scenes, all audio, repeat and return.' }
}
describe('private pad preview attestations', () => {
  it('refuses unknown pronunciation and does not create previews', async () => {
    const { storageRoot, directory } = await setup(false)
    await expect(readStoryPreview(locator, { storageRoot })).rejects.toThrow('독립 내용')
    expect(await readdir(directory)).not.toContain('previews')
  })
  it('saves both orientations without publishing and replays identical attestations', async () => {
    const { storageRoot, directory } = await setup(), before = await readFile(path.join(directory, 'receipt.json')), value = await input(storageRoot)
    const first = await saveStoryPreview(locator, value, { storageRoot, actorId: producer })
    expect(first.orientations).toEqual({ landscape: true, portrait: false })
    expect(first.preview.attestation).toBe('operator_supplied_unverified')
    expect(first.preview.actorId).toBe(producer)
    expect((await saveStoryPreview(locator, value, { storageRoot, actorId: producer })).replayed).toBe(true)
    const second = await saveStoryPreview(locator, { ...value, orientation: 'portrait', viewport: { width: 834, height: 1194 } }, { storageRoot, actorId: reviewer })
    expect(second.orientations).toEqual({ landscape: true, portrait: true })
    expect(await readFile(path.join(directory, 'receipt.json'))).toEqual(before)
  })
  it('preserves old records but invalidates orientation checks on an additional review', async () => {
    const { storageRoot, directory, review } = await setup(), value = await input(storageRoot)
    await saveStoryPreview(locator, value, { storageRoot, actorId: producer })
    await submitStoryReview(locator, { ...review, notes: `${review.notes} Additional independent evidence.` }, { storageRoot, actorId: reviewer })
    const latest = await readStoryPreview(locator, { storageRoot })
    expect(latest.reviewSetHash).not.toBe(value.reviewSetHash)
    expect(latest.previews).toHaveLength(0)
    expect(latest.orientations).toEqual({ landscape: false, portrait: false })
    expect(await readdir(path.join(directory, 'previews'))).toHaveLength(1)
    await expect(saveStoryPreview(locator, value, { storageRoot, actorId: producer })).rejects.toThrow('변경')
  })
  it('refuses changed bytes before returning stored checks', async () => {
    const { storageRoot, directory } = await setup()
    await saveStoryPreview(locator, await input(storageRoot), { storageRoot, actorId: producer })
    await writeFile(path.join(directory, 'scene-1.wav'), Buffer.from('corrupt'))
    await expect(readStoryPreview(locator, { storageRoot })).rejects.toThrow()
  })
  it('blocks existing preview checks when a later review requests changes', async () => {
    const { storageRoot, review } = await setup()
    await saveStoryPreview(locator, await input(storageRoot), { storageRoot, actorId: producer })
    await submitStoryReview(locator, { ...review, checks: { ...review.checks, child_safety: 'fail' } }, { storageRoot, actorId: reviewer })
    await expect(readStoryPreview(locator, { storageRoot })).rejects.toThrow('독립 내용')
  })
  it('rejects a forged stored hash', async () => {
    const { storageRoot, directory } = await setup()
    const saved = await saveStoryPreview(locator, await input(storageRoot), { storageRoot, actorId: producer })
    await writeFile(path.join(directory, 'previews', `${saved.preview.previewHash}.json`), JSON.stringify({ ...saved.preview, actorId: reviewer }))
    await expect(readStoryPreview(locator, { storageRoot })).rejects.toThrow('무결성')
  })
  it.each([
    { engine: 'chromium' }, { orientation: ['landscape'] }, { viewport: { width: 834, height: 1194 } }, { viewport: { width: 834, height: 834 } }, { viewport: { width: 599, height: 834 } }, { viewport: { width: 1194.5, height: 834 } }, { viewport: { width: 1194, height: 834, extra: true } }, { repeat: false }, { returned: false }, { notes: 'short' }, { actorId: producer }, { scenes: [] }, { audio: [] }, { receiptHash: 'bad' },
  ])('rejects invalid operator evidence %j', async patch => {
    const scenes = [1, 2, 3, 4].map(index => `scene-${index}`)
    const value = { receiptHash: 'a'.repeat(64), reviewSetHash: 'b'.repeat(64), orientation: 'landscape', engine: 'webkit', viewport: { width: 1194, height: 834 }, scenes, audio: [...scenes], repeat: true, returned: true, notes: 'Four scenes and clips, replay and return were checked.', ...patch }
    expect(() => parseStoryPreviewInput(value, scenes)).toThrow()
  })
  it('rejects an unauthenticated actor before storage', async () => {
    await expect(saveStoryPreview(locator, {}, { actorId: 'dev-admin' })).rejects.toThrow()
  })
})

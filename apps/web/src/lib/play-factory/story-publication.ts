// apps/web/src/lib/play-factory/story-publication.ts
import 'server-only'
import path from 'node:path'
import { readdir } from 'node:fs/promises'
import { directoryWithoutLinks, existingBytes, readPlayStoryAssetFile, writeImmutable, type PlayStoryAssetLocator } from './story-assets'
import { canonicalStoryJson, storyRequestHash } from './story-request'
import { readStoryPreview } from './story-preview'
import { validateStoryReviewActor } from './story-review'
import { prepareStoryProductionRequest } from './server'

type Options = { storageRoot?: string }
export interface StoryPublicationInput { receiptHash: string; reviewSetHash: string; previewHashes: { landscape: string; portrait: string } }
export interface PlayStoryPublication extends StoryPublicationInput, PlayStoryAssetLocator { schemaVersion: 1; kind: 'play_story_publication'; actorId: string; publicationHash: string }
export interface PlayStoryWithdrawal { schemaVersion: 1; kind: 'play_story_withdrawal'; publicationHash: string; actorId: string; reason: string; withdrawalHash: string }
export interface PublishedStory { id: string; revision: number; publicationHash: string; briefHash: string; title: string; scenes: { id: string; x: number; y: number; description: string; caption: string; words: string[] }[] }
const hash = (value: unknown): value is string => typeof value === 'string' && /^[a-f0-9]{64}$/.test(value)
const exact = (value: unknown, keys: string[]): value is Record<string, unknown> => !!value && typeof value === 'object' && !Array.isArray(value) && Object.keys(value).length === keys.length && Object.keys(value).every(key => keys.includes(key))
const rootAt = (options: Options) => path.resolve(options.storageRoot ?? path.join(process.cwd(), 'content/play-story-assets'))
function validLocator(value: PlayStoryAssetLocator) {
  if (!/^[a-z][a-z0-9-]{1,79}$/.test(value.id) || !Number.isInteger(value.revision) || value.revision < 1 || value.revision > 9999 || !hash(value.briefHash)) throw new Error('이야기 개정 주소가 잘못됐습니다.')
}
export function parseStoryPublicationInput(value: unknown): StoryPublicationInput {
  if (!exact(value, ['receiptHash', 'reviewSetHash', 'previewHashes']) || !hash(value.receiptHash) || !hash(value.reviewSetHash) || !exact(value.previewHashes, ['landscape', 'portrait']) || !hash(value.previewHashes.landscape) || !hash(value.previewHashes.portrait)) throw new Error('현재 자료·검수·두 방향 미리보기 해시가 필요합니다.')
  return { receiptHash: value.receiptHash, reviewSetHash: value.reviewSetHash, previewHashes: { landscape: value.previewHashes.landscape, portrait: value.previewHashes.portrait } }
}
const absent = Symbol('missing-record')
async function jsonAt(file: string, limit = 16000): Promise<unknown | typeof absent> {
  const bytes = await existingBytes(file)
  if (!bytes) return absent
  if (bytes.length > limit) throw new Error('발행 기록 크기가 잘못됐습니다.')
  return JSON.parse(bytes.toString('utf8'))
}
async function publicationAt(locator: PlayStoryAssetLocator, options: Options): Promise<PlayStoryPublication | null> {
  validLocator(locator)
  const directory = path.join(rootAt(options), 'publications', locator.id)
  try { await directoryWithoutLinks(directory, false) } catch (error) { if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null; throw error }
  const value = await jsonAt(path.join(directory, `r${locator.revision}.json`))
  if (value === absent) return null
  if (!exact(value, ['schemaVersion', 'kind', 'id', 'revision', 'briefHash', 'receiptHash', 'reviewSetHash', 'previewHashes', 'actorId', 'publicationHash'])) throw new Error('발행 기록 형식이 잘못됐습니다.')
  const input = parseStoryPublicationInput({ receiptHash: value.receiptHash, reviewSetHash: value.reviewSetHash, previewHashes: value.previewHashes })
  validateStoryReviewActor(value.actorId)
  const base = { ...input, id: value.id, revision: value.revision, briefHash: value.briefHash, schemaVersion: 1 as const, kind: 'play_story_publication' as const, actorId: value.actorId.toLowerCase() }
  if (value.id !== locator.id || value.revision !== locator.revision || !hash(value.briefHash) || value.schemaVersion !== 1 || value.kind !== base.kind || value.publicationHash !== storyRequestHash(base) || canonicalStoryJson(value) !== canonicalStoryJson({ ...base, publicationHash: value.publicationHash })) throw new Error('발행 기록 무결성이 다릅니다.')
  return { ...base, id: value.id as string, revision: value.revision as number, briefHash: value.briefHash as string, publicationHash: value.publicationHash as string }
}
async function withdrawalAt(publicationHash: string, options: Options): Promise<PlayStoryWithdrawal | null> {
  const directory = path.join(rootAt(options), 'withdrawals')
  try { await directoryWithoutLinks(directory, false) } catch (error) { if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null; throw error }
  const value = await jsonAt(path.join(directory, `${publicationHash}.json`))
  if (value === absent) return null
  if (!exact(value, ['schemaVersion', 'kind', 'publicationHash', 'actorId', 'reason', 'withdrawalHash'])) throw new Error('철회 기록 형식이 잘못됐습니다.')
  validateStoryReviewActor(value.actorId)
  const reason = parseReason(value.reason), base = { schemaVersion: 1 as const, kind: 'play_story_withdrawal' as const, publicationHash, actorId: value.actorId.toLowerCase(), reason }
  if (value.schemaVersion !== 1 || value.kind !== base.kind || value.publicationHash !== publicationHash || value.withdrawalHash !== storyRequestHash(base) || canonicalStoryJson(value) !== canonicalStoryJson({ ...base, withdrawalHash: value.withdrawalHash })) throw new Error('철회 기록 무결성이 다릅니다.')
  return { ...base, withdrawalHash: value.withdrawalHash as string }
}
function parseReason(value: unknown): string {
  if (typeof value !== 'string' || value.trim().length < 20 || value.length > 2000 || /[\x00-\x08\x0b\x0c\x0e-\x1f]/.test(value)) throw new Error('철회 근거를 20~2000자로 적어 주세요.')
  return value.trim()
}
async function gate(locator: PlayStoryAssetLocator, input: StoryPublicationInput, options: Options) {
  const preview = await readStoryPreview(locator, options)
  assertPins(preview, input)
  await prepareStoryProductionRequest(preview.receipt.request.brief)
  return preview
}
function assertPins(snapshot: { receiptHash: string; reviewSetHash: string; previews: { orientation: string; previewHash: string }[] }, input: StoryPublicationInput) {
  if (snapshot.receiptHash !== input.receiptHash || snapshot.reviewSetHash !== input.reviewSetHash || !(['landscape', 'portrait'] as const).every(orientation => snapshot.previews.some(item => item.orientation === orientation && item.previewHash === input.previewHashes[orientation]))) throw new Error('현재 자료·검수·두 방향 미리보기를 다시 확인하세요.')
}
export async function readStoryPublication(locator: PlayStoryAssetLocator, options: Options = {}) {
  const publication = await publicationAt(locator, options)
  if (publication && publication.briefHash !== locator.briefHash) throw new Error('이 개정은 다른 자료로 발행됐습니다.')
  const withdrawal = publication ? await withdrawalAt(publication.publicationHash, options) : null
  try {
    const preview = await readStoryPreview(locator, options)
    return { ...preview, publication, withdrawal: publication ? await withdrawalAt(publication.publicationHash, options) : null, gateError: null }
  } catch (error) {
    return { publication, withdrawal, gateError: error instanceof Error ? error.message : '현재 이야기 자료를 다시 확인하세요.', receiptHash: '', reviewSetHash: '', previews: [], orientations: { landscape: false, portrait: false } }
  }
}
export async function publishStory(locator: PlayStoryAssetLocator, value: unknown, options: Options & { actorId: string }) {
  validateStoryReviewActor(options.actorId); validLocator(locator)
  const input = parseStoryPublicationInput(value)
  await gate(locator, input, options)
  const existing = await publicationAt(locator, options)
  if (existing) {
    if (existing.briefHash !== locator.briefHash || canonicalStoryJson(parseStoryPublicationInput({ receiptHash: existing.receiptHash, reviewSetHash: existing.reviewSetHash, previewHashes: existing.previewHashes })) !== canonicalStoryJson(input)) throw new Error('기존 발행과 다릅니다. 새 개정을 만드세요.')
    if (await withdrawalAt(existing.publicationHash, options)) throw new Error('철회된 개정입니다. 새 개정을 만드세요.')
    await gate(locator, input, options)
    const result = await readStoryPublication(locator, options)
    if (result.gateError) throw new Error(result.gateError)
    assertPins(result, input)
    if (result.withdrawal) throw new Error('발행 중 철회됐습니다.')
    return { ...result, replayed: true }
  }
  const base = { ...input, ...locator, schemaVersion: 1 as const, kind: 'play_story_publication' as const, actorId: options.actorId.toLowerCase() }, publication = { ...base, publicationHash: storyRequestHash(base) }
  const directory = await directoryWithoutLinks(path.join(rootAt(options), 'publications', locator.id))
  await gate(locator, input, options)
  try { await writeImmutable(path.join(directory, `r${locator.revision}.json`), Buffer.from(`${JSON.stringify(publication, null, 2)}\n`)) }
  catch (error) {
    const raced = await publicationAt(locator, options)
    if (!raced || raced.briefHash !== locator.briefHash || canonicalStoryJson({ receiptHash: raced.receiptHash, reviewSetHash: raced.reviewSetHash, previewHashes: raced.previewHashes }) !== canonicalStoryJson(input)) throw error
  }
  await gate(locator, input, options)
  const result = await readStoryPublication(locator, options)
  if (result.gateError) throw new Error(result.gateError)
  assertPins(result, input)
  if (result.withdrawal) throw new Error('발행 중 철회됐습니다.')
  return { ...result, replayed: result.publication?.publicationHash !== publication.publicationHash }
}
export async function withdrawStory(locator: PlayStoryAssetLocator, value: unknown, options: Options & { actorId: string }) {
  validateStoryReviewActor(options.actorId)
  if (!exact(value, ['publicationHash', 'reason']) || !hash(value.publicationHash)) throw new Error('현재 발행 해시와 철회 근거가 필요합니다.')
  const reason = parseReason(value.reason), publication = await publicationAt(locator, options)
  if (!publication || publication.briefHash !== locator.briefHash || publication.publicationHash !== value.publicationHash) throw new Error('현재 발행 기록과 다릅니다.')
  const existing = await withdrawalAt(publication.publicationHash, options)
  if (existing) return { publication, withdrawal: existing, replayed: true }
  const base = { schemaVersion: 1 as const, kind: 'play_story_withdrawal' as const, publicationHash: publication.publicationHash, actorId: options.actorId.toLowerCase(), reason }, withdrawal = { ...base, withdrawalHash: storyRequestHash(base) }
  const directory = await directoryWithoutLinks(path.join(rootAt(options), 'withdrawals'))
  try { await writeImmutable(path.join(directory, `${publication.publicationHash}.json`), Buffer.from(`${JSON.stringify(withdrawal, null, 2)}\n`)) }
  catch (error) { if (!await withdrawalAt(publication.publicationHash, options)) throw error }
  return { publication, withdrawal: (await withdrawalAt(publication.publicationHash, options))!, replayed: false }
}
/** Index structure is strict; invalid current content is omitted while its identity still shadows older material. */
async function catalog(options: Options) {
  const directory = path.join(rootAt(options), 'publications'), result: PlayStoryPublication[] = []
  try { await directoryWithoutLinks(directory, false) } catch (error) { if ((error as NodeJS.ErrnoException).code === 'ENOENT') return result; throw error }
  const ids = await readdir(directory)
  if (ids.length > 5000) throw new Error('발행 목록 한도를 넘었습니다.')
  for (const id of ids.sort()) {
    if (!/^[a-z][a-z0-9-]{1,79}$/.test(id)) throw new Error('발행 목록 주소가 잘못됐습니다.')
    const folder = await directoryWithoutLinks(path.join(directory, id), false), names = await readdir(folder)
    if (names.length > 10000) throw new Error('발행 개정 한도를 넘었습니다.')
    const revisions: number[] = []
    for (const name of names) { if (/^\.asset-[a-f0-9-]+\.tmp$/.test(name)) continue; if (!/^r[1-9][0-9]{0,3}\.json$/.test(name)) throw new Error('발행 개정 파일이 잘못됐습니다.'); revisions.push(Number(name.slice(1, -5))) }
    if (!revisions.length) continue
    // Validate every index record, never silently ignore a damaged newer entry.
    let latest: PlayStoryPublication | null = null
    for (const revision of revisions) {
      const record = await publicationAt({ id, revision, briefHash: '0'.repeat(64) }, options)
      if (!record) throw new Error('발행 기록이 사라졌습니다.')
      if (!latest || revision > latest.revision) latest = record
    }
    if (latest) result.push(latest)
  }
  return result
}
async function active(publication: PlayStoryPublication, options: Options) {
  if (await withdrawalAt(publication.publicationHash, options)) return null
  const preview = await gate(publication, publication, options)
  if (await withdrawalAt(publication.publicationHash, options)) return null
  return preview
}
export async function listPublishedStories(options: Options = {}): Promise<{ stories: PublishedStory[]; managedIds: string[] }> {
  const records = await catalog(options), stories: PublishedStory[] = []
  for (const record of records) {
    try {
      const preview = await active(record, options)
      if (preview) stories.push({ id: record.id, revision: record.revision, publicationHash: record.publicationHash, briefHash: record.briefHash, title: preview.receipt.request.brief.title, scenes: preview.receipt.request.scenes.map(scene => ({ id: scene.id, x: scene.x, y: scene.y, description: scene.description, caption: scene.caption, words: [...scene.words] })) })
    } catch { /* Preserve managedIds: unavailable current content must never resurrect an older revision. */ }
  }
  return { stories, managedIds: records.map(record => record.id) }
}
export async function readPublishedStoryMedia(input: { id: string; revision: number; publicationHash: string; file: 'image' | 'scene-1' | 'scene-2' | 'scene-3' | 'scene-4' }, options: Options = {}) {
  if (!hash(input.publicationHash) || !['image', 'scene-1', 'scene-2', 'scene-3', 'scene-4'].includes(input.file)) throw new Error('발행 자료 주소가 잘못됐습니다.')
  const publication = (await catalog(options)).find(item => item.id === input.id && item.revision === input.revision && item.publicationHash === input.publicationHash)
  if (!publication || !await active(publication, options)) throw new Error('현재 발행된 이야기만 볼 수 있습니다.')
  const result = await readPlayStoryAssetFile({ id: publication.id, revision: publication.revision, briefHash: publication.briefHash, file: input.file }, options)
  if (!await active(publication, options)) throw new Error('자료가 철회됐습니다.')
  const latest = (await catalog(options)).find(item => item.id === input.id)
  if (latest?.publicationHash !== publication.publicationHash) throw new Error('발행 개정이 변경됐습니다.')
  return result
}

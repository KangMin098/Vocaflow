// apps/web/src/lib/play-factory/story-preview.ts
import 'server-only'
import path from 'node:path'
import { readdir } from 'node:fs/promises'
import { directoryWithoutLinks, existingBytes, locateReceipt, writeImmutable, type PlayStoryAssetLocator } from './story-assets'
import { canonicalStoryJson, storyRequestHash } from './story-request'
import { readStoryReview, validateStoryReviewActor } from './story-review'

export interface PlayStoryPreviewInput {
  receiptHash: string; reviewSetHash: string; orientation: 'landscape' | 'portrait'; engine: 'webkit'
  viewport: { width: number; height: number }; scenes: string[]; audio: string[]; repeat: true; returned: true; notes: string
}
export interface PlayStoryPreview extends PlayStoryPreviewInput {
  schemaVersion: 1; kind: 'play_story_pad_preview'; actorId: string; attestation: 'operator_supplied_unverified'; previewHash: string
}
type Options = { storageRoot?: string }
const inputKeys = ['receiptHash', 'reviewSetHash', 'orientation', 'engine', 'viewport', 'scenes', 'audio', 'repeat', 'returned', 'notes']
function exact(value: unknown, keys: string[]): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value) && Object.keys(value).length === keys.length && Object.keys(value).every(key => keys.includes(key))
}
export function parseStoryPreviewInput(value: unknown, sceneIds: string[]): PlayStoryPreviewInput {
  const hash = (item: unknown) => typeof item === 'string' && /^[a-f0-9]{64}$/.test(item)
  const ids = (item: unknown) => Array.isArray(item) && item.length === 4 && sceneIds.length === 4 && item.every((id, index) => id === sceneIds[index]) && Object.keys(item).length === 4
  if (!exact(value, inputKeys) || !hash(value.receiptHash) || !hash(value.reviewSetHash) || !['landscape', 'portrait'].includes(String(value.orientation)) || typeof value.orientation !== 'string' || value.engine !== 'webkit' || !exact(value.viewport, ['width', 'height']) || !['width', 'height'].every(key => Number.isInteger(value.viewport && (value.viewport as Record<string, unknown>)[key]) && Number((value.viewport as Record<string, unknown>)[key]) >= 600 && Number((value.viewport as Record<string, unknown>)[key]) <= 3000) || !ids(value.scenes) || !ids(value.audio) || value.repeat !== true || value.returned !== true || typeof value.notes !== 'string' || value.notes.trim().length < 20 || value.notes.length > 2000 || /[\x00-\x08\x0b\x0c\x0e-\x1f]/.test(value.notes)) throw new Error('현재 자료·WebKit 방향·네 장면과 음원·반복·복귀·20~2000자 근거를 확인하세요.')
  const width = value.viewport.width as number, height = value.viewport.height as number
  if (width === height || (value.orientation === 'landscape') !== (width > height)) throw new Error('화면 크기와 방향이 다릅니다.')
  return { receiptHash: value.receiptHash as string, reviewSetHash: value.reviewSetHash as string, orientation: value.orientation as PlayStoryPreviewInput['orientation'], engine: 'webkit', viewport: { width, height }, scenes: [...value.scenes as string[]], audio: [...value.audio as string[]], repeat: true, returned: true, notes: value.notes.trim() }
}
async function gate(locator: PlayStoryAssetLocator, options: Options) {
  const current = await readStoryReview(locator, options)
  if (!current.producer || current.gateState !== 'approved_for_preview') throw new Error('독립 내용·발음 검수를 통과해야 패드 미리보기를 시작할 수 있습니다.')
  return { ...current, reviewSetHash: storyRequestHash(current.reviews.map(review => review.reviewHash).sort()) }
}
export async function readStoryPreview(locator: PlayStoryAssetLocator, options: Options = {}) {
  const current = await gate(locator, options)
  const { directory } = await locateReceipt(locator, options)
  const previews: PlayStoryPreview[] = [], previewDirectory = path.join(directory, 'previews')
  try {
    await directoryWithoutLinks(previewDirectory, false)
    for (const name of (await readdir(previewDirectory)).sort()) {
      if (/^\.asset-[a-f0-9-]+\.tmp$/.test(name)) continue
      if (!/^[a-f0-9]{64}\.json$/.test(name)) throw new Error('알 수 없는 미리보기 기록입니다.')
      const bytes = await existingBytes(path.join(previewDirectory, name))
      if (!bytes || bytes.length > 16_000) throw new Error('미리보기 기록 크기가 잘못되었습니다.')
      const value: unknown = JSON.parse(bytes.toString('utf8'))
      if (!exact(value, [...inputKeys, 'schemaVersion', 'kind', 'actorId', 'attestation', 'previewHash'])) throw new Error('미리보기 기록 형식이 잘못되었습니다.')
      const input = parseStoryPreviewInput(Object.fromEntries(inputKeys.map(key => [key, value[key]])), current.receipt.request.scenes.map(scene => scene.id))
      validateStoryReviewActor(value.actorId)
      const base = { ...input, schemaVersion: 1 as const, kind: 'play_story_pad_preview' as const, actorId: value.actorId.toLowerCase(), attestation: 'operator_supplied_unverified' as const }
      const previewHash = storyRequestHash(base)
      if (value.schemaVersion !== 1 || value.kind !== base.kind || value.attestation !== base.attestation || input.receiptHash !== current.receiptHash || value.previewHash !== previewHash || name !== `${previewHash}.json` || canonicalStoryJson(value) !== canonicalStoryJson({ ...base, previewHash })) throw new Error('미리보기 기록 무결성이 다릅니다.')
      if (input.reviewSetHash === current.reviewSetHash) previews.push({ ...base, previewHash })
    }
  } catch (error) { if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error }
  const latest = await gate(locator, options)
  if (latest.receiptHash !== current.receiptHash || latest.reviewSetHash !== current.reviewSetHash) throw new Error('검수 자료가 변경되었습니다. 다시 여세요.')
  return { receipt: current.receipt, receiptHash: current.receiptHash, reviewSetHash: current.reviewSetHash, previews, orientations: { landscape: previews.some(item => item.orientation === 'landscape'), portrait: previews.some(item => item.orientation === 'portrait') } }
}
export async function saveStoryPreview(locator: PlayStoryAssetLocator, value: unknown, options: Options & { actorId: string }) {
  validateStoryReviewActor(options.actorId)
  const current = await readStoryPreview(locator, options)
  const input = parseStoryPreviewInput(value, current.receipt.request.scenes.map(scene => scene.id))
  if (input.receiptHash !== current.receiptHash || input.reviewSetHash !== current.reviewSetHash) throw new Error('검수 자료가 변경되었습니다. 다시 여세요.')
  const base = { ...input, schemaVersion: 1 as const, kind: 'play_story_pad_preview' as const, actorId: options.actorId.toLowerCase(), attestation: 'operator_supplied_unverified' as const }
  const preview: PlayStoryPreview = { ...base, previewHash: storyRequestHash(base) }
  const before = await gate(locator, options)
  if (before.receiptHash !== input.receiptHash || before.reviewSetHash !== input.reviewSetHash) throw new Error('검수 자료가 변경되었습니다. 다시 여세요.')
  const { directory } = await locateReceipt(locator, options)
  const previewDirectory = await directoryWithoutLinks(path.join(directory, 'previews')), file = path.join(previewDirectory, `${preview.previewHash}.json`)
  const replayed = !!await existingBytes(file)
  await writeImmutable(file, Buffer.from(`${JSON.stringify(preview, null, 2)}\n`))
  const result = await readStoryPreview(locator, options)
  if (result.receiptHash !== input.receiptHash || result.reviewSetHash !== input.reviewSetHash) throw new Error('검수 자료가 변경되었습니다. 다시 여세요.')
  return { ...result, preview, replayed }
}

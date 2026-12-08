// apps/web/src/lib/play-factory/story-assets.ts
import 'server-only'
import { createHash, randomUUID } from 'node:crypto'
import { constants } from 'node:fs'
import { lstat, mkdir, open, link, unlink } from 'node:fs/promises'
import path from 'node:path'
import sharp from 'sharp'
import { canonicalStoryJson, validateStoryProductionRequest, type StoryProductionRequest } from './story-request'

export interface PlayStoryAssetIntakeInput {
  request: unknown
  image: { bytes: Uint8Array; provenance: 'codex_image_generation' | 'reused_owned_asset'; source: string }
  audio: { sceneId: string; transcript: string; bytes: Uint8Array; voice: string }[]
}
export interface PlayStoryAssetReceipt {
  schemaVersion: 1
  kind: 'play_picture_story_assets'
  state: 'awaiting_review'
  brief_sha256: string
  prompt_sha256: string
  request: StoryProductionRequest
  image: { file: string; sha256: string; bytes: number; width: number; height: number; format: 'webp' | 'png'; provenance: 'codex_image_generation' | 'reused_owned_asset'; source: string }
  audio: { file: string; sha256: string; bytes: number; sceneId: string; transcript: string; voice: string; channels: number; sampleRate: number; bitsPerSample: 16; durationSeconds: number }[]
  review: { content: 'pending'; pronunciation: 'pending'; provenance: 'operator_supplied_unverified' }
}
const hash = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex')
function bytesOf(value: unknown, maximum: number): Buffer {
  if (!(value instanceof Uint8Array) || !value.byteLength || value.byteLength > maximum) throw new Error('자산 파일 크기를 확인하세요.')
  return Buffer.from(value)
}
function metadata(value: unknown): string {
  if (typeof value !== 'string' || !value.trim() || value.length > 500 || /[\x00-\x1f]/.test(value)) throw new Error('제작 원천·음성 메타데이터를 확인하세요.')
  return value.trim()
}
function inspectWav(bytes: Buffer) {
  if (bytes.length < 44 || bytes.toString('ascii', 0, 4) !== 'RIFF' || bytes.toString('ascii', 8, 12) !== 'WAVE' || bytes.readUInt32LE(4) + 8 !== bytes.length) throw new Error('완전한 RIFF WAVE 파일이 필요합니다.')
  let offset = 12
  let format: { channels: number; sampleRate: number; bitsPerSample: 16; blockAlign: number } | undefined
  let data: Buffer | undefined
  while (offset < bytes.length) {
    if (offset + 8 > bytes.length) throw new Error('WAV 청크가 잘렸습니다.')
    const kind = bytes.toString('ascii', offset, offset + 4)
    const length = bytes.readUInt32LE(offset + 4)
    const start = offset + 8
    const end = start + length
    if (end + (length % 2) > bytes.length) throw new Error('WAV 청크 길이가 잘못됐습니다.')
    if (kind === 'fmt ') {
      if (format || length < 16 || bytes.readUInt16LE(start) !== 1) throw new Error('PCM WAV 형식이 필요합니다.')
      const channels = bytes.readUInt16LE(start + 2)
      const sampleRate = bytes.readUInt32LE(start + 4)
      const byteRate = bytes.readUInt32LE(start + 8)
      const blockAlign = bytes.readUInt16LE(start + 12)
      if (![1, 2].includes(channels) || sampleRate < 8000 || sampleRate > 96000 || bytes.readUInt16LE(start + 14) !== 16 || blockAlign !== channels * 2 || byteRate !== sampleRate * blockAlign) throw new Error('16비트 PCM 음성 설정을 확인하세요.')
      format = { channels, sampleRate, bitsPerSample: 16, blockAlign }
    }
    if (kind === 'data') {
      if (data) throw new Error('WAV 음성 청크가 중복됐습니다.')
      data = bytes.subarray(start, end)
    }
    offset = end + (length % 2)
  }
  if (!format || !data?.length || data.length % format.blockAlign) throw new Error('PCM 음성 데이터가 없습니다.')
  const durationSeconds = data.length / (format.sampleRate * format.blockAlign)
  if (durationSeconds < 0.05 || durationSeconds > 30 || !data.some(byte => byte !== 0)) throw new Error('장면 음성의 길이·무음을 확인하세요.')
  const { blockAlign: _blockAlign, ...result } = format
  void _blockAlign
  return { ...result, durationSeconds }
}
/** Technical inspection only: these records never approve content, voice quality or publication. */
export async function inspectPlayStoryAssets(input: PlayStoryAssetIntakeInput): Promise<PlayStoryAssetReceipt> {
  const request = validateStoryProductionRequest(input?.request)
  if (!input.image || !['codex_image_generation', 'reused_owned_asset'].includes(input.image.provenance)) throw new Error('그림 제작 원천을 확인하세요.')
  const imageBytes = bytesOf(input.image.bytes, 12 * 1024 * 1024)
  const source = metadata(input.image.source)
  let imageMetadata: Awaited<ReturnType<ReturnType<typeof sharp>['metadata']>>
  try {
    imageMetadata = await sharp(imageBytes, { limitInputPixels: 16 * 1024 * 1024, animated: false }).metadata()
    if (!['png', 'webp'].includes(imageMetadata.format ?? '') || !imageMetadata.width || !imageMetadata.height || imageMetadata.width !== imageMetadata.height * 2 || imageMetadata.width < 64 || (imageMetadata.pages ?? 1) !== 1 || (imageMetadata.orientation ?? 1) !== 1) throw new Error('layout')
    // Decode all pixels: a convincing header alone is not a generated image.
    await sharp(imageBytes, { limitInputPixels: 16 * 1024 * 1024 }).raw().toBuffer()
  } catch { throw new Error('정상적으로 해독되는 단일 PNG/WebP 2:1 그림이 필요합니다.') }
  if (!Array.isArray(input.audio) || input.audio.length !== 4) throw new Error('네 장면의 음성이 필요합니다.')
  const audio = request.scenes.map((scene, index) => {
    const item = input.audio[index]
    if (!item || item.sceneId !== scene.id || item.transcript !== scene.audioTranscript) throw new Error('장면 순서·음성 대본이 제작 명세와 다릅니다.')
    const bytes = bytesOf(item.bytes, 4 * 1024 * 1024)
    return { file: `scene-${index + 1}.wav`, sceneId: scene.id, transcript: scene.audioTranscript, voice: metadata(item.voice), sha256: hash(bytes), bytes: bytes.length, ...inspectWav(bytes) }
  })
  const format = imageMetadata.format as 'png' | 'webp'
  return { schemaVersion: 1, kind: 'play_picture_story_assets', state: 'awaiting_review', brief_sha256: request.brief_sha256, prompt_sha256: request.image.prompt_sha256, request,
    image: { file: `atlas.${format}`, sha256: hash(imageBytes), bytes: imageBytes.length, width: imageMetadata.width!, height: imageMetadata.height!, format, provenance: input.image.provenance, source }, audio,
    review: { content: 'pending', pronunciation: 'pending', provenance: 'operator_supplied_unverified' } }
}
export async function directoryWithoutLinks(directory: string, create = true) {
  const absolute = path.resolve(directory)
  const parsed = path.parse(absolute)
  let current = parsed.root
  for (const component of absolute.slice(parsed.root.length).split(path.sep).filter(Boolean)) {
    current = path.join(current, component)
    if (create) { try { await mkdir(current) } catch (error) { if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error } }
    const stat = await lstat(current)
    if (stat.isSymbolicLink() || !stat.isDirectory()) throw new Error('자산 경로에 링크·파일을 사용할 수 없습니다.')
  }
  return absolute
}
export async function existingBytes(file: string): Promise<Buffer | null> {
  try {
    const stat = await lstat(file)
    if (!stat.isFile() || stat.isSymbolicLink()) throw new Error('자산 파일에 링크를 사용할 수 없습니다.')
    const handle = await open(file, constants.O_RDONLY | (constants.O_NOFOLLOW ?? 0))
    try { return await handle.readFile() } finally { await handle.close() }
  } catch (error) { if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null; throw error }
}
export async function writeImmutable(file: string, bytes: Buffer) {
  const existing = await existingBytes(file)
  if (existing) { if (!existing.equals(bytes)) throw new Error('기존 개정의 자산과 다릅니다. 새 개정을 만드세요.'); return }
  const temporary = path.join(path.dirname(file), `.asset-${randomUUID()}.tmp`)
  let created = false
  try {
    const handle = await open(temporary, 'wx')
    created = true
    try { await handle.writeFile(bytes); await handle.sync() } finally { await handle.close() }
    try { await link(temporary, file) } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error
      const raced = await existingBytes(file)
      if (!raced?.equals(bytes)) throw new Error('기존 개정의 자산과 다릅니다. 새 개정을 만드세요.')
    }
  } finally {
    if (created) { try { await unlink(temporary) } catch (error) { if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error } }
  }
}
/** Private, immutable local intake. A receipt is committed last; matching partial attempts can resume. */
export async function intakePlayStoryAssets(input: PlayStoryAssetIntakeInput, options: { storageRoot?: string } = {}): Promise<{ receipt: PlayStoryAssetReceipt; replayed: boolean }> {
  const receipt = await inspectPlayStoryAssets(input)
  const root = path.resolve(options.storageRoot ?? path.join(process.cwd(), 'content/play-story-assets'))
  const directory = path.resolve(root, receipt.request.brief.id, `r${receipt.request.brief.revision}`, receipt.request.brief_sha256)
  if (!directory.startsWith(`${root}${path.sep}`)) throw new Error('자산 저장 범위를 벗어났습니다.')
  await directoryWithoutLinks(directory)
  const receiptFile = path.join(directory, 'receipt.json')
  const encoded = Buffer.from(`${JSON.stringify(receipt, null, 2)}\n`)
  const existing = await existingBytes(receiptFile)
  if (existing && !existing.equals(encoded)) throw new Error('기존 입고 기록과 다릅니다. 새 개정을 만드세요.')
  const files = [{ file: receipt.image.file, bytes: Buffer.from(input.image.bytes) }, ...receipt.audio.map((asset, index) => ({ file: asset.file, bytes: Buffer.from(input.audio[index].bytes) }))]
  // Check every collision before creating any new file.
  for (const file of files) {
    const current = await existingBytes(path.join(directory, file.file))
    if (current && !current.equals(file.bytes)) throw new Error('기존 개정의 자산과 다릅니다. 새 개정을 만드세요.')
    if (existing && !current) throw new Error('완료된 입고의 파일이 없습니다. 복구 검토가 필요합니다.')
  }
  if (existing) return { receipt, replayed: true }
  for (const file of files) await writeImmutable(path.join(directory, file.file), file.bytes)
  await writeImmutable(receiptFile, encoded)
  return { receipt, replayed: false }
}
export interface PlayStoryAssetLocator { id: string; revision: number; briefHash: string }
export async function locateReceipt(locator: PlayStoryAssetLocator, options: { storageRoot?: string }) {
  if (!/^[a-z][a-z0-9-]{1,79}$/.test(locator.id) || !Number.isInteger(locator.revision) || locator.revision < 1 || locator.revision > 9999 || !/^[a-f0-9]{64}$/.test(locator.briefHash)) throw new Error('이야기 입고 위치를 확인하세요.')
  const root = path.resolve(options.storageRoot ?? path.join(process.cwd(), 'content/play-story-assets'))
  const directory = path.resolve(root, locator.id, `r${locator.revision}`, locator.briefHash)
  await directoryWithoutLinks(directory, false)
  const bytes = await existingBytes(path.join(directory, 'receipt.json'))
  if (!bytes || bytes.length > 100_000) throw new Error('완료된 입고 기록이 없습니다.')
  let candidate: PlayStoryAssetReceipt
  try { candidate = JSON.parse(bytes.toString('utf8')) } catch { throw new Error('입고 기록이 손상됐습니다.') }
  const request = validateStoryProductionRequest(candidate.request)
  if (candidate.schemaVersion !== 1 || candidate.kind !== 'play_picture_story_assets' || candidate.state !== 'awaiting_review' || request.brief.id !== locator.id || request.brief.revision !== locator.revision || request.brief_sha256 !== locator.briefHash || !['atlas.png', 'atlas.webp'].includes(candidate.image?.file) || !Array.isArray(candidate.audio) || candidate.audio.length !== 4 || candidate.audio.some((asset, index) => asset.file !== `scene-${index + 1}.wav`)) throw new Error('입고 기록과 요청 위치가 다릅니다.')
  const image = await existingBytes(path.join(directory, candidate.image.file))
  const audio = await Promise.all(candidate.audio.map(asset => existingBytes(path.join(directory, asset.file))))
  if (!image || audio.some(bytes => !bytes)) throw new Error('입고 자산이 없습니다.')
  const inspected = await inspectPlayStoryAssets({ request, image: { bytes: image, provenance: candidate.image.provenance, source: candidate.image.source }, audio: candidate.audio.map((asset, index) => ({ sceneId: asset.sceneId, transcript: asset.transcript, voice: asset.voice, bytes: audio[index]! })) })
  if (canonicalStoryJson(candidate) !== canonicalStoryJson(inspected)) throw new Error('입고 기록의 자산 무결성이 다릅니다.')
  return { directory, receipt: inspected }
}
/** Guarded callers may inspect pending assets; this is never a public-media locator. */
export async function readPlayStoryAssetReceipt(locator: PlayStoryAssetLocator, options: { storageRoot?: string } = {}): Promise<PlayStoryAssetReceipt> {
  return (await locateReceipt(locator, options)).receipt
}
export async function readPlayStoryAssetFile(locator: PlayStoryAssetLocator & { file: 'image' | 'scene-1' | 'scene-2' | 'scene-3' | 'scene-4' }, options: { storageRoot?: string } = {}): Promise<{ bytes: Buffer; contentType: string }> {
  if (!['image', 'scene-1', 'scene-2', 'scene-3', 'scene-4'].includes(locator.file)) throw new Error('허용되지 않은 입고 자산입니다.')
  const { directory, receipt } = await locateReceipt(locator, options)
  const asset = locator.file === 'image' ? receipt.image : receipt.audio[Number(locator.file.slice(-1)) - 1]
  const bytes = await existingBytes(path.join(directory, asset.file))
  if (!bytes || hash(bytes) !== asset.sha256) throw new Error('입고 자산 무결성이 다릅니다.')
  return { bytes, contentType: locator.file === 'image' ? `image/${receipt.image.format}` : 'audio/wav' }
}

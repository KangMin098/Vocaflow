// apps/web/src/lib/play-factory/__tests__/story-assets.test.ts
import { afterEach, describe, expect, it, vi } from 'vitest'
import { mkdtemp, readFile, readdir, mkdir, writeFile, rm, symlink } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import sharp from 'sharp'
vi.mock('server-only', () => ({}))
const fault = vi.hoisted(() => ({ failWrite: false }))
vi.mock('node:fs/promises', async importOriginal => {
  const actual = await importOriginal<typeof import('node:fs/promises')>()
  return { ...actual, open: async (...args: Parameters<typeof actual.open>) => {
    const handle = await actual.open(...args)
    if (!fault.failWrite || !String(args[0]).includes('.asset-')) return handle
    fault.failWrite = false
    return {
      writeFile: async (bytes: Buffer) => { await handle.writeFile(bytes.subarray(0, 10)); throw Object.assign(new Error('simulated partial ENOSPC'), { code: 'ENOSPC' }) },
      sync: handle.sync.bind(handle), close: handle.close.bind(handle),
    }
  } }
})
import { buildStoryProductionRequest } from '../story-request'
import { inspectPlayStoryAssets, intakePlayStoryAssets, readPlayStoryAssetReceipt, readPlayStoryAssetFile, type PlayStoryAssetIntakeInput } from '../story-assets'

const temporary: string[] = []
afterEach(async () => { for (const directory of temporary.splice(0)) await rm(directory, { recursive: true, force: true }) })
async function root() { const directory = await mkdtemp(path.join(tmpdir(), 'play-story-assets-')); temporary.push(directory); return directory }
function wav() {
  const bytes = Buffer.alloc(44 + 3200)
  bytes.write('RIFF'); bytes.writeUInt32LE(bytes.length - 8, 4); bytes.write('WAVEfmt ', 8); bytes.writeUInt32LE(16, 16)
  bytes.writeUInt16LE(1, 20); bytes.writeUInt16LE(1, 22); bytes.writeUInt32LE(16000, 24); bytes.writeUInt32LE(32000, 28)
  bytes.writeUInt16LE(2, 32); bytes.writeUInt16LE(16, 34); bytes.write('data', 36); bytes.writeUInt32LE(3200, 40)
  for (let i = 44; i < bytes.length; i += 2) bytes.writeInt16LE(i % 1000, i)
  return bytes
}
async function input(): Promise<PlayStoryAssetIntakeInput> {
  const request = buildStoryProductionRequest({ id: 'pip-test', revision: 1, title: '테스트 이야기', vLevel: 0, scenes: Array.from({ length: 4 }, (_, index) => ({ description: `핍이 밝은 나무 아래에서 컵을 나누는 장면 ${index + 1}`, words: ['cup', 'family'] })) })
  const image = await sharp({ create: { width: 128, height: 64, channels: 3, background: '#eeddcc' } }).png().toBuffer()
  return { request, image: { bytes: image, provenance: 'codex_image_generation', source: 'Codex image generation local handoff' }, audio: request.scenes.map(scene => ({ sceneId: scene.id, transcript: scene.audioTranscript, bytes: wav(), voice: 'Microsoft Zira Desktop / en-US / SAPI' })) }
}
function location(storageRoot: string, value: PlayStoryAssetIntakeInput) { const request = value.request as ReturnType<typeof buildStoryProductionRequest>; return path.join(storageRoot, request.brief.id, `r${request.brief.revision}`, request.brief_sha256) }
describe('private immutable picture-story asset intake', () => {
  it('decodes actual images and PCM into a pending receipt without claiming review or publication', async () => {
    const receipt = await inspectPlayStoryAssets(await input())
    expect(receipt.state).toBe('awaiting_review'); expect(receipt.image).toMatchObject({ width: 128, height: 64, format: 'png', file: 'atlas.png' })
    expect(receipt.audio).toHaveLength(4); expect(receipt.audio[0]).toMatchObject({ durationSeconds: 0.1, sampleRate: 16000, channels: 1, bitsPerSample: 16 })
    expect(receipt.image.sha256).toMatch(/^[a-f0-9]{64}$/); expect(receipt.review).toEqual({ content: 'pending', pronunciation: 'pending', provenance: 'operator_supplied_unverified' })
  })
  it('accepts a genuine WebP and labels reused owned assets honestly', async () => {
    const value = await input(); value.image.bytes = await sharp(value.image.bytes).webp().toBuffer(); value.image.provenance = 'reused_owned_asset'
    expect((await inspectPlayStoryAssets(value)).image).toMatchObject({ format: 'webp', provenance: 'reused_owned_asset' })
  })
  it('accepts the generated 1774×887 atlas with normalized panel coordinates', async () => {
    const value = await input()
    value.image.bytes = await sharp({ create: { width: 1774, height: 887, channels: 3, background: '#eeddcc' } }).webp().toBuffer()
    expect((await inspectPlayStoryAssets(value)).image).toMatchObject({ width: 1774, height: 887, format: 'webp' })
  })
  it('stores only private files and replays identical intake without rewriting any bytes', async () => {
    const storageRoot = await root(); const value = await input()
    expect((await intakePlayStoryAssets(value, { storageRoot })).replayed).toBe(false)
    const directory = location(storageRoot, value); const files = await readdir(directory)
    expect(files.sort()).toEqual(['atlas.png', 'receipt.json', 'scene-1.wav', 'scene-2.wav', 'scene-3.wav', 'scene-4.wav'])
    expect(await readFile(path.join(directory, 'atlas.png'))).toEqual(Buffer.from(value.image.bytes))
    expect((await intakePlayStoryAssets(value, { storageRoot })).replayed).toBe(true)
  })
  it('resumes a matching incomplete attempt, committing the receipt last', async () => {
    const storageRoot = await root(); const value = await input(); const directory = location(storageRoot, value)
    await mkdir(directory, { recursive: true }); await writeFile(path.join(directory, 'scene-1.wav'), value.audio[0].bytes)
    expect((await intakePlayStoryAssets(value, { storageRoot })).replayed).toBe(false)
    expect(await readdir(directory)).toContain('receipt.json')
  })
  it('keeps a partially failed write away from final filenames and permits an exact retry', async () => {
    const storageRoot = await root(); const value = await input(); fault.failWrite = true
    await expect(intakePlayStoryAssets(value, { storageRoot })).rejects.toThrow('ENOSPC')
    expect(await readdir(location(storageRoot, value))).toEqual([])
    expect((await intakePlayStoryAssets(value, { storageRoot })).replayed).toBe(false)
    expect(await readFile(path.join(location(storageRoot, value), 'atlas.png'))).toEqual(Buffer.from(value.image.bytes))
  })
  it('allows concurrent identical intake without leaving partial or duplicate files', async () => {
    const storageRoot = await root(); const value = await input()
    const results = await Promise.all([intakePlayStoryAssets(value, { storageRoot }), intakePlayStoryAssets(value, { storageRoot })])
    expect(results[0].receipt).toEqual(results[1].receipt)
    expect((await readdir(location(storageRoot, value))).sort()).toEqual(['atlas.png', 'receipt.json', 'scene-1.wav', 'scene-2.wav', 'scene-3.wav', 'scene-4.wav'])
  })
  it('rejects concurrent different bytes without overwriting the winning revision', async () => {
    const storageRoot = await root(); const first = await input(); const second = await input()
    const changed = Buffer.from(second.audio[0].bytes); changed[100] ^= 1; second.audio[0].bytes = changed
    const results = await Promise.allSettled([intakePlayStoryAssets(first, { storageRoot }), intakePlayStoryAssets(second, { storageRoot })])
    expect(results.filter(result => result.status === 'fulfilled')).toHaveLength(1)
    expect(results.filter(result => result.status === 'rejected')).toHaveLength(1)
    const fulfilled = results.find(result => result.status === 'fulfilled') as PromiseFulfilledResult<Awaited<ReturnType<typeof intakePlayStoryAssets>>>
    const receipt = fulfilled.value.receipt
    expect(await readPlayStoryAssetReceipt({ id: receipt.request.brief.id, revision: 1, briefHash: receipt.brief_sha256 }, { storageRoot })).toEqual(receipt)
    expect((await readdir(location(storageRoot, first))).some(file => file.endsWith('.tmp'))).toBe(false)
  })
  it('rejects an altered partial attempt before adding other files', async () => {
    const storageRoot = await root(); const value = await input(); const directory = location(storageRoot, value)
    await mkdir(directory, { recursive: true }); await writeFile(path.join(directory, 'scene-1.wav'), 'changed')
    await expect(intakePlayStoryAssets(value, { storageRoot })).rejects.toThrow('기존 개정')
    expect(await readdir(directory)).toEqual(['scene-1.wav'])
  })
  it('rejects changed asset bytes or provenance in a completed revision', async () => {
    const storageRoot = await root(); const value = await input(); await intakePlayStoryAssets(value, { storageRoot })
    const bytes = Buffer.from(value.audio[0].bytes); bytes[100] ^= 1; value.audio[0].bytes = bytes
    await expect(intakePlayStoryAssets(value, { storageRoot })).rejects.toThrow('입고 기록')
    value.audio[0].bytes = wav(); value.image.source = 'different production source'
    await expect(intakePlayStoryAssets(value, { storageRoot })).rejects.toThrow('입고 기록')
  })
  it('does not silently repair missing files under a completed receipt', async () => {
    const storageRoot = await root(); const value = await input(); await intakePlayStoryAssets(value, { storageRoot })
    await rm(path.join(location(storageRoot, value), 'scene-2.wav'))
    await expect(intakePlayStoryAssets(value, { storageRoot })).rejects.toThrow('복구 검토')
  })
  it('rejects directory junctions before writing outside the private root', async () => {
    const storageRoot = await root(); const outside = await root(); const value = await input()
    await symlink(outside, path.join(storageRoot, 'pip-test'), 'junction')
    await expect(intakePlayStoryAssets(value, { storageRoot })).rejects.toThrow('링크')
    expect(await readdir(outside)).toEqual([])
  })
  it.each(['image', 'scene-1.wav', 'receipt.json'])('rejects a preexisting link at %s', async target => {
    const storageRoot = await root(); const outside = await root(); const value = await input(); const directory = location(storageRoot, value)
    await mkdir(directory, { recursive: true }); const filename = target === 'image' ? 'atlas.png' : target
    await symlink(outside, path.join(directory, filename), 'junction')
    await expect(intakePlayStoryAssets(value, { storageRoot })).rejects.toThrow('링크')
    expect(await readdir(outside)).toEqual([])
  })
  it.each(['wrong-size', 'corrupt', 'oversize', 'empty'])('rejects invalid image %s', async failure => {
    const value = await input()
    if (failure === 'wrong-size') value.image.bytes = await sharp({ create: { width: 64, height: 64, channels: 3, background: '#fff' } }).png().toBuffer()
    if (failure === 'corrupt') value.image.bytes = Buffer.from(value.image.bytes).subarray(0, 40)
    if (failure === 'oversize') value.image.bytes = Buffer.alloc(12 * 1024 * 1024 + 1)
    if (failure === 'empty') value.image.bytes = Buffer.alloc(0)
    await expect(inspectPlayStoryAssets(value)).rejects.toThrow()
  })
  it.each(['short', 'length', 'compressed', 'rate', 'bits', 'empty', 'silent', 'oversize'])('rejects malformed WAV %s', async failure => {
    const value = await input(); let bytes = wav()
    if (failure === 'short') bytes = bytes.subarray(0, 20)
    if (failure === 'length') bytes.writeUInt32LE(1, 4)
    if (failure === 'compressed') bytes.writeUInt16LE(3, 20)
    if (failure === 'rate') bytes.writeUInt32LE(1, 28)
    if (failure === 'bits') bytes.writeUInt16LE(8, 34)
    if (failure === 'empty') bytes.writeUInt32LE(0, 40)
    if (failure === 'silent') bytes.fill(0, 44)
    if (failure === 'oversize') bytes = Buffer.alloc(4 * 1024 * 1024 + 1)
    value.audio[0].bytes = bytes; await expect(inspectPlayStoryAssets(value)).rejects.toThrow()
  })
  it.each(['count', 'order', 'transcript', 'voice'])('binds every voice to its canonical scene: %s', async failure => {
    const value = await input()
    if (failure === 'count') value.audio.pop()
    if (failure === 'order') value.audio.reverse()
    if (failure === 'transcript') value.audio[0].transcript = 'Different.'
    if (failure === 'voice') value.audio[0].voice = ''
    await expect(inspectPlayStoryAssets(value)).rejects.toThrow()
  })
  it('rejects forged request bindings and unsafe identifiers before creating directories', async () => {
    const storageRoot = await root(); const value = await input(); const request = value.request as ReturnType<typeof buildStoryProductionRequest>
    request.brief.id = '../outside'
    await expect(intakePlayStoryAssets(value, { storageRoot })).rejects.toThrow(); expect(await readdir(storageRoot)).toEqual([])
  })
  it('reads only validated pending receipt and matching private asset bytes', async () => {
    const storageRoot = await root(); const value = await input(); const { receipt } = await intakePlayStoryAssets(value, { storageRoot })
    const locator = { id: receipt.request.brief.id, revision: 1, briefHash: receipt.brief_sha256 }
    expect(await readPlayStoryAssetReceipt(locator, { storageRoot })).toEqual(receipt)
    expect(await readPlayStoryAssetFile({ ...locator, file: 'image' }, { storageRoot })).toEqual({ bytes: Buffer.from(value.image.bytes), contentType: 'image/png' })
    expect(await readPlayStoryAssetFile({ ...locator, file: 'scene-4' }, { storageRoot })).toEqual({ bytes: Buffer.from(value.audio[3].bytes), contentType: 'audio/wav' })
    await writeFile(path.join(location(storageRoot, value), 'scene-1.wav'), wav().subarray(0, 44))
    await expect(readPlayStoryAssetReceipt(locator, { storageRoot })).rejects.toThrow()
  })
  it('rejects forged receipt metadata and invalid reader paths without creating paths', async () => {
    const storageRoot = await root(); const value = await input(); const { receipt } = await intakePlayStoryAssets(value, { storageRoot })
    const locator = { id: receipt.request.brief.id, revision: 1, briefHash: receipt.brief_sha256 }
    receipt.image.file = '../outside'
    await writeFile(path.join(location(storageRoot, value), 'receipt.json'), JSON.stringify(receipt))
    await expect(readPlayStoryAssetReceipt(locator, { storageRoot })).rejects.toThrow()
    await expect(readPlayStoryAssetFile({ ...locator, file: '../outside' as 'image' }, { storageRoot })).rejects.toThrow('허용')
    await expect(readPlayStoryAssetReceipt({ ...locator, id: '../outside' }, { storageRoot })).rejects.toThrow('위치')
  })
})

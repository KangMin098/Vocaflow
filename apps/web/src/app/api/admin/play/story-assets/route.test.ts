// apps/web/src/app/api/admin/play/story-assets/route.test.ts
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { NextRequest, NextResponse } from 'next/server'
const mocks = vi.hoisted(() => ({ guard: vi.fn(), bypass: vi.fn(), prepare: vi.fn(), intake: vi.fn(), producer: vi.fn() }))
vi.mock('server-only', () => ({}))
vi.mock('@/lib/auth/require-admin-api', () => ({ requireAdminApi: mocks.guard }))
vi.mock('@/lib/auth/dev-bypass', () => ({ devAdminBypass: mocks.bypass }))
vi.mock('@/lib/play-factory/server', () => ({ prepareStoryProductionRequest: mocks.prepare }))
vi.mock('@/lib/play-factory/story-assets', () => ({ intakePlayStoryAssets: mocks.intake }))
vi.mock('@/lib/play-factory/story-review', async importOriginal => ({ ...await importOriginal<typeof import('@/lib/play-factory/story-review')>(), recordPlayStoryProducer: mocks.producer }))
import { buildStoryProductionRequest } from '@/lib/play-factory/story-request'
import { POST } from './route'
const origin = 'http://localhost:3000'
const actorId = '11111111-1111-4111-8111-111111111111'
function production() { return buildStoryProductionRequest({ id: 'pip-api', revision: 1, title: '핍의 컵', vLevel: 0, scenes: Array.from({ length: 4 }, (_, index) => ({ description: `핍과 친구가 컵을 나누는 그림 장면 ${index + 1}`, words: ['cup', 'family'] })) }) }
function form() {
  const request = production(); const data = new FormData()
  data.set('request', JSON.stringify(request))
  data.set('metadata', JSON.stringify({ image: { provenance: 'codex_image_generation', source: 'Codex generated owned atlas' }, audio: request.scenes.map(scene => ({ sceneId: scene.id, transcript: scene.audioTranscript, voice: 'Installed Zira en-US' })) }))
  data.set('image', new Blob([new Uint8Array([1, 2, 3])], { type: 'image/webp' }), 'atlas.webp')
  for (let index = 1; index <= 4; index++) data.set(`audio-${index}`, new Blob([new Uint8Array([index, 2, 3])], { type: 'audio/wav' }), `scene-${index}.wav`)
  return data
}
function request(body: FormData, headers: Record<string, string> = {}) { return new NextRequest(`${origin}/api/admin/play/story-assets`, { method: 'POST', body, headers: { origin, ...headers } }) }
describe('admin-only private story asset intake API', () => {
  beforeEach(() => { vi.clearAllMocks(); mocks.guard.mockResolvedValue({ id: actorId }); mocks.bypass.mockReturnValue(null); mocks.prepare.mockResolvedValue(production()); mocks.intake.mockResolvedValue({ receipt: { state: 'awaiting_review' }, replayed: false }); mocks.producer.mockResolvedValue({ actorId }) })
  it('revalidates live words then forwards actual multipart bytes and all scene metadata', async () => {
    const response = await POST(request(form()))
    expect(response.status).toBe(200); expect(response.headers.get('cache-control')).toBe('private, no-store')
    expect(await response.json()).toEqual({ receipt: { state: 'awaiting_review' }, replayed: false })
    expect(mocks.prepare).toHaveBeenCalledWith(production().brief)
    const input = mocks.intake.mock.calls[0][0]
    expect(input.image).toMatchObject({ bytes: new Uint8Array([1, 2, 3]), provenance: 'codex_image_generation', source: 'Codex generated owned atlas' })
    expect(input.audio).toEqual(production().scenes.map((scene, index) => ({ sceneId: scene.id, transcript: scene.audioTranscript, voice: 'Installed Zira en-US', bytes: new Uint8Array([index + 1, 2, 3]) })))
    expect(input.request).toEqual(production())
    expect(mocks.prepare.mock.invocationCallOrder[0]).toBeLessThan(mocks.intake.mock.invocationCallOrder[0])
    expect(mocks.producer).toHaveBeenCalledWith({ id: production().brief.id, revision: production().brief.revision, briefHash: production().brief_sha256 }, actorId)
    expect(mocks.intake.mock.invocationCallOrder[0]).toBeLessThan(mocks.producer.mock.invocationCallOrder[0])
  })
  it('reports immutable replay without inventing another publication', async () => {
    mocks.intake.mockResolvedValue({ receipt: { state: 'awaiting_review' }, replayed: true })
    expect(await (await POST(request(form()))).json()).toEqual({ receipt: { state: 'awaiting_review' }, replayed: true })
  })
  it.each([401, 403])('stops a failed admin guard before parsing or intake: %s', async status => {
    mocks.guard.mockResolvedValue(NextResponse.json({ error: 'denied' }, { status }))
    expect((await POST(request(form()))).status).toBe(status); expect(mocks.prepare).not.toHaveBeenCalled(); expect(mocks.intake).not.toHaveBeenCalled(); expect(mocks.producer).not.toHaveBeenCalled()
  })
  it('rejects development bypass even when bound to a valid UUID before intake', async () => {
    mocks.bypass.mockReturnValue({ id: actorId, role: 'admin' })
    expect((await POST(request(form()))).status).toBe(403)
    expect(mocks.prepare).not.toHaveBeenCalled(); expect(mocks.intake).not.toHaveBeenCalled(); expect(mocks.producer).not.toHaveBeenCalled()
  })
  it.each(['admin', '', '00000000-0000-0000-0000-000000000000'])('rejects unbound producer identity %s before parsing or private writes', async id => {
    mocks.guard.mockResolvedValue({ id })
    const value = request(form()); const reader = vi.spyOn(value.body!, 'getReader')
    expect((await POST(value)).status).toBe(400)
    expect(reader).not.toHaveBeenCalled(); expect(mocks.prepare).not.toHaveBeenCalled(); expect(mocks.intake).not.toHaveBeenCalled(); expect(mocks.producer).not.toHaveBeenCalled()
  })
  it('does not accept a client-selected producer as a multipart field', async () => {
    const data = form(); data.set('producerId', '22222222-2222-4222-8222-222222222222')
    expect((await POST(request(data))).status).toBe(400)
    expect(mocks.intake).not.toHaveBeenCalled(); expect(mocks.producer).not.toHaveBeenCalled()
  })
  it('does not attest a producer after failed private asset intake', async () => {
    mocks.intake.mockRejectedValue(new Error('Private bytes conflict'))
    expect((await POST(request(form()))).status).toBe(400)
    expect(mocks.producer).not.toHaveBeenCalled()
  })
  it('keeps a failed producer attestation visible as an unsuccessful intake', async () => {
    mocks.producer.mockRejectedValue(new Error('Producer identity conflict'))
    const response = await POST(request(form()))
    expect(response.status).toBe(400)
    expect(await response.json()).toEqual({ error: 'Producer identity conflict' })
    expect(response.headers.get('cache-control')).toBe('private, no-store')
  })
  it.each(['https://outside.test', 'null', ''])('rejects cross-site or missing origin %s', async originHeader => {
    expect((await POST(request(form(), { origin: originHeader }))).status).toBe(403); expect(mocks.prepare).not.toHaveBeenCalled(); expect(mocks.intake).not.toHaveBeenCalled()
  })
  it('rejects an oversized declared Content-Length before parsing', async () => {
    expect((await POST(request(form(), { 'content-length': String(30 * 1024 * 1024 + 1) }))).status).toBe(413)
    expect(mocks.intake).not.toHaveBeenCalled(); expect(mocks.prepare).not.toHaveBeenCalled()
  })
  it.each([false, true])('bounds actual streamed bytes even with absent or false length: %s', async falseLength => {
    let cancelled = false
    const stream = new ReadableStream<Uint8Array>({ start(controller) { for (let index = 0; index < 31; index++) controller.enqueue(new Uint8Array(1024 * 1024)) }, cancel() { cancelled = true } })
    const headers: Record<string, string> = { origin, 'content-type': 'multipart/form-data; boundary=test' }
    if (falseLength) headers['content-length'] = '1'
    const streamed = new NextRequest(`${origin}/api/admin/play/story-assets`, { method: 'POST', body: stream, headers, duplex: 'half' } as NonNullable<ConstructorParameters<typeof NextRequest>[1]>)
    expect((await POST(streamed)).status).toBeGreaterThanOrEqual(400); expect(cancelled).toBe(true)
    expect(mocks.prepare).not.toHaveBeenCalled(); expect(mocks.intake).not.toHaveBeenCalled()
  })
  it.each(['duplicate', 'extra', 'missing', 'string-image', 'empty-image', 'bad-json'])('rejects malformed multipart fields: %s', async failure => {
    const data = form()
    if (failure === 'duplicate') data.append('audio-1', new Blob(['duplicate']), 'duplicate.wav')
    if (failure === 'extra') data.append('public', 'true')
    if (failure === 'missing') data.delete('audio-4')
    if (failure === 'string-image') data.set('image', '/public/fake.webp')
    if (failure === 'empty-image') data.set('image', new Blob([]), 'empty.webp')
    if (failure === 'bad-json') data.set('request', '{invalid')
    expect((await POST(request(data))).status).toBe(400); expect(mocks.intake).not.toHaveBeenCalled()
  })
  it.each(['hash', 'prompt', 'transcript', 'extra'])('rejects a canonical tamper before the live dictionary: %s', async failure => {
    const data = form(); const altered = production()
    if (failure === 'hash') altered.brief_sha256 = '0'.repeat(64)
    if (failure === 'prompt') altered.image.prompt = 'Changed picture'
    if (failure === 'transcript') altered.scenes[0].audioTranscript = 'Changed.'
    if (failure === 'extra') Object.assign(altered, { reviewed: true })
    data.set('request', JSON.stringify(altered))
    expect((await POST(request(data))).status).toBe(400); expect(mocks.prepare).not.toHaveBeenCalled(); expect(mocks.intake).not.toHaveBeenCalled()
  })
  it('rejects withdrawn live safe-word approval before saving assets', async () => {
    mocks.prepare.mockRejectedValue(new Error('낱말 적합 판정이 철회됐습니다.'))
    expect((await POST(request(form()))).status).toBe(400); expect(mocks.intake).not.toHaveBeenCalled()
  })
  it.each(['metadata', 'audio-count', 'image-size', 'audio-size'])('rejects metadata or per-file limits: %s', async failure => {
    const data = form()
    if (failure === 'metadata') data.set('metadata', '{}')
    if (failure === 'audio-count') data.set('metadata', JSON.stringify({ image: {}, audio: [] }))
    if (failure === 'image-size') data.set('image', new Blob([new Uint8Array(12 * 1024 * 1024 + 1)]), 'oversize.webp')
    if (failure === 'audio-size') data.set('audio-1', new Blob([new Uint8Array(4 * 1024 * 1024 + 1)]), 'oversize.wav')
    expect((await POST(request(data))).status).toBe(400); expect(mocks.intake).not.toHaveBeenCalled()
  })
  it('rejects a non-multipart request and intake failures with private no-store errors', async () => {
    const response = await POST(new NextRequest(`${origin}/api/admin/play/story-assets`, { method: 'POST', body: '{}', headers: { origin, 'content-type': 'application/json' } }))
    expect(response.status).toBe(400); expect(mocks.intake).not.toHaveBeenCalled()
    mocks.intake.mockRejectedValue(new Error('Immutable revision conflict'))
    const failed = await POST(request(form())); expect(failed.status).toBe(400); expect(failed.headers.get('cache-control')).toBe('private, no-store')
  })
})

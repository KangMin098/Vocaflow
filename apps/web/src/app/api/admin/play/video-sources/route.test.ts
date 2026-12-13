// apps/web/src/app/api/admin/play/video-sources/route.test.ts
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { NextRequest, NextResponse } from 'next/server'

const mocks = vi.hoisted(() => ({ guard: vi.fn(), bypass: vi.fn(), list: vi.fn(), create: vi.fn(), update: vi.fn(), decide: vi.fn(), inventory: vi.fn() }))
vi.mock('server-only', () => ({}))
vi.mock('@/lib/supabase/admin', () => ({ createAdminClient: vi.fn() }))
vi.mock('@/lib/auth/require-admin-api', () => ({ requireAdminApi: mocks.guard }))
vi.mock('@/lib/auth/dev-bypass', () => ({ devAdminBypass: mocks.bypass }))
vi.mock('@/lib/play-video-sources/inventory-server', () => ({ loadPlayInventory: mocks.inventory }))
vi.mock('@/lib/play-video-sources/server', async importOriginal => ({
  ...await importOriginal<typeof import('@/lib/play-video-sources/server')>(),
  listVideoSourceCandidates: mocks.list,
  createVideoSourceCandidate: mocks.create,
  updateVideoSourceCandidate: mocks.update,
  decideVideoSourceCandidate: mocks.decide,
}))

import type { CandidateInput, VideoSourceCandidate } from '@/lib/play-video-sources/model'
import { PLAY_VIDEO_SOURCES } from '@/lib/play-video-sources/registry'
import { VideoSourceConflict, VideoSourceIntegrityError, VideoSourceNotFound, VideoSourceStoreError } from '@/lib/play-video-sources/server'
import { GET, PATCH, POST } from './route'

const origin = 'http://localhost:3000'
const url = `${origin}/api/admin/play/video-sources`
const actorId = '11111111-1111-4111-8111-111111111111'
const candidateId = 'aaaaaaaa-aaaa-4aaa-8aaa-000000000001'
const checks = Object.fromEntries(PLAY_VIDEO_SOURCES.pexels.rightsChecks.map(c => [c.id, true]))
const input: CandidateInput = {
  sourceId: 'pexels', externalId: 'pexels-surfing-123', title: 'Surfing', url: 'https://www.pexels.com/video/surfing-123/', mediaKind: 'video', useMode: 'footage', durationSec: 14,
  license: 'Pexels-License', licenseEvidenceUrl: 'https://www.pexels.com/license/', attribution: 'Video from Pexels.', rightsChecks: checks, ageBand: 'kids', kidFit: 'fit', vLevel: 0, words: ['surf'],
}
const candidate: VideoSourceCandidate = {
  id: candidateId, sourceId: 'pexels', externalId: 'pexels-surfing-123', title: 'Surfing', series: null, url: 'https://www.pexels.com/video/surfing-123/', mediaKind: 'video', useMode: 'footage', durationSec: 14,
  license: 'Pexels-License', licenseEvidenceUrl: 'https://www.pexels.com/license/', attribution: 'Video from Pexels.', rightsChecks: checks, ageBand: 'kids', kidFit: 'unjudged', vLevel: 0, words: ['surf'],
  status: 'candidate', note: null, rightsSha256: 'a'.repeat(64), createdBy: actorId, reviewedBy: null, approvedSha256: null, decisionReason: null, createdAt: '2026-12-12T00:00:00Z', updatedAt: '2026-12-12T00:00:00Z',
}

function send(method: 'POST' | 'PATCH', body: unknown, extra: Record<string, string> = {}) {
  return new NextRequest(url, { method, body: typeof body === 'string' ? body : JSON.stringify(body), headers: { origin, 'content-type': 'application/json', ...extra } })
}

describe('admin Play video source curation API', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.guard.mockResolvedValue({ id: actorId, email: null, role: 'admin' })
    mocks.bypass.mockReturnValue(null)
    mocks.list.mockResolvedValue([candidate])
    mocks.create.mockResolvedValue(candidate)
    mocks.update.mockResolvedValue(candidate)
    mocks.decide.mockResolvedValue({ ...candidate, status: 'rights_ok' })
    mocks.inventory.mockResolvedValue(inventory)
  })

  const inventory = {
    lessonsPublished: { blender: 4 }, servedCandidates: ['blender:blender-wing-it'],
    storyweaver: { booksPublished: 20, booksReady: 26, booksV01: 0, catalogTotal: 19828, catalogEmergent: 2856, catalogLevel1: 5331, catalogImported: 50 },
    editionsByStatus: { in_review: 1 }, bundlesByStatus: { approved: 1 },
  }

  describe('GET', () => {
    it('adds the Play inventory, and reports a failed inventory read without failing the list', async () => {
      expect((await (await GET()).json())).toMatchObject({ inventory, inventoryError: null })
      mocks.inventory.mockRejectedValue(new Error('down'))
      const body = await (await GET()).json()
      expect(body.inventory).toBeNull()
      expect(body.inventoryError).toBe('Play 발행 재고를 읽지 못했습니다.')
      expect(body.candidates).toEqual([candidate])
    })

    it('returns sources in priority order, candidates, gates by ID and the actor', async () => {
      const response = await GET()
      expect(response.status).toBe(200)
      expect(response.headers.get('cache-control')).toBe('private, no-store')
      const body = await response.json()
      expect(body.sources.map((s: { id: string }) => s.id)).toEqual(['voa', 'storyweaver', 'bookdash', 'nasa', 'smithsonian', 'blender', 'pexels'])
      expect(body.sources[6].rightsChecks).toEqual(JSON.parse(JSON.stringify(PLAY_VIDEO_SOURCES.pexels.rightsChecks)))
      expect(body.candidates).toEqual([candidate])
      expect(body.gates).toEqual({ [candidateId]: { rights: { ok: true, issues: [] }, kids: { ok: false, issues: ['아이 적합성 판정 필요'] } } })
      expect(body.actorId).toBe(actorId)
    })

    it('is readable under the development bypass but reports no actor', async () => {
      mocks.guard.mockResolvedValue({ id: '00000000-0000-0000-0000-000000000000', email: null, role: 'admin' })
      mocks.bypass.mockReturnValue({ id: '00000000-0000-0000-0000-000000000000', email: null, role: 'admin' })
      const response = await GET()
      expect(response.status).toBe(200)
      expect((await response.json()).actorId).toBeNull()
    })

    it.each([401, 403])('passes a failed admin guard through: %s', async status => {
      mocks.guard.mockResolvedValue(NextResponse.json({ error: 'denied' }, { status }))
      expect((await GET()).status).toBe(status)
      expect(mocks.list).not.toHaveBeenCalled()
    })

    it('turns a DB read failure into 500, never an empty list', async () => {
      mocks.list.mockRejectedValue(new VideoSourceStoreError('영상 원천 후보를 읽지 못했습니다.'))
      const response = await GET()
      expect(response.status).toBe(500)
      expect(await response.json()).toEqual({ error: '영상 원천 후보를 읽지 못했습니다.' })
      expect(response.headers.get('cache-control')).toBe('private, no-store')
    })
  })

  describe('POST', () => {
    it('creates a candidate as the signed-in actor (201)', async () => {
      const response = await POST(send('POST', { input }))
      expect(response.status).toBe(201)
      expect(await response.json()).toEqual({ candidate })
      expect(mocks.create).toHaveBeenCalledWith(input, actorId)
      expect(response.headers.get('cache-control')).toBe('private, no-store')
    })

    it.each([401, 403])('stops a failed admin guard before reading the body: %s', async status => {
      mocks.guard.mockResolvedValue(NextResponse.json({ error: 'denied' }, { status }))
      expect((await POST(send('POST', { input }))).status).toBe(status)
      expect(mocks.create).not.toHaveBeenCalled()
    })

    it('rejects writes under the development bypass', async () => {
      mocks.bypass.mockReturnValue({ id: actorId, email: null, role: 'admin' })
      const response = await POST(send('POST', { input }))
      expect(response.status).toBe(403)
      expect(await response.json()).toEqual({ error: '실제 로그인이 필요합니다.' })
      expect(mocks.create).not.toHaveBeenCalled()
    })

    it.each(['https://outside.test', 'null', ''])('rejects cross-site or missing origin %j', async value => {
      expect((await POST(send('POST', { input }, { origin: value }))).status).toBe(403)
      expect(mocks.create).not.toHaveBeenCalled()
    })

    it('rejects an oversized declared body with 413', async () => {
      expect((await POST(send('POST', { input }, { 'content-length': String(64 * 1024 + 1) }))).status).toBe(413)
      expect(mocks.create).not.toHaveBeenCalled()
    })

    it('bounds actual streamed bytes even without a declared length', async () => {
      let cancelled = false
      const stream = new ReadableStream<Uint8Array>({ start(controller) { for (let i = 0; i < 70; i++) controller.enqueue(new Uint8Array(1024).fill(32)) }, cancel() { cancelled = true } })
      const request = new NextRequest(url, { method: 'POST', body: stream, headers: { origin, 'content-type': 'application/json' }, duplex: 'half' } as NonNullable<ConstructorParameters<typeof NextRequest>[1]>)
      expect((await POST(request)).status).toBe(413)
      expect(cancelled).toBe(true)
      expect(mocks.create).not.toHaveBeenCalled()
    })

    it.each([['bad json', '{nope'], ['array', '[]'], ['missing input', {}], ['extra field', { input, createdBy: 'x' }], ['input not object', { input: 'x' }]])('rejects %s with 400', async (_, body) => {
      expect((await POST(send('POST', body))).status).toBe(400)
      expect(mocks.create).not.toHaveBeenCalled()
    })

    it('maps validation errors to 400, duplicates to 409 and store failures to 500', async () => {
      mocks.create.mockRejectedValueOnce(new Error('Pexels 자료는 이 방식으로 쓸 수 없습니다.'))
      const invalid = await POST(send('POST', { input }))
      expect(invalid.status).toBe(400)
      expect(await invalid.json()).toEqual({ error: 'Pexels 자료는 이 방식으로 쓸 수 없습니다.' })
      mocks.create.mockRejectedValueOnce(new VideoSourceConflict('이미 등록된 원천 ID입니다.'))
      const dup = await POST(send('POST', { input }))
      expect(dup.status).toBe(409)
      expect(await dup.json()).toEqual({ error: '이미 등록된 원천 ID입니다.' })
      mocks.create.mockRejectedValueOnce(new VideoSourceStoreError('영상 원천 후보를 저장하지 못했습니다.'))
      expect((await POST(send('POST', { input }))).status).toBe(500)
    })
  })

  describe('PATCH', () => {
    it('edits content with { id, input }', async () => {
      const response = await PATCH(send('PATCH', { id: candidateId, input }))
      expect(response.status).toBe(200)
      expect(await response.json()).toEqual({ candidate })
      expect(mocks.update).toHaveBeenCalledWith(candidateId, input, actorId)
      expect(mocks.decide).not.toHaveBeenCalled()
    })

    it('applies a decision with { id, action, reason }', async () => {
      const response = await PATCH(send('PATCH', { id: candidateId, action: 'hold', reason: '배경 음악 권리 확인 대기' }))
      expect(response.status).toBe(200)
      expect((await response.json()).candidate.status).toBe('rights_ok')
      expect(mocks.decide).toHaveBeenCalledWith(candidateId, 'hold', actorId, '배경 음악 권리 확인 대기')
      expect(mocks.update).not.toHaveBeenCalled()
    })

    it('passes a missing reason as null', async () => {
      await PATCH(send('PATCH', { id: candidateId, action: 'screen' }))
      expect(mocks.decide).toHaveBeenCalledWith(candidateId, 'screen', actorId, null)
    })

    it('maps self-approval to 403', async () => {
      mocks.decide.mockRejectedValue(new Error('등록자는 승인할 수 없습니다. 다른 검수 계정이 승인합니다.'))
      const response = await PATCH(send('PATCH', { id: candidateId, action: 'approve' }))
      expect(response.status).toBe(403)
      expect(await response.json()).toEqual({ error: '등록자는 승인할 수 없습니다. 다른 검수 계정이 승인합니다.' })
    })

    it('maps gate failures to 400', async () => {
      mocks.decide.mockRejectedValue(new Error('아이 관문 미통과: 아이 적합성 판정 필요'))
      expect((await PATCH(send('PATCH', { id: candidateId, action: 'approve' }))).status).toBe(400)
    })

    it.each([
      ['stale write', new VideoSourceConflict('다른 작업자가 먼저 고쳤습니다. 새로 읽으세요.'), 409],
      ['tampered fingerprint', new VideoSourceIntegrityError(), 409],
      ['missing candidate', new VideoSourceNotFound(), 404],
      ['store failure', new VideoSourceStoreError('영상 원천 후보를 저장하지 못했습니다.'), 500],
    ] as const)('maps %s', async (_, error, status) => {
      mocks.update.mockRejectedValue(error)
      mocks.decide.mockRejectedValue(error)
      expect((await PATCH(send('PATCH', { id: candidateId, input }))).status).toBe(status)
      expect((await PATCH(send('PATCH', { id: candidateId, action: 'screen' }))).status).toBe(status)
    })

    it.each([
      ['bad id', { id: 'nope', action: 'screen' }],
      ['both input and action', { id: candidateId, input, action: 'screen' }],
      ['neither', { id: candidateId }],
      ['unknown action', { id: candidateId, action: 'publish' }],
      ['non-string reason', { id: candidateId, action: 'hold', reason: 42 }],
      ['extra field on decision', { id: candidateId, action: 'approve', reviewedBy: 'someone' }],
      ['extra field on edit', { id: candidateId, input, status: 'approved' }],
    ])('rejects %s with 400 before touching data', async (_, body) => {
      expect((await PATCH(send('PATCH', body))).status).toBe(400)
      expect(mocks.update).not.toHaveBeenCalled()
      expect(mocks.decide).not.toHaveBeenCalled()
    })

    it('rejects bypass writes and cross-site decisions', async () => {
      expect((await PATCH(send('PATCH', { id: candidateId, action: 'screen' }, { origin: 'https://outside.test' }))).status).toBe(403)
      mocks.bypass.mockReturnValue({ id: actorId, email: null, role: 'admin' })
      expect((await PATCH(send('PATCH', { id: candidateId, action: 'approve' }))).status).toBe(403)
      expect(mocks.decide).not.toHaveBeenCalled()
    })

    it('passes a 401 guard through', async () => {
      mocks.guard.mockResolvedValue(NextResponse.json({ error: 'Unauthorized' }, { status: 401 }))
      expect((await PATCH(send('PATCH', { id: candidateId, action: 'screen' }))).status).toBe(401)
      expect(mocks.decide).not.toHaveBeenCalled()
    })
  })
})

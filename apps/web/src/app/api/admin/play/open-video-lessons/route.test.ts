// apps/web/src/app/api/admin/play/open-video-lessons/route.test.ts
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { NextRequest, NextResponse } from 'next/server'

const mocks = vi.hoisted(() => ({ guard: vi.fn(), bypass: vi.fn(), list: vi.fn(), create: vi.fn(), review: vi.fn(), publish: vi.fn(), withdraw: vi.fn() }))
vi.mock('server-only', () => ({}))
vi.mock('@/lib/supabase/admin', () => ({ createAdminClient: vi.fn() }))
vi.mock('@/lib/auth/require-admin-api', () => ({ requireAdminApi: mocks.guard }))
vi.mock('@/lib/auth/dev-bypass', () => ({ devAdminBypass: mocks.bypass }))
vi.mock('@/lib/play-video-sources/lesson-server', async importOriginal => ({
  ...await importOriginal<typeof import('@/lib/play-video-sources/lesson-server')>(),
  listLessons: mocks.list,
  createLessonRevision: mocks.create,
  reviewLesson: mocks.review,
  publishLesson: mocks.publish,
  withdrawLesson: mocks.withdraw,
}))

import { LessonConflict, LessonForbidden, LessonIntegrityError, LessonNotFound, LessonStoreError } from '@/lib/play-video-sources/lesson-server'
import { GET, PATCH, POST } from './route'

const origin = 'http://localhost:3000'
const url = `${origin}/api/admin/play/open-video-lessons`
const actorId = '11111111-1111-4111-8111-111111111111'
const lessonId = 'bbbbbbbb-bbbb-4bbb-8bbb-000000000001'
const candidateId = 'aaaaaaaa-aaaa-4aaa-8aaa-000000000001'
const lesson = { id: lessonId, slug: 'ov-daily-dweebs', revision: 1, status: 'in_review' }
const draft = { slug: 'ov-daily-dweebs', titleKo: '강아지의 하루', media: {}, cues: [], credits: 'Blender Foundation' }
const evidence = { kind: 'human_review', checks: ['a1', 'b2', 'c3'] }

function send(method: 'POST' | 'PATCH', body: unknown, extra: Record<string, string> = {}) {
  return new NextRequest(url, { method, body: typeof body === 'string' ? body : JSON.stringify(body), headers: { origin, 'content-type': 'application/json', ...extra } })
}

describe('admin Play open video lessons API', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.guard.mockResolvedValue({ id: actorId, email: null, role: 'admin' })
    mocks.bypass.mockReturnValue(null)
    mocks.list.mockResolvedValue([lesson])
    mocks.create.mockResolvedValue(lesson)
    mocks.review.mockResolvedValue({ ...lesson, status: 'approved' })
    mocks.publish.mockResolvedValue({ ...lesson, status: 'published' })
    mocks.withdraw.mockResolvedValue({ ...lesson, status: 'withdrawn' })
  })

  describe('GET', () => {
    it('returns lessons and the actor with private no-store caching', async () => {
      const response = await GET()
      expect(response.status).toBe(200)
      expect(response.headers.get('cache-control')).toBe('private, no-store')
      expect(await response.json()).toEqual({ lessons: [lesson], actorId })
    })

    it('hides the actor under the dev bypass', async () => {
      mocks.bypass.mockReturnValue({ id: 'dev' })
      expect((await (await GET()).json()).actorId).toBeNull()
    })

    it('requires an admin and does not present DB errors as an empty list', async () => {
      mocks.guard.mockResolvedValueOnce(NextResponse.json({ error: 'Unauthorized' }, { status: 401 }))
      expect((await GET()).status).toBe(401)
      mocks.list.mockRejectedValueOnce(new LessonStoreError('down'))
      const response = await GET()
      expect(response.status).toBe(500)
      expect(await response.json()).toEqual({ error: '열린 영상 수업 목록을 읽지 못했습니다.' })
    })
  })

  describe('write guards', () => {
    it('rejects anonymous, dev-bypass and cross-origin writes before touching the store', async () => {
      mocks.guard.mockResolvedValueOnce(NextResponse.json({ error: 'Unauthorized' }, { status: 401 }))
      expect((await POST(send('POST', { draft, candidateId }))).status).toBe(401)
      mocks.bypass.mockReturnValueOnce({ id: 'dev' })
      const bypass = await POST(send('POST', { draft, candidateId }))
      expect(bypass.status).toBe(403)
      expect(await bypass.json()).toEqual({ error: '실제 로그인이 필요합니다.' })
      expect((await PATCH(send('PATCH', { id: lessonId, action: 'publish' }, { origin: 'https://evil.example' }))).status).toBe(403)
      expect(mocks.create).not.toHaveBeenCalled()
      expect(mocks.publish).not.toHaveBeenCalled()
    })

    it('limits bodies to 64KiB by declared length and by actual bytes', async () => {
      const declared = send('POST', { draft, candidateId }, { 'content-length': String(64 * 1024 + 1) })
      expect((await POST(declared)).status).toBe(413)
      const actual = await POST(send('POST', { draft: { ...draft, pad: 'x'.repeat(64 * 1024) }, candidateId }))
      expect(actual.status).toBe(413)
      expect(mocks.create).not.toHaveBeenCalled()
    })
  })

  describe('POST', () => {
    it('creates a revision for the actor and returns 201', async () => {
      const response = await POST(send('POST', { draft, candidateId }))
      expect(response.status).toBe(201)
      expect(response.headers.get('cache-control')).toBe('private, no-store')
      expect(await response.json()).toEqual({ lesson })
      expect(mocks.create).toHaveBeenCalledWith(draft, candidateId, actorId)
    })

    it('rejects malformed bodies, unknown keys and bad candidate IDs', async () => {
      expect((await POST(send('POST', '{oops'))).status).toBe(400)
      expect((await POST(send('POST', { draft, candidateId, status: 'published' }))).status).toBe(400)
      expect((await POST(send('POST', { draft: [], candidateId }))).status).toBe(400)
      expect((await POST(send('POST', { draft, candidateId: 'x' }))).status).toBe(400)
      expect(mocks.create).not.toHaveBeenCalled()
    })

    it('maps store errors to statuses without a false success', async () => {
      mocks.create.mockRejectedValueOnce(new Error('크레디트가 승인된 후보의 출처 표기와 글자 그대로 같아야 합니다.'))
      const bad = await POST(send('POST', { draft, candidateId }))
      expect(bad.status).toBe(400)
      expect(await bad.json()).toEqual({ error: '크레디트가 승인된 후보의 출처 표기와 글자 그대로 같아야 합니다.' })
      mocks.create.mockRejectedValueOnce(new LessonConflict('이 수업 ID는 다른 영상 후보에 묶여 있습니다.'))
      expect((await POST(send('POST', { draft, candidateId }))).status).toBe(409)
      mocks.create.mockRejectedValueOnce(new LessonNotFound('영상 원천 후보를 찾지 못했습니다.'))
      expect((await POST(send('POST', { draft, candidateId }))).status).toBe(404)
      mocks.create.mockRejectedValueOnce(new LessonStoreError('낱말 관문을 읽지 못했습니다.'))
      expect((await POST(send('POST', { draft, candidateId }))).status).toBe(500)
    })
  })

  describe('PATCH', () => {
    it('reviews with note and evidence', async () => {
      const response = await PATCH(send('PATCH', { id: lessonId, action: 'approve', note: '전편을 대조했습니다.', evidence }))
      expect(response.status).toBe(200)
      expect((await response.json()).lesson.status).toBe('approved')
      expect(mocks.review).toHaveBeenCalledWith(lessonId, 'approve', actorId, '전편을 대조했습니다.', evidence)
      await PATCH(send('PATCH', { id: lessonId, action: 'reject', note: '3번 자막이 늦습니다.', evidence }))
      expect(mocks.review).toHaveBeenLastCalledWith(lessonId, 'reject', actorId, '3번 자막이 늦습니다.', evidence)
    })

    it('returns 403 for self-review and 409 for integrity failures', async () => {
      mocks.review.mockRejectedValueOnce(new LessonForbidden('제작자는 검수할 수 없습니다. 다른 계정이 검수합니다.'))
      const self = await PATCH(send('PATCH', { id: lessonId, action: 'approve', note: '전편을 대조했습니다.', evidence }))
      expect(self.status).toBe(403)
      expect(await self.json()).toEqual({ error: '제작자는 검수할 수 없습니다. 다른 계정이 검수합니다.' })
      mocks.review.mockRejectedValueOnce(new LessonIntegrityError())
      expect((await PATCH(send('PATCH', { id: lessonId, action: 'approve', note: '전편을 대조했습니다.', evidence }))).status).toBe(409)
    })

    it('publishes and withdraws', async () => {
      const published = await PATCH(send('PATCH', { id: lessonId, action: 'publish' }))
      expect((await published.json()).lesson.status).toBe('published')
      expect(mocks.publish).toHaveBeenCalledWith(lessonId, actorId)
      const withdrawn = await PATCH(send('PATCH', { id: lessonId, action: 'withdraw', reason: '자막 오류를 발견했습니다.' }))
      expect((await withdrawn.json()).lesson.status).toBe('withdrawn')
      expect(mocks.withdraw).toHaveBeenCalledWith(lessonId, actorId, '자막 오류를 발견했습니다.')
    })

    it('rejects bad IDs, unknown actions, extra keys and missing text', async () => {
      expect((await PATCH(send('PATCH', { id: 'x', action: 'publish' }))).status).toBe(400)
      expect((await PATCH(send('PATCH', { id: lessonId, action: 'delete' }))).status).toBe(400)
      expect((await PATCH(send('PATCH', { id: lessonId, action: 'publish', reason: 'x' }))).status).toBe(400)
      expect((await PATCH(send('PATCH', { id: lessonId, action: 'approve', evidence }))).status).toBe(400)
      expect((await PATCH(send('PATCH', { id: lessonId, action: 'withdraw' }))).status).toBe(400)
      expect((await PATCH(send('PATCH', { id: lessonId, action: 'approve', note: '전편을 대조했습니다.', evidence, status: 'published' }))).status).toBe(400)
      expect(mocks.review).not.toHaveBeenCalled()
      expect(mocks.publish).not.toHaveBeenCalled()
      expect(mocks.withdraw).not.toHaveBeenCalled()
    })

    it('surfaces publish re-check failures as 400 and store failures as 500', async () => {
      mocks.publish.mockRejectedValueOnce(new Error('후보 관문을 다시 통과하지 못했습니다: 승인 상태가 아님'))
      const bad = await PATCH(send('PATCH', { id: lessonId, action: 'publish' }))
      expect(bad.status).toBe(400)
      expect(await bad.json()).toEqual({ error: '후보 관문을 다시 통과하지 못했습니다: 승인 상태가 아님' })
      mocks.publish.mockRejectedValueOnce(new LessonStoreError('영상 파일 존재를 확인하지 못했습니다.'))
      expect((await PATCH(send('PATCH', { id: lessonId, action: 'publish' }))).status).toBe(500)
    })
  })
})

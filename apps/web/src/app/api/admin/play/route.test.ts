// apps/web/src/app/api/admin/play/route.test.ts
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { NextRequest, NextResponse } from 'next/server'
const mocks = vi.hoisted(() => ({ guard: vi.fn(), action: vi.fn(), list: vi.fn(), requests: vi.fn(), story: vi.fn(), gates: vi.fn() }))
vi.mock('@/lib/auth/require-admin-api', () => ({ requireAdminApi: mocks.guard }))
vi.mock('@/lib/play-factory/server', () => ({ factoryAction: mocks.action, listFactoryDrafts: mocks.list, prepareFactoryMediaRequests: mocks.requests, prepareStoryProductionRequest: mocks.story, runPlayQualityGates: mocks.gates }))
import { GET, POST } from './route'
const spec = { id: 'sky-review', title: '하늘', islandId: 'sound-island', levelId: 'sound-level-1', levelOrder: 1, vLevel: 0, sourceUnitId: 'sky-things', words: ['sun', 'moon'] }
function request(body: unknown, origin = 'http://localhost:3200') { return new NextRequest('http://localhost:3200/api/admin/play', { method: 'POST', headers: { origin, 'Content-Type': 'application/json' }, body: JSON.stringify(body) }) }
describe('authenticated Play factory API', () => {
  beforeEach(() => { vi.clearAllMocks(); mocks.guard.mockResolvedValue({ id: 'admin' }); mocks.list.mockResolvedValue([]); mocks.action.mockResolvedValue({ id: 'draft' }); mocks.requests.mockReturnValue([]) })
  it('requires an active admin for reads and writes', async () => { mocks.guard.mockResolvedValue(NextResponse.json({ error: 'Unauthorized' }, { status: 401 })); expect((await GET()).status).toBe(401); expect((await POST(request({ action: 'save', spec }))).status).toBe(401); expect(mocks.action).not.toHaveBeenCalled(); expect(mocks.list).not.toHaveBeenCalled() })
  it('rejects cross-origin writes before server mutation', async () => { expect((await POST(request({ action: 'save', spec }, 'https://evil.example'))).status).toBe(403); expect(mocks.action).not.toHaveBeenCalled() })
  it('delegates only after authentication and returns actual saved row', async () => { const response = await POST(request({ action: 'save', spec })); expect(await response.json()).toEqual({ draft: { id: 'draft' } }); expect(mocks.action).toHaveBeenCalledWith('admin', { action: 'save', spec }) })
  it('runs shared quality gates under the same authenticated API without writing a draft', async () => { mocks.gates.mockResolvedValue([{ verdict: 'FAIL' }]); const response = await POST(request({ action: 'gates', id: 'draft' })); expect(await response.json()).toEqual({ rows: [{ verdict: 'FAIL' }] }); expect(mocks.gates).toHaveBeenCalledWith('draft'); expect(mocks.action).not.toHaveBeenCalled() })
  it('does not present DB read failures as empty inventory', async () => { mocks.list.mockRejectedValue(new Error('DB unavailable')); const response = await GET(); expect(response.status).toBe(503); expect(await response.json()).toEqual({ error: 'DB unavailable' }) })
  it('returns request artifacts without claiming generated media or writing draft', async () => { const response = await POST(request({ action: 'media_requests', spec })); expect((await response.json()).note).toContain('아닙니다'); expect(mocks.action).not.toHaveBeenCalled(); expect(mocks.requests).toHaveBeenCalled() })
  it('returns a private story production request without saving, generating or publishing', async () => {
    const brief = { id: 'pip-snack', revision: 1 }
    const artifact = { kind: 'play_picture_story_request', state: 'requested', brief_sha256: 'checked-hash' }
    mocks.story.mockResolvedValue(artifact)
    const response = await POST(request({ action: 'story_request', brief }))
    expect(response.status).toBe(200)
    expect(response.headers.get('cache-control')).toBe('private, no-store')
    expect(await response.json()).toEqual({ request: artifact, note: '제작 요청입니다. 파일 생성·저장·검수·발행 완료가 아닙니다.' })
    expect(mocks.story).toHaveBeenCalledWith(brief)
    expect(mocks.action).not.toHaveBeenCalled()
    expect(mocks.requests).not.toHaveBeenCalled()
  })
  it('guards story production requests against anonymous and cross-origin callers', async () => {
    mocks.guard.mockResolvedValueOnce(NextResponse.json({ error: 'Unauthorized' }, { status: 401 }))
    expect((await POST(request({ action: 'story_request', brief: {} }))).status).toBe(401)
    expect((await POST(request({ action: 'story_request', brief: {} }, 'https://evil.example'))).status).toBe(403)
    expect(mocks.story).not.toHaveBeenCalled()
    expect(mocks.action).not.toHaveBeenCalled()
  })
  it('rejects missing origin, oversized story bodies and declared oversized requests before preparing artifacts', async () => {
    const noOrigin = new NextRequest('http://localhost:3200/api/admin/play', { method: 'POST', body: JSON.stringify({ action: 'story_request' }) })
    expect((await POST(noOrigin)).status).toBe(403)
    expect((await POST(request({ action: 'story_request', brief: { excess: 'x'.repeat(500_001) } }))).status).toBe(413)
    const oversizedHeader = request({ action: 'story_request', brief: {} })
    oversizedHeader.headers.set('content-length', '500001')
    expect((await POST(oversizedHeader)).status).toBe(413)
    expect(mocks.story).not.toHaveBeenCalled()
  })
  it('surfaces story validation and live dictionary failures without false generated assets', async () => {
    mocks.story.mockRejectedValue(new Error('kid_safe gate failed'))
    const response = await POST(request({ action: 'story_request', brief: {} }))
    expect(response.status).toBe(400)
    expect(await response.json()).toEqual({ error: 'kid_safe gate failed' })
    expect(mocks.action).not.toHaveBeenCalled()
  })
  it('rejects oversized JSON and rejected word gates without invoking writes', async () => { expect((await POST(request({ action: 'save', spec, excess: 'x'.repeat(500_001) }))).status).toBe(413); mocks.requests.mockRejectedValue(new Error('kid_safe gate failed')); expect((await POST(request({ action: 'media_requests', spec: {} }))).status).toBe(400); expect(mocks.action).not.toHaveBeenCalled() })
  it('surfaces validation and save failure without a false successful draft', async () => { mocks.action.mockRejectedValue(new Error('stale revision')); const response = await POST(request({ action: 'publish' })); expect(response.status).toBe(400); expect(await response.json()).toEqual({ error: 'stale revision' }) })
})

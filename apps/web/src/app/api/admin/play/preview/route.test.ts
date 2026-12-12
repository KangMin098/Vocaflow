// apps/web/src/app/api/admin/play/preview/route.test.ts
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { NextRequest, NextResponse } from 'next/server'
const mocks = vi.hoisted(() => ({ guard: vi.fn(), draft: vi.fn(), record: vi.fn() }))
vi.mock('@/lib/auth/require-admin-api', () => ({ requireAdminApi: mocks.guard }))
vi.mock('@/lib/play-factory/server', () => ({ getFactoryDraft: mocks.draft, recordFactoryPreview: mocks.record }))
import { POST } from './route'
const questions = Array.from({ length: 5 }, (_, i) => ({ id: `q-${i}`, answer: 'sun', choices: [{ word: 'sun' }, { word: 'moon' }] }))
const activities = Array.from({ length: 5 }, (_, d) => Array.from({ length: 5 }, (_, a) => ({ id: `d${d}-a${a}` })))
const body = { id: 'draft', revision: 1, hash: 'current-hash', orientation: 'landscape', completed: activities.flat().map(a => a.id), answers: questions.map(q => ({ questionId: q.id, choiceWord: 'sun' })) }
function request(value: unknown, agent = 'Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Version/17.0 Mobile/15E148 Safari/604.1') { return new NextRequest('http://localhost:3200/api/admin/play/preview', { method: 'POST', headers: { origin: 'http://localhost:3200', 'user-agent': agent }, body: JSON.stringify(value) }) }
describe('Play actual renderer preview attestation', () => {
  beforeEach(() => { vi.clearAllMocks(); mocks.guard.mockResolvedValue({ id: 'admin' }); mocks.draft.mockResolvedValue({ id: 'draft', revision: 1, spec: { id: 'unit' }, manifest_sha256: 'current-hash', manifest: { courses: activities.map(rows => ({ unitId: 'unit', activities: rows })), quizzes: [{ unitId: 'unit', questions }] } }); mocks.record.mockResolvedValue({}) })
  it('never records an unauthenticated preview', async () => { mocks.guard.mockResolvedValue(NextResponse.json({}, { status: 403 })); expect((await POST(request(body))).status).toBe(403); expect(mocks.record).not.toHaveBeenCalled() })
  it('requires all five days in exact activity order', async () => { expect((await POST(request({ ...body, completed: body.completed.slice(1) }))).status).toBe(400); expect((await POST(request({ ...body, completed: [...body.completed].reverse() }))).status).toBe(400); expect(mocks.record).not.toHaveBeenCalled() })
  it('server validates quiz identity and all five responses', async () => { expect((await POST(request({ ...body, answers: body.answers.slice(1) }))).status).toBe(400); expect((await POST(request({ ...body, answers: body.answers.map(a => ({ ...a, choiceWord: 'invalid' })) }))).status).toBe(400); expect(mocks.record).not.toHaveBeenCalled() })
  it('does not treat Chrome flow completion as iPad WebKit acceptance', async () => { const response = await POST(request(body, 'Mozilla AppleWebKit Chrome/140.0 Safari')); expect(await response.json()).toEqual({ recorded: false }); expect(mocks.record).not.toHaveBeenCalled() })
  it('records only a complete current iPad flow with authenticated actor and orientation', async () => { expect(await (await POST(request(body))).json()).toEqual({ recorded: true }); expect(mocks.record).toHaveBeenCalledWith('admin', 'draft', 1, 'current-hash', 'landscape') })
  it('rejects a stale preview revision/hash without writing', async () => { expect((await POST(request({ ...body, hash: 'old' }))).status).toBe(400); expect((await POST(request({ ...body, revision: 2 }))).status).toBe(400); expect(mocks.record).not.toHaveBeenCalled() })
})

// apps/web/src/app/api/admin/csat/local-production/route.test.ts
import { NextRequest, NextResponse } from 'next/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
const mock = vi.hoisted(() => ({ guard: vi.fn(), execute: vi.fn() }))
vi.mock('@/lib/auth/require-admin-api', () => ({ requireAdminApi: mock.guard }))
vi.mock('@/lib/textbook/local-sample-production', async (original) => {
  const actual = await original<typeof import('@/lib/textbook/local-sample-production')>()
  return { ...actual, LocalSampleProduction: class { execute = mock.execute } }
})
import { POST } from './route'
const request = (headers: Record<string, string> = {}, body = '{}') => new NextRequest('http://localhost/api/admin/csat/local-production', { method: 'POST', headers: { Origin: 'http://localhost', 'Content-Type': 'application/json', ...headers }, body })
beforeEach(() => { vi.stubEnv('NODE_ENV', 'development'); mock.guard.mockResolvedValue({ id: '11111111-1111-4111-8111-111111111111' }); mock.execute.mockResolvedValue({ status: 'ok' }); mock.execute.mockClear() })
afterEach(() => { vi.unstubAllEnvs() })
describe('private development production API', () => {
  it('enforces guard, same origin, JSON and incremental byte limits before execution', async () => {
    mock.guard.mockResolvedValueOnce(NextResponse.json({}, { status: 403 }))
    expect((await POST(request())).status).toBe(403)
    expect((await POST(request({ Origin: 'https://other' }))).status).toBe(403)
    expect((await POST(request({ 'Content-Type': 'text/plain' }))).status).toBe(415)
    expect((await POST(request({}, 'x'.repeat(600001)))).status).toBe(413)
    expect((await POST(request({}, '{'))).status).toBe(400)
    expect(mock.execute).not.toHaveBeenCalled()
  })
  it('fails closed outside local development and supplies only guarded identity', async () => {
    vi.stubEnv('NODE_ENV', 'production')
    expect((await POST(request())).status).toBe(503)
    vi.stubEnv('NODE_ENV', 'development')
    const result = await POST(request({}, '{"action":"resume"}'))
    expect(result.status).toBe(200)
    expect(result.headers.get('cache-control')).toBe('no-store')
    expect(mock.execute).toHaveBeenCalledWith('11111111-1111-4111-8111-111111111111', { action: 'resume' })
  })
})

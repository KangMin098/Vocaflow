// apps/web/src/app/api/kids/usage/__tests__/route.test.ts
import { beforeEach, describe, expect, it, vi } from 'vitest'
const actions = vi.hoisted(() => ({ begin: vi.fn(), tick: vi.fn() }))
vi.mock('@/app/kids/_data/rewards-actions', () => ({ beginKidsUsage: actions.begin, recordKidsUsage: actions.tick }))
vi.mock('server-only', () => ({}))
import * as route from '../route'
const origin = 'http://localhost:3200', url = `${origin}/api/kids/usage`
const childId = '10000000-0000-4000-8000-000000000001', sessionId = '20000000-0000-4000-8000-000000000002'
const begin = { childId, operation: 'begin', sessionId }
const tick = { childId, operation: 'tick', sessionId, sequence: 1, active: true }
const request = (body: unknown, extra: Record<string, string> = {}) => new Request(url, { method: 'POST', headers: { origin, 'content-type': 'application/json', ...extra }, body: JSON.stringify(body) })

describe('Kids usage same-origin POST transport', () => {
  beforeEach(() => { vi.clearAllMocks(); actions.begin.mockResolvedValue({ sessionId, nextSequence: 1 }); actions.tick.mockResolvedValue({ limitMinutes: 30, usedSeconds: 15, remainingSeconds: 1785, limitReached: false, mayStartCourse: true, mayContinueCourse: true, mayStartFreeActivity: true }) })
  it('returns direct begin payload without caching and invokes existing authenticated action', async () => {
    const response = await route.POST(request(begin))
    expect(response.status).toBe(200); expect(response.headers.get('cache-control')).toBe('no-store')
    expect(await response.json()).toEqual({ sessionId, nextSequence: 1 })
    expect(actions.begin).toHaveBeenCalledWith(childId, sessionId)
  })
  it('returns confirmed budget directly for a strictly typed heartbeat', async () => {
    const response = await route.POST(request(tick, { 'content-type': 'application/json; charset=utf-8' }))
    expect(response.status).toBe(200); expect((await response.json()).usedSeconds).toBe(15)
    expect(actions.tick).toHaveBeenCalledWith(childId, sessionId, 1, true)
  })
  it.each(['https://elsewhere.test', 'null', 'http://localhost:3201', ''])('rejects non-matching Origin %s before mutation', async (value) => {
    const response = await route.POST(request(begin, { origin: value }))
    expect(response.status).toBe(403); expect(actions.begin).not.toHaveBeenCalled()
  })
  it('rejects missing Origin', async () => {
    const req = request(begin); req.headers.delete('origin')
    expect((await route.POST(req)).status).toBe(403)
    expect(actions.begin).not.toHaveBeenCalled()
  })
  it.each([null, [], {}, { ...begin, operation: 'other' }, { ...begin, admin: true }, { ...begin, sequence: 1 }, { ...tick, active: 'true' }, { ...tick, sequence: 0 }, { ...tick, sequence: 1.5 }, { ...tick, sequence: 1000001 }, { ...tick, startedAt: 'yesterday' }, { ...begin, childId: 'invalid' }, { ...begin, sessionId: 'invalid' }])('rejects malformed shape or extra keys %#', async body => {
    expect((await route.POST(request(body))).status).toBe(400)
    expect(actions.begin).not.toHaveBeenCalled(); expect(actions.tick).not.toHaveBeenCalled()
  })
  it('rejects non-JSON, invalid JSON and invalid UTF-8 before any action', async () => {
    expect((await route.POST(request(begin, { 'content-type': 'text/plain' }))).status).toBe(400)
    const options = { method: 'POST', headers: { origin, 'content-type': 'application/json' } }
    expect((await route.POST(new Request(url, { ...options, body: '{' }))).status).toBe(400)
    expect((await route.POST(new Request(url, { ...options, body: new Uint8Array([0xff]) }))).status).toBe(400)
    expect(actions.begin).not.toHaveBeenCalled()
  })
  it('enforces 4096 bytes even without or with lying Content-Length', async () => {
    expect((await route.POST(request(begin, { 'content-length': '4097' }))).status).toBe(400)
    expect((await route.POST(request(begin, { 'content-length': '-1' }))).status).toBe(400)
    const body = ' '.repeat(4096) + JSON.stringify(begin)
    expect((await route.POST(new Request(url, { method: 'POST', headers: { origin, 'content-type': 'application/json', 'content-length': '1' }, body }))).status).toBe(400)
    expect(actions.begin).not.toHaveBeenCalled()
  })
  it.each(['login required', 'unowned child', 'receipt conflict'])('preserves action denial with generic response: %s', async reason => {
    actions.begin.mockRejectedValue(new Error(reason))
    const response = await route.POST(request(begin))
    expect(response.status).toBe(403); expect(response.headers.get('cache-control')).toBe('no-store')
    expect(await response.json()).toEqual({ error: 'Usage request unavailable' })
  })
  // OPTIONS 는 패드 앱 교차 출처 사전 요청(상태를 바꾸지 않는다). 변경 동작은 여전히 POST 하나뿐.
  it('exports no mutating GET or other route methods', () => { expect(Object.keys(route).sort()).toEqual(['OPTIONS', 'POST']) })
})

// apps/web/src/lib/play-api/__tests__/play-api.test.ts
import { beforeEach, describe, expect, it, vi } from 'vitest'

const supabaseCreate = vi.hoisted(() => vi.fn())
vi.mock('server-only', () => ({}))
vi.mock('next/headers', () => ({ cookies: async () => ({ getAll: () => [], get: () => undefined, set: () => {} }) }))
vi.mock('@supabase/supabase-js', () => ({ createClient: supabaseCreate }))

import { PLAY_COMMAND_NAMES, type PlayCommands } from '@/lib/play-port/contract'
import { createHttpClient, PlayApiFailure } from '@/lib/play-port/http'
import { configurePlayEndpoint, playFetch } from '@/lib/play-port/endpoint'
import { playRequest, runPlayRequest } from '../context'
import { createIdempotencyStore, IdempotencyConflict } from '../idempotency'
import { corsHeaders, handleCommand, handleSnapshot, PlayAuthRejected, versionBelow, type PlayApiDeps } from '../handler'
import { createClient } from '@/lib/supabase/server'

const TOKEN = 'eyJhbGciOiJIUzI1NiJ9.payload-part.signature'
const CHILD = '11111111-2222-4333-8444-555555555555'

/** 서버 액션 자리에 넣는 가짜 동작: 받은 인자와 함께 결과를 돌려준다(두 입구 결과 비교용). */
function fakeCommands() {
  const calls: Array<{ name: string; args: unknown[]; context: ReturnType<typeof playRequest> }> = []
  const commands = Object.fromEntries(PLAY_COMMAND_NAMES.map(name => [name, async (...args: unknown[]) => {
    calls.push({ name, args, context: playRequest() })
    return { name, echo: args, stars: args.length }
  }])) as unknown as PlayCommands
  return { commands, calls }
}

const deps: PlayApiDeps = { verify: async () => { const context = playRequest(); if (context?.token !== TOKEN) throw new PlayAuthRejected(); return 'guardian-1' } }

/** httpPort 의 fetch 를 실제 라우트 처리기로 바로 잇는다(네트워크 없이 HTTP 경계 전체를 지난다). */
function wire(commands: PlayCommands) {
  return vi.fn(async (path: string, init: RequestInit = {}) => {
    const headers = new Headers(init.headers)
    headers.set('Authorization', `Bearer ${TOKEN}`)
    const request = new Request(`http://play.test${path}`, { ...init, headers })
    const name = path.replace('/api/play/v1/', '')
    return handleCommand(request, name, commands, deps)
  }) as unknown as typeof playFetch
}

describe('play api v1 — both ports give the same result', () => {
  it('every command returns over HTTP exactly what the server action returns', async () => {
    const direct = fakeCommands(), viaHttp = fakeCommands()
    const http = createHttpClient({ childId: () => CHILD, fetcher: wire(viaHttp.commands) })
    const sample: Record<string, unknown[]> = { saveProgress: [CHILD, 'course-1', 'rev-1', 3, { correct: true }], submitUnitQuiz: [CHILD, 'unit-1', 'rev', 1, [{ id: 'q1', word: 'cat' }]] }
    for (const name of PLAY_COMMAND_NAMES) {
      const args = sample[name] ?? [CHILD]
      const expected = await (direct.commands[name] as unknown as (...a: unknown[]) => Promise<unknown>)(...args)
      const actual = await (http.port[name] as unknown as (...a: unknown[]) => Promise<unknown>)(...args)
      expect(actual).toEqual(expected)
    }
    // 서버 쪽 동작은 패드 요청 맥락(토큰·고른 아이) 안에서 돌았다
    expect(viaHttp.calls.every(call => call.context?.token === TOKEN && call.context.childId === CHILD)).toBe(true)
    expect(direct.calls.every(call => call.context === null)).toBe(true)
  })

  it('a wifi retry with the same key gives stars once', async () => {
    const { commands, calls } = fakeCommands()
    let drops = 1
    const inner = wire(commands)
    const flaky = vi.fn(async (path: string, init?: RequestInit) => {
      const response = await inner(path, init)
      if (drops-- > 0) throw new TypeError('network dropped after the server handled it')
      return response
    }) as unknown as typeof playFetch
    const http = createHttpClient({ childId: () => CHILD, fetcher: flaky, newKey: () => 'key-aaaaaaaa-1' })
    await expect(http.port.beginBookRead(CHILD, 'course-1', 'rev-1', 'read-1')).resolves.toMatchObject({ name: 'beginBookRead' })
    expect(flaky).toHaveBeenCalledTimes(2)
    expect(calls.filter(call => call.name === 'beginBookRead')).toHaveLength(1)
  })
})

describe('play api v1 — gate', () => {
  let commands: PlayCommands
  beforeEach(() => { commands = fakeCommands().commands })
  const post = (name: string, init: { auth?: string | null; key?: string; child?: string; body?: string; origin?: string } = {}) => {
    const headers = new Headers({ 'Content-Type': 'application/json' })
    if (init.auth !== null) headers.set('Authorization', init.auth ?? `Bearer ${TOKEN}`)
    if (init.key) headers.set('Idempotency-Key', init.key)
    if (init.child) headers.set('X-Play-Child', init.child)
    if (init.origin) headers.set('Origin', init.origin)
    return new Request(`http://play.test/api/play/v1/${name}`, { method: 'POST', headers, body: init.body ?? JSON.stringify({ args: [CHILD] }) })
  }
  const code = async (response: Response) => ((await response.json()) as { error: { code: string } }).error.code

  it('refuses without a bearer token (cookies are never accepted here)', async () => {
    const response = await handleCommand(post('reloadRewards', { auth: null }), 'reloadRewards', commands, deps)
    expect(response.status).toBe(401)
    expect(await code(response)).toBe('unauthorized')
  })
  it('refuses a token Supabase does not accept', async () => {
    const response = await handleCommand(post('reloadRewards', { auth: 'Bearer abcdefghijklmnopqrstuvwxyz' }), 'reloadRewards', commands, deps)
    expect(response.status).toBe(401)
  })
  it('refuses unknown commands, bad bodies, bad child ids, oversized bodies', async () => {
    expect((await handleCommand(post('dropTables'), 'dropTables', commands, deps)).status).toBe(404)
    expect((await handleCommand(post('reloadRewards', { body: '{"args":"x"}' }), 'reloadRewards', commands, deps)).status).toBe(400)
    expect((await handleCommand(post('reloadRewards', { body: 'not json' }), 'reloadRewards', commands, deps)).status).toBe(400)
    expect((await handleCommand(post('reloadRewards', { child: 'not-a-uuid' }), 'reloadRewards', commands, deps)).status).toBe(400)
    expect((await handleCommand(post('reloadRewards', { key: 'bad key!' }), 'reloadRewards', commands, deps)).status).toBe(400)
    expect((await handleCommand(post('reloadRewards', { body: JSON.stringify({ args: ['x'.repeat(70_000)] }) }), 'reloadRewards', commands, deps)).status).toBe(413)
  })
  it('the same key with a different body is a conflict, not a second write', async () => {
    const first = await handleCommand(post('setDailyLimit', { key: 'conflict-key-1', body: JSON.stringify({ args: [CHILD, 20] }) }), 'setDailyLimit', commands, deps)
    expect(first.status).toBe(200)
    const second = await handleCommand(post('setDailyLimit', { key: 'conflict-key-1', body: JSON.stringify({ args: [CHILD, 90] }) }), 'setDailyLimit', commands, deps)
    expect(second.status).toBe(409)
  })
  it('server errors come back as a closed code without the server message', async () => {
    const broken = { ...commands, reloadRewards: async () => { throw new Error('secret internal detail') } } as PlayCommands
    const response = await handleCommand(post('reloadRewards'), 'reloadRewards', broken, deps)
    const text = await response.text()
    expect(response.status).toBe(500)
    expect(text).not.toContain('secret')
  })
  it('only the pad app origins get CORS', () => {
    expect(corsHeaders(post('x', { origin: 'capacitor://localhost' }))['Access-Control-Allow-Origin']).toBe('capacitor://localhost')
    expect(corsHeaders(post('x', { origin: 'https://evil.example' }))['Access-Control-Allow-Origin']).toBeUndefined()
  })
  it('snapshots run inside the pad request context', async () => {
    const request = new Request('http://play.test/api/play/v1/home', { headers: { Authorization: `Bearer ${TOKEN}`, 'X-Play-Child': CHILD } })
    const response = await handleSnapshot(request, deps, async () => ({ seen: playRequest() }))
    expect(await response.json()).toEqual({ data: { seen: { token: TOKEN, childId: CHILD, guardianGrant: null } } })
  })
})

describe('play api v1 — pieces', () => {
  it('idempotency forgets failures so a retry can succeed', async () => {
    const store = createIdempotencyStore(() => 0)
    await expect(store.run('g', 'c', 'k1', 'f', async () => { throw new Error('x') })).rejects.toThrow()
    await Promise.resolve()
    await expect(store.run('g', 'c', 'k1', 'f', async () => 7)).resolves.toBe(7)
    await expect(store.run('g', 'c', 'k1', 'other', async () => 8)).rejects.toBeInstanceOf(IdempotencyConflict)
  })
  it('one guardian flooding keys cannot push out another guardian protection', async () => {
    const store = createIdempotencyStore(() => 0, { perGuardian: 3, guardians: 10 })
    const once = vi.fn(async () => 'star')
    await store.run('calm', 'beginBookRead', 'keep-me', 'f', once)
    for (let index = 0; index < 50; index++) await store.run('flood', 'beginBookRead', `k-${index}`, 'f', async () => index)
    expect(store.size('flood')).toBe(3)
    await store.run('calm', 'beginBookRead', 'keep-me', 'f', once)
    expect(once).toHaveBeenCalledTimes(1)
  })
  it('an auth outage is retryable, not a logout', async () => {
    const down: PlayApiDeps = { verify: async () => { throw new Error('network') } }
    const request = new Request('http://play.test/api/play/v1/home', { headers: { Authorization: `Bearer ${TOKEN}` } })
    const response = await handleSnapshot(request, down, async () => ({}))
    expect(response.status).toBe(503)
    expect(await response.json()).toEqual({ error: { code: 'unavailable', retryable: true } })
  })
  it('compares app versions', () => {
    expect(versionBelow('1.2.3', '1.3.0')).toBe(true)
    expect(versionBelow('1.3.0', '1.3.0')).toBe(false)
    expect(versionBelow('2.0.0', '1.9.9')).toBe(false)
    expect(versionBelow(null, '0.0.1')).toBe(true)
  })
  it('server client uses the bearer token only inside a pad request', async () => {
    const getUser = vi.fn(async (jwt?: string) => ({ data: { user: jwt ? { id: 'g' } : null }, error: null }))
    supabaseCreate.mockReturnValue({ auth: { getUser } })
    await runPlayRequest({ token: TOKEN, childId: null }, async () => {
      const client = await createClient()
      await client.auth.getUser()
    })
    expect(supabaseCreate).toHaveBeenCalledWith(expect.any(String), expect.any(String), expect.objectContaining({ global: { headers: { Authorization: `Bearer ${TOKEN}` } } }))
    expect(getUser).toHaveBeenCalledWith(TOKEN)
  })
  it('http port maps server failures to a closed error', async () => {
    configurePlayEndpoint({ baseUrl: '' })
    const fetcher = vi.fn(async () => new Response(JSON.stringify({ error: { code: 'unauthorized', retryable: false } }), { status: 401 })) as unknown as typeof playFetch
    const http = createHttpClient({ childId: () => null, fetcher })
    await expect(http.port.reloadRewards(CHILD)).rejects.toMatchObject({ code: 'unauthorized' })
    const offline = createHttpClient({ childId: () => null, fetcher: vi.fn(async () => { throw new TypeError('down') }) as unknown as typeof playFetch })
    await expect(offline.port.reloadRewards(CHILD)).rejects.toBeInstanceOf(PlayApiFailure)
  })
})

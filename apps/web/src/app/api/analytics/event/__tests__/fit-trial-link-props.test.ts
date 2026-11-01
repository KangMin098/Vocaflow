// apps/web/src/app/api/analytics/event/__tests__/fit-trial-link-props.test.ts
// @vitest-environment node
// 수신구 — 연결 동의 두 이벤트. 관문(FIT_TRIAL_LINK_ENABLED) 꺼짐이면 세션 · 서비스 클라이언트를 만들기 전에 버리고,
// 켜져 있어도 정확한 속성({} · { action: 열거형 })만 넣는다. 언제나 204. 기존 체험 이벤트 · 다른 이벤트는 그대로.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const h = vi.hoisted(() => ({
  insert: vi.fn(async () => ({ error: null as null | { message: string } })),
  service: vi.fn(),
  session: vi.fn(),
}))
vi.mock('@supabase/supabase-js', () => ({
  createClient: (...a: unknown[]) => {
    h.service(...a)
    return { from: () => ({ insert: h.insert }) }
  },
}))
vi.mock('@/lib/supabase/server', () => ({
  createClient: async () => {
    h.session()
    return { auth: { getUser: async () => ({ data: { user: { id: 'u-session' } } }) } }
  },
}))

import { trialLinkPropsValid } from '@/lib/analytics/events'
import { POST } from '../route'

let ip = 0
const send = (body: unknown) =>
  POST(
    new Request('http://x/api/analytics/event', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-forwarded-for': `10.1.0.${++ip}` },
      body: JSON.stringify(body),
    }),
  )

const ACTIONS = ['claim', 'decline', 'withdraw', 'status', 'abandon'] as const
const BAD_ACTION_PROPS: unknown[] = [
  { action: 'claim', extra: 1 },
  { action: 'claim', token: 'abc' },
  { action: 'other' },
  { action: 'CLAIM' },
  { action: 1 },
  { action: null },
  { action: ['claim'] },
  { action: { v: 'claim' } },
  { account: 'x' },
  { linkId: 'l1' },
  { item: 3 },
  {},
  [],
]

beforeEach(() => {
  h.insert.mockClear()
  h.service.mockClear()
  h.session.mockClear()
  process.env.NEXT_PUBLIC_SUPABASE_URL = 'http://127.0.0.1:9'
  process.env.SUPABASE_SERVICE_ROLE_KEY = 'test-only'
})
afterEach(() => {
  delete process.env.FIT_TRIAL_LINK_ENABLED
})

describe('trialLinkPropsValid — 정확한 검사', () => {
  it('다른 이름은 해당 없음(null)', () => {
    expect(trialLinkPropsValid('fit_trial_opened', {})).toBeNull()
    expect(trialLinkPropsValid('fit_sheet_opened', { words: 3 })).toBeNull()
  })
  it('opened 는 {} 만', () => {
    expect(trialLinkPropsValid('fit_trial_link_opened', {})).toBe(true)
    for (const p of [{ a: 1 }, { action: 'claim' }, { s: 'x' }, [], null, 'x'])
      expect(trialLinkPropsValid('fit_trial_link_opened', p)).toBe(false)
  })
  it('action 은 열거형 다섯 개만, 키 하나만', () => {
    for (const a of ACTIONS) expect(trialLinkPropsValid('fit_trial_link_action', { action: a })).toBe(true)
    for (const p of BAD_ACTION_PROPS) expect(trialLinkPropsValid('fit_trial_link_action', p)).toBe(false)
  })
})

describe('관문 꺼짐(기본) — 세션 · 서비스 클라이언트 0회', () => {
  for (const v of [undefined, '', '0', 'false', 'true', ' 1']) {
    it(`FIT_TRIAL_LINK_ENABLED=${JSON.stringify(v)} → 두 이벤트 모두 버림 · 204`, async () => {
      if (v === undefined) delete process.env.FIT_TRIAL_LINK_ENABLED
      else process.env.FIT_TRIAL_LINK_ENABLED = v
      const r1 = await send({ name: 'fit_trial_link_opened', props: {}, surface: 'fit' })
      const r2 = await send({ name: 'fit_trial_link_action', props: { action: 'claim' }, surface: 'fit' })
      expect([r1.status, r2.status]).toEqual([204, 204])
      expect(h.session).not.toHaveBeenCalled()
      expect(h.service).not.toHaveBeenCalled()
      expect(h.insert).not.toHaveBeenCalled()
    })
  }
  it('꺼져 있어도 기존 체험 이벤트는 그대로 넣는다', async () => {
    await send({ name: 'fit_trial_opened', props: {} })
    expect(h.insert).toHaveBeenCalledTimes(1)
  })
})

describe('관문 켜짐 — 정확한 속성만 넣는다', () => {
  beforeEach(() => {
    process.env.FIT_TRIAL_LINK_ENABLED = '1'
  })
  it('opened + {} → 넣는다(주체는 세션에서)', async () => {
    const r = await send({ name: 'fit_trial_link_opened', props: {}, surface: 'fit', user_id: 'forged' })
    expect(r.status).toBe(204)
    expect(h.insert).toHaveBeenCalledWith({ user_id: 'u-session', event: 'fit_trial_link_opened', surface: 'fit', meta: {} })
  })
  for (const action of ACTIONS) {
    it(`action ${action} → 넣는다`, async () => {
      await send({ name: 'fit_trial_link_action', props: { action } })
      expect(h.insert).toHaveBeenCalledWith(expect.objectContaining({ event: 'fit_trial_link_action', meta: { action } }))
    })
  }
  it('opened + 속성 있음 → 세션 · 클라이언트 전에 버린다', async () => {
    for (const props of [{ action: 'claim' }, { token: 'abc' }, { n: 1 }]) {
      expect((await send({ name: 'fit_trial_link_opened', props })).status).toBe(204)
    }
    expect(h.session).not.toHaveBeenCalled()
    expect(h.insert).not.toHaveBeenCalled()
  })
  it('action 잘못된 속성(추가 키 · 자유 문자열 · 식별자 · 모르는 행동) → 버린다', async () => {
    for (const props of BAD_ACTION_PROPS) {
      expect((await send({ name: 'fit_trial_link_action', props })).status).toBe(204)
    }
    expect(h.insert).not.toHaveBeenCalled()
  })
  it('insert 실패도 204(동의 흐름을 막지 않는다)', async () => {
    h.insert.mockResolvedValueOnce({ error: { message: 'check violation' } })
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const r = await send({ name: 'fit_trial_link_action', props: { action: 'decline' } })
    expect(r.status).toBe(204)
    warn.mockRestore()
  })
  it('다른 이벤트 규칙은 그대로(fit_sheet_opened words)', async () => {
    await send({ name: 'fit_sheet_opened', props: { words: 3 } })
    expect(h.insert).toHaveBeenCalledTimes(1)
  })
})

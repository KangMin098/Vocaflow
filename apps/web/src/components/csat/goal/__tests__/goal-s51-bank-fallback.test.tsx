// apps/web/src/components/csat/goal/__tests__/goal-s51-bank-fallback.test.tsx
//
// S51(작업 F B-W1) — 교재 조회 하나가 실패해도 목표 · 지도 · 계획 · 저장된 기록은 그대로 그리고, 교재 자리에서만 실패와 「교재 다시 불러오기」 를 말한다.
//   ① 서버: loadBankViewSafe — bank_products_for 가 `TypeError: fetch failed` 로 실패하면 FAILED_BANK · 정상이면 loadBankView 와 같은 값
//   ② 화면: failed 교재 → 실패 상자 · 칸/계획/이번 주 자리의 말 · 나머지는 그대로 / 정상 교재 → 그런 말 없음
//   ③ 다시 불러오기: 연결 실패 · 오류 응답 · 또 실패 → null(말 그대로) · 회복 → 교재
import { describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))
vi.mock('@/lib/supabase/server', () => ({ createClient: async () => { throw new Error('시험에서는 쓰지 않는다') } }))

import { offerOf, offersForCell } from '@/lib/csat/map/v5/bank'
import { FAILED_BANK, loadBankView, loadBankViewSafe, type BankView } from '@/lib/csat/map/v5/bank-server'

import { bankAgain, GoalReachScreen } from '../GoalReachScreen'
import { renderScreen, VIEW } from './bank-golden.fixture'

const P = '11111111-2222-4333-8444-555555555555'
const row = { id: P, title: '주제 · 요지 연습 1', basis: 'kice3', map_task: 'R3', item_types: ['topic', 'main_point'], units: 2, lessons_per_unit: 4, items_per_lesson: 2, lesson_minutes: 9, passage_band: 'in', passage_vl_avg: 3.1, edition: 1 }
const offer = offersForCell([offerOf(row)!], 'kice3', 'R3-D2')[0]

function db(fail: 'none' | 'fetch' | 'error') {
  return {
    rpc: async (name: string) => {
      if (name === 'bank_products_for' && fail === 'fetch') throw new TypeError('fetch failed')
      if (name === 'bank_products_for' && fail === 'error') return { data: null, error: { message: 'canceling statement due to statement timeout' } }
      return { data: name === 'bank_products_for' ? [row] : [], error: null }
    },
  } as never
}

describe('① 서버 — 교재 읽기만 실패', () => {
  const view = { lines: VIEW.lines, progress: null }
  it('연결 실패(TypeError: fetch failed) · DB 오류 응답이면 FAILED_BANK — 던지지 않는다', async () => {
    const err = vi.spyOn(console, 'error').mockImplementation(() => {})
    await expect(loadBankView(db('fetch'), 'kice3', view, {})).rejects.toThrow('fetch failed') // 전에는 이것이 화면 전체를 지웠다
    expect(await loadBankViewSafe(db('fetch'), 'kice3', view, {})).toEqual(FAILED_BANK)
    expect(await loadBankViewSafe(db('error'), 'kice3', view, {})).toEqual(FAILED_BANK)
    expect(err).toHaveBeenCalledWith('[csat-goal-bank]', expect.anything())
    err.mockRestore()
  })
  it('정상이면 loadBankView 와 같은 값 · failed 없음', async () => {
    const ok = await loadBankViewSafe(db('none'), 'kice3', view, {})
    expect(ok).toEqual(await loadBankView(db('none'), 'kice3', view, {}))
    expect(ok.failed).toBeUndefined()
    expect(ok.offers['R3-D2']?.[0]?.id).toBe(P)
  })
})

describe('② 화면 — 교재 자리만 실패를 말한다', () => {
  it('failed 교재: 실패 상자 · 다시 불러오기 단추 · 칸 · 계획 줄 · 이번 주 자리의 말 / 지도 · 계획 · 한 것 표시는 그대로', () => {
    const html = renderScreen(GoalReachScreen as never, { bank: FAILED_BANK })
    expect(html).toContain('data-testid="bank-failed"')
    expect(html).toContain('목표 · 지도 · 계획과 저장된 기록은 그대로예요')
    expect(html).toContain('data-testid="bank-reload"')
    expect(html).toContain('data-testid="gap-bank-failed"')
    expect(html).toContain('data-testid="week-bank-failed"')
    expect(html).toMatch(/data-testid="plan-no-offer-R3-D2">교재를 지금 불러오지 못했어요/)
    // 「이 칸의 교재가 없다」 로 잘못 말하지 않는다
    expect(html).not.toContain('data-testid="gap-no-offer"')
    for (const id of ['data-testid="plan"', 'data-testid="next-step"', 'id="plan-h"']) expect(html).toContain(id)
  })
  it('정상 교재 · 교재 없음(null)에는 실패 말이 없다', () => {
    const ok: BankView = { offers: { 'R3-D2': [offer] }, week: null, lessons: {} }
    for (const bank of [ok, null]) {
      const html = renderScreen(GoalReachScreen as never, { bank })
      expect(html).not.toContain('bank-failed')
      expect(html).not.toContain('week-bank-failed')
    }
  })
})

describe('③ 교재 다시 불러오기(bankAgain)', () => {
  const res = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })
  const good: BankView = { offers: { 'R3-D2': [offer] }, week: null, lessons: {} }
  it('연결 실패 · 오류 응답 · 교재 또 실패 · 교재 없음 → null', async () => {
    expect(await bankAgain((async () => { throw new TypeError('fetch failed') }) as never)).toBeNull()
    expect(await bankAgain((async () => res(500, { error: 'x' })) as never)).toBeNull()
    expect(await bankAgain((async () => res(200, { bank: FAILED_BANK })) as never)).toBeNull()
    expect(await bankAgain((async () => res(200, { bank: null })) as never)).toBeNull()
  })
  it('한 번 실패한 뒤 다시 누르면 회복 — 교재 부분만 받는다', async () => {
    let n = 0
    const get = (async (url: string, init?: RequestInit) => { n++; expect(url).toBe('/api/csat/goal-reach'); expect(init?.cache).toBe('no-store'); return n === 1 ? res(200, { bank: FAILED_BANK }) : res(200, { view: {}, bank: good }) }) as never
    expect(await bankAgain(get)).toBeNull()
    expect(await bankAgain(get)).toEqual(good)
  })
})

// apps/web/src/components/csat/goal/__tests__/goal-s57-retry-fail-focus.test.tsx
//
// S57(작업 F B-W25) — 「교재 다시 불러오기」 가 또 실패하면 초점이 문서 처음(body)으로 빠졌다.
// 원인: 불러오는 동안 단추를 disabled 로 바꿨다 — 초점을 가진 단추가 disabled 가 되면 브라우저가 초점을 body 로 보낸다.
//   ① 단추는 disabled 대신 aria-disabled(+ 진행 중 클릭은 무시) — 초점이 단추에 남는다 · 맨 위(다음에 할 것) · 아래 실패 상자 둘 다
//   ② 또 실패하면 누른 그 단추로 초점(이미 거기 있으면 그대로) — focusAfterRetryFail
//   ③ 진행 중 중복 요청 막기(bankInFlight) · 성공 초점(S54 focusAfterBank)은 그대로
import fs from 'node:fs'
import path from 'node:path'

import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

import { FAILED_BANK } from '@/lib/csat/map/v5/bank-server'

import { focusAfterBank, focusAfterRetryFail, GoalReachScreen, NextStepBankFailed } from '../GoalReachScreen'
import { renderScreen } from './bank-golden.fixture'

const SRC = fs.readFileSync(path.resolve(__dirname, '../GoalReachScreen.tsx'), 'utf8')

describe('① 불러오는 동안에도 단추는 초점을 잃지 않는다', () => {
  it('맨 위 단추: 불러오는 중 = aria-disabled · disabled 아님 · 누름 처리 없음', () => {
    const onRetry = vi.fn()
    const el = NextStepBankFailed({ retry: 'loading', onRetry })
    const html = renderToStaticMarkup(el)
    expect(html).toMatch(/<button[^>]*aria-disabled="true"[^>]*data-testid="next-step-bank-reload"/)
    expect(html).not.toMatch(/<button[^>]*\sdisabled=""[^>]*data-testid="next-step-bank-reload"/)
  })
  it('맨 위 단추: 다시 실패(again) · 처음(idle)에는 aria-disabled 없음', () => {
    for (const retry of ['idle', 'again'] as const) {
      expect(renderToStaticMarkup(<NextStepBankFailed retry={retry} onRetry={() => {}} />)).not.toContain('aria-disabled="')
    }
  })
  it('아래 실패 상자의 단추도 같은 방식(disabled 쓰지 않음)', () => {
    const html = renderScreen(GoalReachScreen as never, { bank: FAILED_BANK })
    expect(html).toContain('data-testid="bank-reload"')
    expect(html).not.toMatch(/<button[^>]*\sdisabled=""[^>]*data-testid="(next-step-)?bank-reload"/)
    expect(SRC).not.toContain("disabled={retry === 'loading'}")
    expect(SRC.split("onClick={retry === 'loading' ? undefined : onRetry}").length - 1).toBe(2)
  })
})

describe('② 또 실패하면 누른 단추로', () => {
  function doc(present: string[], active: string | null = null) {
    const focused: string[] = []
    const els = new Map(present.map((id) => [id, { id, focus: () => focused.push(id) }]))
    const query = (q: string) => els.get(/data-testid="([^"]+)"/.exec(q)?.[1] ?? '') ?? null
    return { focused, querySelector: query, activeElement: active ? els.get(active) ?? null : null } as unknown as Pick<Document, 'querySelector' | 'activeElement'> & { focused: string[] }
  }
  it('맨 위에서 눌렀으면 맨 위 단추 · 아래에서 눌렀으면 아래 단추', () => {
    const d1 = doc(['next-step-bank-reload', 'bank-reload'])
    expect(focusAfterRetryFail('top', d1)).toBe('next-step-bank-reload')
    expect(d1.focused).toEqual(['next-step-bank-reload'])
    const d2 = doc(['next-step-bank-reload', 'bank-reload'])
    expect(focusAfterRetryFail('box', d2)).toBe('bank-reload')
    expect(d2.focused).toEqual(['bank-reload'])
  })
  it('이미 그 단추에 있으면 다시 focus 하지 않는다 · 단추가 없으면 아무것도 하지 않는다', () => {
    const d = doc(['next-step-bank-reload'], 'next-step-bank-reload')
    expect(focusAfterRetryFail('top', d)).toBe('next-step-bank-reload')
    expect(d.focused).toEqual([])
    expect(focusAfterRetryFail('box', doc([]))).toBeNull()
  })
})

describe('③ 중복 요청 막기 · 성공 경로는 그대로', () => {
  it('진행 중이면 다시 보내지 않고, 끝나면(성공 · 실패 모두) 풀린다', () => {
    const fn = SRC.slice(SRC.indexOf('const reloadBank = useCallback'), SRC.indexOf('const chooseBasis'))
    expect(fn).toContain('if (bankInFlight.current) return')
    expect(fn).toContain('bankAgain().finally(() => { bankInFlight.current = false })')
    expect(fn).toContain('focusAfterRetryFail(from)')
    expect(fn).toContain('focusAfterBank(from)') // S54 성공 초점
  })
  it('S54 성공 초점 함수는 그대로 export', () => {
    expect(typeof focusAfterBank).toBe('function')
  })
})

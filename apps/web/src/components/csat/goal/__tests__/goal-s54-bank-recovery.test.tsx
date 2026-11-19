// apps/web/src/components/csat/goal/__tests__/goal-s54-bank-recovery.test.tsx
//
// S54 — 교재 조회 실패에서 복구까지(작업 F B-W21 · B-W22). B-W1(S51)의 「교재 다시 불러오기」 를 그대로 쓴다.
//   ① B-W21: 맨 위 「다음에 할 것」 안에서 교재 실패 이유와 다시 불러오기 단추에 닿는다 · 교재가 없다고 말하지 않는다 · 정상이면 그런 줄 없음
//   ② B-W22: 다시 불러오기에 성공하면 초점이 문서 처음으로 빠지지 않는다 — 맨 위에서 눌렀으면 「다음에 할 것」 링크, 상자에서 눌렀으면 「채울 칸」 제목
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import { FAILED_BANK } from '@/lib/csat/map/v5/bank-server'

import { BANK_BACK_SAYS, focusAfterBank, GoalReachScreen, NextStepBankFailed } from '../GoalReachScreen'
import { renderScreen } from './bank-golden.fixture'

describe('① B-W21 — 「다음에 할 것」 에서 교재 실패와 다시 불러오기', () => {
  it('실패: 다음에 할 것 상자 안 · 링크 다음 · 실패 상자(지도 아래)보다 앞에 이유와 단추', () => {
    const html = renderScreen(GoalReachScreen as never, { bank: FAILED_BANK })
    const top = html.indexOf('data-testid="next-step"')
    const link = html.indexOf('data-testid="next-step-link"')
    const here = html.indexOf('data-testid="next-step-bank-failed"')
    const reload = html.indexOf('data-testid="next-step-bank-reload"')
    const map = html.indexOf('data-testid="bank-failed"')
    expect(top).toBeGreaterThan(0)
    expect(here).toBeGreaterThan(link)
    expect(reload).toBeGreaterThan(here)
    expect(map).toBeGreaterThan(reload) // 아래 상자는 그대로 남는다
    expect(html.slice(here, reload)).toContain('교재를 지금 불러오지 못해')
    // 교재가 없다고 해석하지 않는다(B-W1 의 실패를 되살리지 않는다)
    expect(html).not.toContain('data-testid="gap-no-offer"')
    expect(html.slice(top, map)).not.toContain('교재 아직 없어요')
  })
  it('정상 교재 · 교재 없음(null)이면 그런 줄 없음', () => {
    expect(renderScreen(GoalReachScreen as never)).not.toContain('next-step-bank-failed')
    expect(renderScreen(GoalReachScreen as never, { bank: null })).not.toContain('next-step-bank-failed')
  })
  it('다시 실패 · 불러오는 중의 말', () => {
    const again = renderToStaticMarkup(<NextStepBankFailed retry="again" onRetry={() => {}} />)
    expect(again).toContain('data-testid="next-step-bank-again"')
    expect(again).toMatch(/role="status"/)
    const loading = renderToStaticMarkup(<NextStepBankFailed retry="loading" onRetry={() => {}} />)
    expect(loading).toMatch(/aria-disabled="true"[^>]*data-testid="next-step-bank-reload"[^>]*>불러오는 중/) // S57 — disabled 는 초점을 떨어뜨린다
  })
})

describe('② B-W22 — 복구 뒤 초점', () => {
  function doc(ids: string[]) {
    const focused: string[] = []
    const attrs: Record<string, string> = {}
    const el = (id: string, tagName: string) => ({ tagName, hasAttribute: (a: string) => `${id}:${a}` in attrs, setAttribute: (a: string, v: string) => { attrs[`${id}:${a}`] = v }, focus: () => focused.push(id) })
    const sel: Record<string, [string, string]> = { '[data-testid="next-step-link"]': ['next-step-link', 'A'], '#gap-h': ['gap-h', 'H2'] }
    const query = (q: string) => { const hit = sel[q]; return hit && ids.includes(hit[0]) ? el(hit[0], hit[1]) : null }
    return { focused, attrs, querySelector: query } as unknown as Pick<Document, 'querySelector'> & { focused: string[]; attrs: Record<string, string> }
  }
  it('맨 위에서 눌렀으면 다음에 할 것 링크로', () => {
    const d = doc(['next-step-link', 'gap-h'])
    expect(focusAfterBank('top', d)).toBe('next-step-link')
    expect(d.focused).toEqual(['next-step-link'])
  })
  it('실패 상자에서 눌렀으면 돌아온 교재가 놓인 채울 칸 제목으로', () => {
    const d = doc(['next-step-link', 'gap-h'])
    expect(focusAfterBank('box', d)).toBe('gap-h')
    expect(d.focused).toEqual(['gap-h'])
    expect(d.attrs['gap-h:tabindex']).toBe('-1') // 제목이 초점을 받을 수 있게 그때만
  })
  it('링크가 없으면 채울 칸 제목으로 · 둘 다 없으면 아무것도 하지 않는다', () => {
    expect(focusAfterBank('top', doc(['gap-h']))).toBe('gap-h')
    expect(focusAfterBank('top', doc([]))).toBeNull()
  })
  it('초점 대상이 화면에 있다 · 복구 알림 말', () => {
    const html = renderScreen(GoalReachScreen as never)
    expect(html).toContain('<h2 id="gap-h"')
    expect(html).toContain('data-testid="next-step-link"')
    expect(BANK_BACK_SAYS).toContain('다시 불러왔어요')
  })
})

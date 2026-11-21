// apps/web/src/components/csat/goal/__tests__/goal-s66-bank-aux.test.tsx
// S66 ②㉡ — 교재 풀이 칸 보조 한 줄. 서버가 bank.aux 를 내려 줄 때(스위치 켬)만 채울 칸 아래 그리고, 없으면 지금 그대로.
// 교재 없는 화면 고정본(goal-screen-no-bank.golden.html)은 bank-screen.test 가 그대로 지킨다.
import { describe, expect, it } from 'vitest'

import type { BankView } from '@/lib/csat/map/v5/bank-server'

import { GoalReachScreen } from '../GoalReachScreen'
import { renderScreen, VIEW } from './bank-golden.fixture'

const cell = VIEW.gap!.order[0].cell
const empty: BankView = { offers: {}, week: null, lessons: {} }

describe('교재 풀이 칸 보조 한 줄(S66 ②㉡)', () => {
  it('aux 가 있으면 그 채울 칸 아래에만 한 줄', () => {
    const html = renderScreen(GoalReachScreen as never, { bank: { ...empty, aux: { [cell]: { n: 10, right: 9 } } } satisfies BankView })
    expect(html).toContain(`data-testid="bank-aux-${cell}">교재에서는 이 칸을 안정적으로 맞히고 있어요(최근 2주 · 10문항 중 9개) — 칸 상태는 다음 응답지로 확인해요</span>`)
    expect(html.match(/data-testid="bank-aux-/g)).toHaveLength(1)
  })
  it('aux 가 없으면(스위치 꺼짐) 줄이 없고 화면이 글자까지 같다', () => {
    const off = renderScreen(GoalReachScreen as never, { bank: empty })
    expect(off).not.toContain('bank-aux-')
    const on = renderScreen(GoalReachScreen as never, { bank: { ...empty, aux: { [cell]: { n: 10, right: 9 } } } satisfies BankView })
    expect(on.replace(/<span[^>]*data-testid="bank-aux-[^"]*">[^<]*<\/span>/, '')).toBe(off)
  })
})

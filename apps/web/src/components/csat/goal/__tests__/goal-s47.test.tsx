// apps/web/src/components/csat/goal/__tests__/goal-s47.test.tsx
// S47 — 정확히 맞는 교재가 없는 칸의 「실제 기출 유형 구성」 한 줄(CSAT_MAP_CELL_MIX=1 일 때 서버가 bank.mix 로 내려 준다).
// 화면은 받은 줄만 그린다 — 없으면 지금 그대로.
import { describe, expect, it } from 'vitest'

import type { BankView } from '@/lib/csat/map/v5/bank-server'
import { cellMixSays } from '@/lib/csat/map/v5/bank'
import { composeGoalReach } from '@/lib/csat/map/v5/compose'
import { base, items, rec } from '@/lib/csat/map/v5/__tests__/bases.fixtures'
import type { CellId } from '@/lib/csat/map/v5/definition'

import { GoalReachScreen } from '../GoalReachScreen'
import { renderScreen } from './bank-golden.fixture'

const sheet = rec('a', '2026-10-30', 'kice3', [items('R3-D1', 1, 3), items('R2-D2', 1, 3)])
const view = composeGoalReach(base({ records: [sheet] }))

describe('칸 구성 한 줄(S47)', () => {
  const cell = view.lines.find((l) => !l.closed && !l.cell.startsWith('L'))!.cell as CellId
  const say = cellMixSays('kice3', cell) ?? '이 칸의 실제 기출 문항(10개)은 순서 50% · 문장 넣기 50%이에요 — 앱 밖에서 연습할 때 이 유형의 기출을 골라요.'
  const render = (mix?: Record<string, string>) => renderScreen(GoalReachScreen as never, { initial: view, bank: { offers: {}, week: null, lessons: {}, ...(mix ? { mix } : {}) } satisfies BankView })
  it('받으면 계획 줄 · 채울 칸의 「교재 없음」 말 아래에 그린다', () => {
    const html = render({ [cell]: say })
    expect(html).toContain(`data-testid="cell-mix-${cell}">${say}`)
    if (view.gap?.order.some((g) => g.cell === cell)) expect(html).toContain(`data-testid="gap-cell-mix-${cell}">${say}`)
  })
  it('받지 않으면(스위치 꺼짐) 지금 그대로', () => {
    const html = render()
    expect(html).not.toContain('cell-mix-')
    expect(html).toBe(renderScreen(GoalReachScreen as never, { initial: view, bank: { offers: {}, week: null, lessons: {} } satisfies BankView }))
  })
})

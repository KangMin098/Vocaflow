// apps/web/src/components/csat/goal/__tests__/goal-s40.test.tsx
// S40 · v5-canon-1.14 — 채울 칸에서 약한 칸이 앞 · 확인할 칸이 뒤(S-6) · 3~4문항은 「안정(문항 적음)」(S-7). 화면 글자로 고정한다.
import { describe, expect, it } from 'vitest'

import { composeGoalReach } from '@/lib/csat/map/v5/compose'
import { base, items, rec } from '@/lib/csat/map/v5/__tests__/bases.fixtures'

import { GoalReachScreen } from '../GoalReachScreen'
import { renderScreen } from './bank-golden.fixture'

// R3-D2 1/4 = 비어 있음(약한 칸) · R2-D2 4/4 = 안정(문항 적음)(확인할 칸) · V2-D2 2문항 = 자료 부족(확인할 칸)
const view = composeGoalReach(base({ records: [rec('s40', '2026-10-30', 'kice3', [items('R3-D2', 1, 3), items('R2-D2', 4, 0), items('V2-D2', 2, 0)])] }))
const html = renderScreen(GoalReachScreen as never, { initial: view })
const kinds = [...html.matchAll(/data-kind="(weak|confirm)" data-testid="gap-cell" data-cell="([A-Z0-9-]+)"/g)].map((m) => [m[2], m[1]])

describe('S40 — 약한 칸 · 확인할 칸 · 안정(문항 적음)', () => {
  it('약한 칸이 모두 앞 · 확인할 칸이 모두 뒤 · 확인할 칸도 채울 칸에 남는다', () => {
    const firstConfirm = kinds.findIndex(([, k]) => k === 'confirm')
    expect(kinds[0]).toEqual(['R3-D2', 'weak'])
    expect(firstConfirm).toBeGreaterThan(0)
    expect(kinds.slice(firstConfirm).every(([, k]) => k === 'confirm')).toBe(true)
    expect(kinds).toContainEqual(['R2-D2', 'confirm'])
    expect(kinds).toContainEqual(['V2-D2', 'confirm'])
  })
  it('3~4문항에서 맞히면 「안정(문항 적음)」 · 5문항이 되면 확인된다고 말한다', () => {
    const li = html.match(/data-cell="R2-D2">([\s\S]*?)<\/li>/)![1]
    expect(li).toContain('<span class="font-semibold">확인할 칸</span> · 연결 · 흐름 · 난도 2단계 — 안정(문항 적음) · 4문항 중 4개 맞힘')
    expect(li).toContain('맞히고 있지만 문항이 4개뿐이에요 — 5문항이 모이면 안정인지 확인돼요. 약한 칸 뒤에 두었어요.')
    const v2 = html.match(/data-cell="V2-D2">([\s\S]*?)<\/li>/)![1]
    expect(v2).toContain('응답지에서 이 칸 문항이 아직 3개가 안 돼요 — 다음 응답지에서 확인될 칸이에요.')
  })
  it('「판정」 낱말을 쓰지 않는다', () => {
    expect(html).not.toMatch(/판정/)
  })
})

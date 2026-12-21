// apps/web/src/components/layout/__tests__/flow-next-band.test.ts
import { describe, expect, it } from 'vitest'

import { nextFlow, wantsFlowBand } from '@/components/layout/FlowNextBand'
import { NAV_GROUPS } from '@/components/layout/sidebar-config'

describe('nextFlow — 다음 흐름 단계', () => {
  it('흐름 밖(오늘 · 기록)이면 첫 단계로 잇는다', () => {
    for (const p of ['/hub', '/dashboard', '/plan']) {
      const n = nextFlow(p)!
      expect(n.step).toBe(1)
      expect(n.label).toBe(NAV_GROUPS[0].label)
      expect(n.href).toBe(NAV_GROUPS[0].items[0].href)
    }
  })

  it('각 단계는 바로 다음 단계를 가리키고 문구는 그 단계의 says 그대로다', () => {
    NAV_GROUPS.slice(0, -1).forEach((g, i) => {
      const n = nextFlow(g.items[0].href)!
      expect(n.step).toBe(i + 2)
      expect(n.label).toBe(NAV_GROUPS[i + 1].label)
      expect(n.says).toBe(NAV_GROUPS[i + 1].says)
    })
  })

  it('마지막 단계는 기록으로 잇는다', () => {
    const last = NAV_GROUPS[NAV_GROUPS.length - 1]
    expect(nextFlow(last.items[0].href)!.href).toBe('/dashboard')
  })

  it('하위 경로도 같은 단계로 본다', () => {
    const g = NAV_GROUPS[1]
    expect(nextFlow(g.items[0].href + '/x')!.label).toBe(NAV_GROUPS[2].label)
  })

  it('허브 · 서가 · 기록에만 띠를 두고 세션 · 플레이 · 작업 공간에는 두지 않는다', () => {
    for (const p of ['/hub', '/curriculum', '/library', '/library/books', '/wordvault', '/practice', '/dashboard', '/reports']) expect(wantsFlowBand(p)).toBe(true)
    for (const p of ['/text/abc', '/wordvault/study', '/play/cascade', '/dictate/session', '/library/books/xyz', '/csat']) expect(wantsFlowBand(p)).toBe(false)
  })
})

describe('bandIsWide — 띠 폭은 본문 시작선을 따른다', () => {
  it('1440 전체 폭 화면은 넓은 띠', async () => {
    const { bandIsWide } = await import('../FlowNextBand')
    for (const p of ['/library', '/library/books', '/wordvault', '/practice', '/dashboard']) expect(bandIsWide(p)).toBe(true)
  })
  it('오늘 · 계획 · 리포트 · 서가 하위(스크립트 등)는 기본 띠', async () => {
    const { bandIsWide } = await import('../FlowNextBand')
    for (const p of ['/hub', '/plan', '/reports', '/library/scripts', '/wordvault/browse']) expect(bandIsWide(p)).toBe(false)
  })
})

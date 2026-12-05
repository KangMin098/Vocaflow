// apps/web/src/lib/csat/bundles/__tests__/progress.test.ts
//
// 묶음 목록의 「이어서 할 묶음」 · 끝난 뒤 권유(지시문 8 §3) · 메뉴 갈래가 스위치 뒤에 있는지.
import { describe, expect, it } from 'vitest'

import { MENUS, navOf } from '../../nav-v3'
import { continueBundle, nextBundleAfter, type BundleEntry, type BundleProgress } from '../progress'

const e = (id: string, typeId: string): BundleEntry => ({ id, typeId, typeLabel: typeId, exams: [], papers: [] })
const ENTRIES = [e('purpose-01', 'R-PURPOSE'), e('purpose-02', 'R-PURPOSE'), e('blank-01', 'R-BLANK'), e('order-01', 'R-ORDER')]

describe('묶음 진행', () => {
  it('하다 만 묶음(가장 최근)이 먼저, 없으면 아직 안 한 첫 묶음, 다 끝났으면 null', () => {
    const p: BundleProgress = { 'purpose-01': { s: 'done', at: 1 }, 'blank-01': { s: 'started', at: 5 }, 'order-01': { s: 'started', at: 3 } }
    expect(continueBundle(ENTRIES, p)?.id).toBe('blank-01')
    expect(continueBundle(ENTRIES, { 'purpose-01': { s: 'done', at: 1 } })?.id).toBe('purpose-02')
    const all = Object.fromEntries(ENTRIES.map((x) => [x.id, { s: 'done' as const, at: 1 }]))
    expect(continueBundle(ENTRIES, all)).toBeNull()
  })

  it('끝낸 뒤 — 같은 유형 다음 묶음, 없으면 다른 유형 중 아직 안 한 것', () => {
    const p: BundleProgress = { 'purpose-01': { s: 'done', at: 1 } }
    expect(nextBundleAfter(ENTRIES, p, 'purpose-01')?.id).toBe('purpose-02')
    const q: BundleProgress = { 'blank-01': { s: 'done', at: 1 }, 'purpose-01': { s: 'started', at: 2 } }
    expect(nextBundleAfter(ENTRIES, q, 'blank-01')?.id).toBe('purpose-02')
  })

  it('메뉴 — 「유형 연습」 아래 묶음 갈래는 스위치 표시가 있고, /csat/bundle 이 그 자리다', () => {
    const tab = MENUS.find((m) => m.id === 'kice')!.tabs.find((t) => t.id === 'practice')!
    expect(tab.subs?.find((s) => s.id === 'bundle')).toMatchObject({ href: '/csat/bundle', flag: 'bundles' })
    const place = navOf('/csat/bundle')
    expect(place.tab?.id).toBe('practice')
    expect(place.sub?.id).toBe('bundle')
  })
})

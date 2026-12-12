// apps/web/src/lib/csat/__tests__/nav-v3-bundles.test.ts
//
// 지시 10 P5 — 묶음 스위치가 켜지면 「기출 익히기」 첫 길은 묶음 목록, 옛 해부는 메뉴에서 빠지고 주소는 이동한다.
import { describe, expect, it } from 'vitest'

import { bundlesSwitch } from '@/lib/csat/bundles/load'
import { MENUS, dissectRedirect, menuHref, tabView, visibleSubs } from '@/lib/csat/nav-v3'

const kice = MENUS.find((m) => m.id === 'kice')!
const tab = (id: string) => kice.tabs.find((t) => t.id === id)!

describe('묶음 스위치와 메뉴', () => {
  it('개발 환경은 기본 켜짐 · 0 이면 끔 · 그 밖은 1 일 때만', () => {
    expect(bundlesSwitch(undefined, 'development')).toBe(true)
    expect(bundlesSwitch('0', 'development')).toBe(false)
    expect(bundlesSwitch(undefined, 'production')).toBe(false)
    expect(bundlesSwitch('1', 'production')).toBe(true)
    expect(bundlesSwitch(undefined, 'test')).toBe(false)
  })

  it('「기출 익히기」 첫 길 — 켜지면 묶음 목록', () => {
    expect(menuHref(kice, true)).toBe('/csat/bundle')
    expect(menuHref(kice, false)).toBe('/csat/browse')
    for (const m of MENUS.filter((x) => x.id !== 'kice')) expect(menuHref(m, true)).toBe(m.href)
  })

  it('켜지면 옛 해부 갈래를 빼고 묶음 갈래를 보인다', () => {
    const d = tab('dissect')
    expect(visibleSubs(d, true).map((s) => s.id)).toEqual(['listening'])
    expect(visibleSubs(d, false).map((s) => s.id)).toEqual(['dissect', 'listening'])
    expect(tabView(d, true)).toEqual({ label: '듣기', href: '/csat/listening' })
    expect(tabView(d, false).href).toBe('/csat/dissect')
    expect(visibleSubs(tab('practice'), true).map((s) => s.id)).toContain('bundle')
    expect(visibleSubs(tab('practice'), false).map((s) => s.id)).not.toContain('bundle')
  })

  it('닫힌 해부 주소 — 문항이면 그 문항, 아니면 묶음 목록', () => {
    expect(dissectRedirect('2026-28')).toBe('/csat/item/2026-28')
    expect(dissectRedirect(undefined)).toBe('/csat/bundle')
    expect(dissectRedirect('../x')).toBe('/csat/bundle')
  })
})

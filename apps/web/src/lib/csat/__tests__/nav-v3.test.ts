// apps/web/src/lib/csat/__tests__/nav-v3.test.ts
import { readdirSync, statSync } from 'node:fs'
import { join, relative, sep } from 'node:path'
import { describe, expect, it } from 'vitest'

import { MENUS, navOf, navV3On } from '../nav-v3'

const APP = join(__dirname, '../../../app/(app)/csat')
const pages = (dir: string): string[] => readdirSync(dir).flatMap((n) => {
  const p = join(dir, n)
  if (statSync(p).isDirectory()) return n === '__tests__' ? [] : pages(p)
  return n === 'page.tsx' ? [p] : []
})
const routeOf = (file: string) => ('/csat/' + relative(APP, file).split(sep).slice(0, -1).join('/')).replace(/\/$/, '').replace(/\[[^\]]+\]/g, 'x')

describe('메뉴 v3', () => {
  it('네 메뉴 · 탭 구성', () => {
    expect(MENUS.map((m) => m.label)).toEqual(['오늘', '학습지도', '기출 익히기', '내 기준 노트'])
    expect(MENUS.map((m) => m.tabs.length)).toEqual([0, 4, 4, 3])
  })
  it('모든 /csat 화면이 메뉴 하나에 닿고, 예상한 메뉴다', () => {
    const want: Record<string, string> = {
      '/csat': 'today', '/csat/space': 'today', '/csat/goal': 'map', '/csat/goal/lesson/x/x': 'map', '/csat/map-plan': 'map',
      '/csat/browse': 'kice', '/csat/item/x': 'kice', '/csat/practice': 'kice', '/csat/practice/x': 'kice', '/csat/patterns': 'kice',
      '/csat/learn/x': 'kice', '/csat/factory/x': 'kice', '/csat/dissect': 'kice', '/csat/listening': 'kice', '/csat/bundle': 'kice', '/csat/bundle/x': 'kice',
      '/csat/formulas': 'note', '/csat/criteria': 'note', '/csat/record': 'note', '/csat/diagnosis': 'note', '/csat/diagnosis/attempts/new': 'note', '/csat/pilot': 'today',
    }
    const routes = pages(APP).map(routeOf)
    for (const r of routes) expect([r, navOf(r).menu.id]).toEqual([r, want[r]])
  })
  it('쿼리 탭', () => {
    expect(navOf('/csat', '?view=continue').tab?.id).toBe('continue')
    expect(navOf('/csat', '?need=killer').tab?.id).toBe('find')
    expect(navOf('/csat/goal', '?tab=record').tab?.id).toBe('record')
    expect(navOf('/csat/goal', '?tab=inputs').sub?.id).toBe('inputs')
    expect(navOf('/csat/goal', '?tab=zzz').tab?.id).toBe('path')
    expect(navOf('/csat/listening').sub?.id).toBe('listening')
  })
  it('스위치 — 0 만 끔', () => {
    expect(navV3On(undefined)).toBe(true)
    expect(navV3On('1')).toBe(true)
    expect(navV3On('0')).toBe(false)
  })
})

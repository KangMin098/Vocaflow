// apps/web/src/components/library/story/__tests__/story-catalog-return.test.tsx
// J08 — 위치만 바뀐 채(단위 완료 없음) 「← Stories」로 서가에 돌아오면 서가의 「마지막으로 연 단위」가 라우터 캐시(최대 30초)의 이전 값이었다.
//   위치 기록마다 서버 재검증을 넣지 않는 결정(16020c880)은 그대로 — 이 화면에서 위치 기록이 성공했을 때(스냅샷 lastUnitIndex)만
//   클라이언트가 push + refresh 로 서가를 새로 읽는다. 없었으면 refresh 0회(Link 그대로). renderToString(node) — 클릭은 판정 함수로 직접 검증.
import { readFileSync } from 'node:fs'
import path from 'node:path'

import { renderToString } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }) }))
vi.mock('@/lib/analytics/client', () => ({ track: vi.fn() }))

import { catalogNeedsRefresh, isPlainNavigationClick, returnToCatalog, type CatalogReturnClick } from '../story-catalog-return'
import { StoryReader } from '../StoryReader'
import type { StoryAuthSource } from '../use-story-auth-guard'
import { KEY_A, VIEWER, readyState } from './fixtures'

const HREF = '/library/stories'

function click(over: Partial<CatalogReturnClick> = {}): CatalogReturnClick {
  return { button: 0, metaKey: false, ctrlKey: false, shiftKey: false, altKey: false, defaultPrevented: false, preventDefault: vi.fn(), ...over }
}

function deps() {
  return { href: HREF, push: vi.fn(), refresh: vi.fn() }
}

describe('서가 복귀 판정 — 위치 기록이 있을 때만 서가 RSC 를 새로 읽는다', () => {
  it('스냅샷 lastUnitIndex 가 있으면(0 포함) 새로 읽기 · null 이면 Link 그대로', () => {
    expect(catalogNeedsRefresh({ lastUnitIndex: 2 })).toBe(true)
    expect(catalogNeedsRefresh({ lastUnitIndex: 0 })).toBe(true)
    expect(catalogNeedsRefresh({ lastUnitIndex: null })).toBe(false)
  })

  it('위치 기록 있음 + 보통 클릭: Link 기본 이동을 막고 push(서가) 1회 · refresh 1회 · 그 순서', () => {
    const e = click()
    const d = deps()
    const order: string[] = []
    d.push.mockImplementation((href: string) => order.push(`push:${href}`))
    d.refresh.mockImplementation(() => order.push('refresh'))
    expect(returnToCatalog(e, { lastUnitIndex: 1 }, d)).toBe('refreshed')
    expect(e.preventDefault).toHaveBeenCalledTimes(1)
    expect(order).toEqual([`push:${HREF}`, 'refresh'])
  })

  it('위치 기록 없음(lastUnitIndex null): push · refresh · preventDefault 모두 0회 — Link 가 그대로 이동한다', () => {
    const e = click()
    const d = deps()
    expect(returnToCatalog(e, { lastUnitIndex: null }, d)).toBe('link')
    expect(e.preventDefault).not.toHaveBeenCalled()
    expect(d.push).not.toHaveBeenCalled()
    expect(d.refresh).not.toHaveBeenCalled()
  })

  it('수정키 · 가운데 단추 · 이미 처리된 클릭은 위치 기록이 있어도 브라우저 기본 동작(새 탭 등)에 맡긴다 — refresh 0회', () => {
    const variants: Array<Partial<CatalogReturnClick>> = [{ metaKey: true }, { ctrlKey: true }, { shiftKey: true }, { altKey: true }, { button: 1 }, { defaultPrevented: true }]
    for (const over of variants) {
      const e = click(over)
      const d = deps()
      expect(isPlainNavigationClick(e), JSON.stringify(over)).toBe(false)
      expect(returnToCatalog(e, { lastUnitIndex: 1 }, d), JSON.stringify(over)).toBe('link')
      expect(e.preventDefault).not.toHaveBeenCalled()
      expect(d.push).not.toHaveBeenCalled()
      expect(d.refresh).not.toHaveBeenCalled()
    }
    expect(isPlainNavigationClick(click())).toBe(true)
  })
})

describe('StoryReader 결선', () => {
  const knownAuth = (userId: string | null): StoryAuthSource => ({
    subscribe: () => () => {},
    currentUserId: () => new Promise<string | null>(() => {}),
    testOnlyKnownUserId: () => userId,
  })

  it('작품 입구의 「← Stories」 는 서가 주소 Link 그대로(href 유지 · 새 탭 가능) · 렌더는 기록 · refresh 를 만들지 않는다', () => {
    const actions = { recordPosition: vi.fn(), completeUnit: vi.fn() }
    const onRefresh = vi.fn()
    const html = renderToString(<StoryReader state={readyState({ unit: null })} releaseKey={KEY_A} actions={actions} onRefresh={onRefresh} authGuard={knownAuth(VIEWER)} />)
    expect(html).toMatch(/<a[^>]*data-story-catalog-return="true"[^>]*href="\/library\/stories"/)
    expect(html).toContain('← Stories')
    expect(onRefresh).not.toHaveBeenCalled()
    expect(actions.recordPosition).not.toHaveBeenCalled()
  })

  it('소스 결선: 「← Stories」 · 완료 뒤 「Stories 서가로」 가 같은 leaveToCatalog(스냅샷 · router.push · refresh)를 거친다 · 폴링 · staleTimes 없음', () => {
    const src = readFileSync(path.resolve(__dirname, '../StoryReader.tsx'), 'utf8')
    expect(src).toContain("import { returnToCatalog, type CatalogReturnClick } from './story-catalog-return'")
    expect(src).toMatch(/returnToCatalog\(e, snap, \{ href: CATALOG_HREF, push: \(href\) => router\.push\(href\), refresh \}\)/)
    expect(src).toMatch(/<Link href=\{CATALOG_HREF\} className=\{styles\.crumb\} onClick=\{leaveToCatalog\} data-story-catalog-return>/)
    expect(src).toMatch(/data-story-next-story onClick=\{onCatalogLeave\}/)
    expect(src).toContain('onCatalogLeave={leaveToCatalog}')
    expect(src).not.toMatch(/setInterval|staleTimes/)
  })
})

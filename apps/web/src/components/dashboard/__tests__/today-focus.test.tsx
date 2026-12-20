// apps/web/src/components/dashboard/__tests__/today-focus.test.tsx
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

vi.mock('@/lib/analytics/client', () => ({ track: vi.fn() }))

import { DurabilityLadder } from '../DurabilityLadder'
import { GrowthMore } from '../GrowthMore'
import { TodayFocus, pickTodayAction } from '../TodayFocus'
import { isSafeProps, ALLOWED_EVENTS } from '@/lib/analytics/events'

describe('pickTodayAction — 주 행동 하나', () => {
  it('흐려지는 단어가 있으면 복습이 먼저 (shaky+risk 합계)', () => {
    const a = pickTodayAction({ stable: 3, shaky: 2, risk: 1, fresh: 9 })
    expect(a.kind).toBe('review')
    expect(a.count).toBe(3)
    expect(a.href).toBe('/flashcard')
  })
  it('복습할 것이 없고 새 단어가 있으면 처음 만나기', () => {
    expect(pickTodayAction({ stable: 3, shaky: 0, risk: 0, fresh: 4 }).kind).toBe('learn')
  })
  it('단어가 하나도 없으면 읽기로 보낸다', () => {
    const a = pickTodayAction({ stable: 0, shaky: 0, risk: 0, fresh: 0 })
    expect(a.kind).toBe('read')
    expect(a.href).toBe('/library')
  })
})

describe('TodayFocus — 화면', () => {
  it('주 링크는 하나이고 4상태는 모양+이름을 함께 쓴다', () => {
    const html = renderToStaticMarkup(<TodayFocus memory={{ stable: 5, shaky: 2, risk: 1, fresh: 3 }} />)
    expect(html.match(/<a /g)?.length).toBe(1)
    for (const shape of ['filled', 'half', 'ring', 'dashed']) expect(html).toContain(`data-shape="${shape}"`)
    for (const label of ['단단함', '흔들림', '흐릿함', '새 단어']) expect(html).toContain(label)
    expect(html).toContain('var(--memory-risk)')
    expect(html).toContain('min-h-[48px]')
  })
  it('단어가 없으면 0 네 개 범례를 세우지 않는다', () => {
    const html = renderToStaticMarkup(<TodayFocus memory={{ stable: 0, shaky: 0, risk: 0, fresh: 0 }} />)
    expect(html).not.toContain('data-memory=')
    expect(html).toContain('data-action="read"')
  })
})

describe('빈 상태 · 접기', () => {
  it('사다리가 비면 다음 한 걸음 링크를 준다', () => {
    const ladder = { counts: { day: 0, few: 0, week: 0, month: 0, season: 0 }, unseen: 4, onLadder: 0, medianDays: null, champion: null }
    const html = renderToStaticMarkup(<DurabilityLadder ladder={ladder as never} />)
    expect(html).toContain('data-testid="durability-empty-next"')
    expect(html).toContain('href="/flashcard"')
  })
  it('보조 구획은 기본으로 접혀 있다', () => {
    const html = renderToStaticMarkup(<GrowthMore summary="최근 학습"><p>x</p></GrowthMore>)
    expect(html).toMatch(/<details(?![^>]*\sopen)/)
  })
  it('새 이벤트는 등록되어 있고 속성은 안전하다', () => {
    expect(ALLOWED_EVENTS).toContain('growth_today_action')
    expect(ALLOWED_EVENTS).toContain('growth_more_toggled')
    expect(isSafeProps({ action: 'review', count: 3 })).toBe(true)
  })
})

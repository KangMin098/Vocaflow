// apps/web/src/components/csat/home/__tests__/goal-entry-switch.test.tsx
//
// 「목표까지」(/csat/goal) 들어오는 길은 엔진 스위치(CSAT_MAP_ENGINE=v5)에 묶인다(S45 · SWITCH_PLAN §5 #1 ㉡ · #2 ㉠).
//   · 꺼짐(기본 · env 없음 · v4): 기출 홈 · 레일에 링크도 두 지도 안내 줄도 없다
//   · 켜짐(v5): 레일 「목표까지」 · 홈 지도 곁 두 지도 안내 + 링크가 모두 /csat/goal 로 간다
// 실제 서버 레이아웃(`app/(app)/csat/layout.tsx`)을 그대로 거쳐 그린다 — 켜짐 값이 서버 env 에서만 온다는 것까지 본다.
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: () => undefined }) }))

import CsatLayout from '@/app/(app)/csat/layout'

import { CsatRail } from '../CsatRail'
import { HomeLanding } from '../HomeLanding'

const exams = [{ exam_id: '2026', label: '2026학년도 수능', items: 28 }]
// 이 시험은 옛 메뉴(CSAT_NAV_V3=0)의 「목표까지」 입구 계약이다 — 메뉴 v3 는 nav-v3.test.ts
beforeEach(() => { vi.stubEnv('CSAT_NAV_V3', '0') })
const home = () => renderToStaticMarkup(<CsatLayout><HomeLanding exams={exams} map="ok" mapData={null} focusKind="step" returned={null} /></CsatLayout>)
const rail = () => renderToStaticMarkup(<CsatLayout><CsatRail place="browse" exams={exams} dueCount={null} /></CsatLayout>)
const goalHrefs = (html: string) => [...html.matchAll(/href="(\/csat\/goal[^"]*)"/g)].map((m) => m[1])

afterEach(() => {
  vi.unstubAllEnvs()
})

describe('「목표까지」 입구 — 스위치에 묶임', () => {
  it.each([[undefined], ['v4'], ['V5'], ['']])('스위치 값 %s 이면(꺼짐) 홈 · 레일 어디에도 링크 · 두 지도 안내가 없다', (value) => {
    vi.stubEnv('CSAT_MAP_ENGINE', value as string)
    for (const html of [home(), rail()]) {
      expect(goalHrefs(html)).toEqual([])
      expect(html).not.toContain('목표까지')
      expect(html).not.toContain('data-testid="home-two-maps"')
      expect(html).not.toContain('data-testid="rail-goal"')
    }
  })

  it('켜짐(v5)이면 레일에 「목표까지」 가 /csat/goal 로 있다', () => {
    vi.stubEnv('CSAT_MAP_ENGINE', 'v5')
    vi.stubEnv('CSAT_MAP_SCREEN_V2', '1')
    const html = rail()
    const link = html.match(/<a\b[^>]*data-testid="rail-goal"[^>]*>[\s\S]*?<\/a>/)?.[0] ?? ''
    expect(link).toContain('href="/csat/goal"')
    expect(link.replace(/<[^>]+>/g, '')).toBe('목표까지')
    expect(goalHrefs(html)).toEqual(['/csat/goal'])
  })

  it('켜짐(v5)이면 홈에 레일 링크 + 「연습 기록」 머리 한 줄과 링크가 있다 — 지도는 하나라고 말한다(06 D14 · 「판정」 낱말 없음)', () => {
    vi.stubEnv('CSAT_MAP_ENGINE', 'v5')
    vi.stubEnv('CSAT_MAP_SCREEN_V2', '1')
    const html = home()
    expect(goalHrefs(html)).toEqual(['/csat/goal', '/csat/goal'])
    const note = html.match(/<p\b[^>]*data-testid="home-two-maps"[^>]*>[\s\S]*?<\/p>/)?.[0] ?? ''
    expect(note).toContain('연습 기록')
    expect(note).not.toContain('지도예요')
    expect(html).toContain('aria-label="연습 기록"')
    expect(note).toContain('break-keep')
    expect(note).toContain('href="/csat/goal"')
    expect(note).not.toContain('판정')
    // 안내 줄은 학습 지도 구역 안에 있다
    expect(html.indexOf('data-testid="home-two-maps"')).toBeGreaterThan(html.indexOf('data-testid="home-map"'))
  })

  it('켜짐이면 「오늘」에 학습지도의 다음 한 줄(서버가 넘긴 그대로) · #자리는 목표까지 안으로 · 꺼짐이면 없음', () => {
    const step = { key: 'save_plan', says: '아래 계획을 확인하고 「이 계획으로 시작」 을 눌러요.', cta: '계획으로 가기', href: '#plan-h' }
    const draw = () => renderToStaticMarkup(<CsatLayout><HomeLanding goalToday={step} exams={exams} map="ok" mapData={null} focusKind="step" returned={null} /></CsatLayout>)
    vi.stubEnv('CSAT_MAP_ENGINE', 'v5')
    vi.stubEnv('CSAT_MAP_SCREEN_V2', '1')
    const on = draw()
    expect(on).toContain('data-testid="home-goal-today"')
    expect(on).toContain(step.says)
    expect(on).toContain('href="/csat/goal#plan-h"')
    vi.stubEnv('CSAT_MAP_ENGINE', 'v4')
    expect(draw()).not.toContain('home-goal-today')
  })

  it('엔진 v5 여도 화면 v2 스위치가 꺼져 있으면 레일에 「목표까지」 가 없다', () => {
    vi.stubEnv('CSAT_MAP_ENGINE', 'v5')
    vi.stubEnv('CSAT_MAP_SCREEN_V2', '')
    expect(goalHrefs(rail())).toEqual([])
    expect(rail()).not.toContain('data-testid="rail-goal"')
  })

  it('공급자 없이(레이아웃 밖) 그리면 꺼짐이다 — 기본값이 켜짐으로 새지 않는다', () => {
    vi.stubEnv('CSAT_MAP_ENGINE', 'v5')
    vi.stubEnv('CSAT_MAP_SCREEN_V2', '1')
    const html = renderToStaticMarkup(<CsatRail place="home" exams={exams} dueCount={null} />)
    expect(goalHrefs(html)).toEqual([])
  })
})

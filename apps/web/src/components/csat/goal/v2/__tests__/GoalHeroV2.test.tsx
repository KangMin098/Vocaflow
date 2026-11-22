// apps/web/src/components/csat/goal/v2/__tests__/GoalHeroV2.test.tsx
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import type { GoalReachView } from '@/lib/csat/map/v5/compose'
import { daysLeft, distanceSays, GoalHeroV2 } from '../GoalHeroV2'

const view = (over: Partial<GoalReachView> = {}): GoalReachView => ({
  asOf: '2026-11-22T03:00:00Z', stage: 'ready', current: { grade: 5, score: 55, takenAt: null, source: 'sheet' },
  gap: { targetGrade: 2, currentGrade: 5, steps: [], order: [{}, {}, {}] as never, minimumMet: false },
  reached: { cellsMet: false, scoreMet: false }, ...over,
} as unknown as GoalReachView)

describe('GoalHeroV2', () => {
  it('남은 날은 서울 날짜로 · 지나면 0', () => {
    expect(daysLeft('2026-11-30', '2026-11-22T03:00:00Z')).toBe(8)
    expect(daysLeft('2026-11-01', '2026-11-22T03:00:00Z')).toBe(0)
    expect(daysLeft(null, '2026-11-22T03:00:00Z')).toBeNull()
  })
  it('거리 한 줄', () => {
    expect(distanceSays(5, 2, 3)).toBe('3등급 더 올라가면 돼요 · 채울 자리 3개')
    expect(distanceSays(null, 2, 0)).toContain('시험 결과를 넣으면')
    expect(distanceSays(2, 2, 0)).toBe('목표 등급에 닿았어요.')
    expect(distanceSays(2, 2, 14)).toBe('등급은 목표에 닿았어요 — 남은 자리 14개를 채우면 도달로 봐요')
    expect(distanceSays(5, null, 0)).toContain('목표 등급을 정하면')
  })
  it('지금 · 목표 · 계단 · 오늘 할 일 단추 하나', () => {
    const h = renderToStaticMarkup(<GoalHeroV2 view={view()} goal={{ versionId: 1, targetGrade: 2, targetScore: 80, targetDate: '2026-11-30', weeklyMinutes: 300 }} next={{ key: 'lesson', says: '이번 주 꼭지 하나', href: '#plan-h', cta: '꼭지 시작' }} />)
    expect(h).toContain('data-testid="hero-current">5등급<')
    expect(h).toContain('data-testid="hero-target">2등급<')
    expect(h).toContain('data-testid="hero-days">8일<')
    expect(h.match(/data-role="road"/g)?.length).toBe(2)
    expect(h).toMatch(/href="#plan-h" data-testid="hero-cta"/)
  })
  it('도달이면 도달 한 줄', () => {
    const h = renderToStaticMarkup(<GoalHeroV2 view={view({ reached: { cellsMet: true, scoreMet: true } })} goal={null} next={{ key: 'lesson', says: 'x', href: '#', cta: 'y' }} />)
    expect(h).toContain('목표에 닿았어요 —')
  })
})

describe('GoalHeroV2 — 계획 시작 전', () => {
  it('오늘 할 일이 계획 저장이면 머리 단추가 바로 「이 계획으로 시작」', () => {
    const h = renderToStaticMarkup(<GoalHeroV2 view={view()} goal={null} onStartPlan={() => {}} next={{ key: 'save_plan', says: 'x', href: '#plan-h', cta: '계획으로 가기' }} />)
    expect(h).toMatch(/<button[^>]*data-testid="hero-cta"[^>]*>이 계획으로 시작<\/button>/)
    expect(h).toContain('이번 주에 풀 꼭지')
  })
})

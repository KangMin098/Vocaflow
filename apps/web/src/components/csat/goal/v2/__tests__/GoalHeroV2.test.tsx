// apps/web/src/components/csat/goal/v2/__tests__/GoalHeroV2.test.tsx
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import type { GoalReachView } from '@/lib/csat/map/v5/compose'
import { daysLeft, distanceSays, GoalHeroV2 } from '../GoalHeroV2'
import { exactCells, marginCells } from '@/lib/csat/map/v5/definition'

/** 남은 자리 = 길(여유 판 ∪ 필수) 중 안정 전(roadOf). 빈 지도면 길 전부 */
const left = (g: 2 | 3) => new Set([...marginCells(g, 'kice3'), ...exactCells(g, 'kice3')]).size

const view = (over: Partial<GoalReachView> = {}): GoalReachView => ({
  asOf: '2026-11-22T03:00:00Z', basis: 'kice3', map: { cells: {} }, stage: 'ready', current: { grade: 5, score: 55, takenAt: null, source: 'sheet' },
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
    expect(distanceSays(5, 2, 3)).toBe('3등급 더 올라가면 돼요 · 남은 자리 3개')
    expect(distanceSays(null, 2, 0)).toContain('시험 결과를 넣으면')
    expect(distanceSays(2, 2, 0)).toBe('지금 등급이 목표 등급이에요.')
    expect(distanceSays(2, 2, 14)).toBe('등급은 목표 등급이지만 아직 안정 전이에요 — 남은 것: 남은 자리 14개')
    expect(distanceSays(2, 2, 3, '시험 결과 두 번 연속 목표 등급')).toBe('등급은 목표 등급이지만 아직 안정 전이에요 — 남은 것: 남은 자리 3개 · 시험 결과 두 번 연속 목표 등급')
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
  it('도달이면 계단 위 도달 블록과 다음 시험 결과로 재확인', () => {
    const h = renderToStaticMarkup(<GoalHeroV2 view={view({ reached: { cellsMet: true, scoreMet: true } })} goal={null} next={{ key: 'sheet', says: 'x', href: '#rec-h', cta: '시험 결과 넣기' }} />)
    expect(h).toMatch(/data-testid="hero-reached"[^>]*>.*목표 조건을 모두 채웠어요.*다음 시험 결과로 한 번 더 확인해요/)
    expect(h.indexOf('hero-reached')).toBeLessThan(h.indexOf('hero-stairs'))
    expect(h).toContain('>다음 시험 결과 넣기</a>')
  })
  it('17:27 ② 등급은 닿았는데 도달 전이면 남은 것 한 줄(자리 · 점수 조건) · 도달 블록 없음', () => {
    const h = renderToStaticMarkup(<GoalHeroV2 view={view({ gap: { targetGrade: 3, currentGrade: 3, order: [{ cell: 'R3-D2' }, { cell: 'R2-D2' }] } as never, reached: { cellsMet: false, scoreMet: false, scoreRule: 'two_in_row' } })} goal={null} next={{ key: 'lesson', says: 'x', href: '#', cta: 'y' }} />)
    expect(h).toContain(`등급은 목표 등급이지만 아직 안정 전이에요 — 남은 것: 남은 자리 ${left(3)}개 · 시험 결과 두 번 연속 목표 등급`)
    expect(h).not.toContain('hero-reached')
  })
  it('17:27 ① 오늘 할 일 글은 좁은 폭에서 단추와 나뉘어 줄바꿈된다(말줄임 · 숨김 없음)', () => {
    const h = renderToStaticMarkup(<GoalHeroV2 view={view()} goal={null} next={{ key: 'lesson', says: 'x', href: '#', cta: 'y' }} />)
    expect(h).toMatch(/<p class="min-w-0 flex-1 basis-\[16rem\] break-keep">/)
    expect(h).toMatch(/data-testid="hero-cta"[^>]*class="[^"]*shrink-0/)
    expect(h).not.toMatch(/truncate|line-clamp|overflow-hidden/)
  })
  it('도달이면 도달 한 줄', () => {
    const h = renderToStaticMarkup(<GoalHeroV2 view={view({ reached: { cellsMet: true, scoreMet: true } })} goal={null} next={{ key: 'lesson', says: 'x', href: '#', cta: 'y' }} />)
    expect(h).toContain('목표 조건을 모두 채웠어요 —')
  })
})

describe('GoalHeroV2 — 계획 시작 전', () => {
  it('오늘 할 일이 계획 저장이면 머리 단추가 바로 「이 계획으로 시작」', () => {
    const h = renderToStaticMarkup(<GoalHeroV2 view={view()} goal={null} onStartPlan={() => {}} next={{ key: 'save_plan', says: 'x', href: '#plan-h', cta: '계획으로 가기' }} />)
    expect(h).toMatch(/<button[^>]*data-testid="hero-cta"[^>]*>이 계획으로 시작<\/button>/)
    expect(h).toContain('이번 주에 풀 꼭지')
  })
})

describe('V 19:31 — 자리 조건은 채웠고 점수만 남음', () => {
  it('cellsMet 이면 「남은 자리」 를 남은 것에 넣지 않는다(도달 규칙과 같은 말)', () => {
    const h = renderToStaticMarkup(<GoalHeroV2 view={view({ gap: { targetGrade: 3, currentGrade: 1, order: [{ cell: 'R3-D2' }] } as never, reached: { cellsMet: true, scoreMet: false, scoreRule: 'three_in_row' } })} goal={null} next={{ key: 'lesson', says: 'x', href: '#', cta: 'y' }} />)
    expect(h).toContain('등급은 목표 등급이지만 아직 안정 전')
    expect(h).not.toContain('남은 자리')
  })
})

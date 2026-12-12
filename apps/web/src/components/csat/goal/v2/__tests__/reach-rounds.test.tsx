// apps/web/src/components/csat/goal/v2/__tests__/reach-rounds.test.tsx
// 06 묶음 7-2 — 도달: 회차 단추(가장 옛 회차 … 지금) · 조건 하나만 남은 두 상태의 목적지 글(지금 판정값 그대로).
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import type { GoalReachView } from '@/lib/csat/map/v5/compose'
import type { EvidenceSheet } from '@/lib/csat/map/v5/goal-evidence'
import { PastRoundButtons, pastSays, roundsOf } from '../PastRoads'
import { reachSays, windowSays } from '../reach-says'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

const sh = (date: string): EvidenceSheet => ({ date, at: `${date}T00:00:00Z`, cells: {} })
const three = [sh('2026-06-04'), sh('2026-09-02'), sh('2026-11-13')]
type V = Pick<GoalReachView, 'reached' | 'current'>
const cur = (score: number | null, grade: number | null) => ({ score, grade }) as GoalReachView['current']

describe('회차 단추', () => {
  it('두 장 이상일 때만 · 옛 회차부터 · 마지막은 「지금」', () => {
    expect(roundsOf([sh('2026-06-04')])).toEqual([])
    expect(roundsOf(three).map((r) => r.label)).toEqual(['1회 · 06.04', '2회 · 09.02', '지금'])
  })
  it('지금이 눌린 채 시작 · 단추 44px', () => {
    const html = renderToStaticMarkup(<PastRoundButtons sheets={three} past={null} loading={null} failed={false} onPick={() => {}} />)
    expect(html.match(/aria-pressed="true"/g)).toHaveLength(1)
    expect(html).toContain('min-h-[44px]')
    expect(html).toMatch(/aria-pressed="true"[^>]*>지금/)
  })
  it('지나온 길 한 줄', () => {
    expect(pastSays({ at: three[0].at, view: {} as GoalReachView, sheets: [] }, three)).toBe('1회 응답지까지의 길이에요 · 2026-06-04')
  })
})

describe('목적지 글 — 조건 하나만 남았을 때', () => {
  it('◆ 자리는 다 채웠고 시험 조건이 남음', () => {
    const v: V = { reached: { cellsMet: true, scoreMet: false, scoreRule: 'two_in_row' }, current: cur(78, 3) }
    expect(reachSays(v, { stable: 14, total: 14 }, 2)).toBe('◆ 자리는 다 채웠어요. 남은 건 시험 등급 — 두 번 이어서 2등급 이상이 나와야 해요.')
    expect(reachSays({ ...v, reached: { cellsMet: true, scoreMet: null } }, { stable: 14, total: 14 }, 2)).toContain('다음 시험에서 2등급 이상')
  })
  it('시험 등급은 채웠고 자리가 남음 — 검수 계정(86점 · 2등급 · ◆ 6/14)', () => {
    const v: V = { reached: { cellsMet: false, scoreMet: true }, current: cur(86, 2) }
    expect(reachSays(v, { stable: 6, total: 14 }, 2)).toBe('시험 등급은 채웠어요 — 86점 · 2등급. 남은 건 ◆ 자리 8개예요.')
  })
  it('둘 다 아직 · 목적지 없음이면 글 없음', () => {
    expect(reachSays({ reached: { cellsMet: false, scoreMet: false }, current: cur(62, 4) }, { stable: 4, total: 14 }, 2)).toBeNull()
    expect(reachSays({ reached: { cellsMet: true, scoreMet: false }, current: cur(62, 4) }, { stable: 0, total: 0 }, 2)).toBeNull()
  })
  it('검수 묶음12 ③: 회차 단추 넷 · 판정 3회 → 「최근 3회로 봐요」, 같으면 「시험 결과 N회」', () => {
    expect(windowSays(3, 4)).toBe('최근 3회로 봐요')
    expect(windowSays(3, 3)).toBe('시험 결과 3회')
  })
  it('검수 묶음12 ②: 목표를 넘긴 시험 등급 + ◆ 남음 → 머리 아래 글(1등급 · 목표 2등급)', () => {
    const v: V = { reached: { cellsMet: false, scoreMet: true }, current: cur(92, 1) }
    expect(reachSays(v, { stable: 6, total: 14 }, 2)).toBe('시험 등급은 채웠어요 — 92점 · 1등급. 남은 건 ◆ 자리 8개예요.')
    const src = readFileSync(join(__dirname, '..', 'GoalEvidencePathV2.tsx'), 'utf8')
    // 머리({head}) 바로 다음 줄에 놓인다 — 길 그림 아래(스크롤 뒤)가 아니라
    expect(src.indexOf('reach-says-top')).toBeGreaterThan(src.indexOf('{head}'))
    expect(src.indexOf('reach-says-top')).toBeLessThan(src.indexOf('<PastRoundButtons'))
  })
  it('예상 점수 · 오른다는 말이 없다', () => {
    const all = [
      reachSays({ reached: { cellsMet: true, scoreMet: false }, current: cur(78, 3) }, { stable: 14, total: 14 }, 2),
      reachSays({ reached: { cellsMet: false, scoreMet: true }, current: cur(86, 2) }, { stable: 6, total: 14 }, 2),
    ].join(' ')
    expect(all).not.toMatch(/오를|올라|예상|될 거/)
  })
})

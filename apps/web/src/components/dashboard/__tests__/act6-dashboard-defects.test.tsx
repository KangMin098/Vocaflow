// apps/web/src/components/dashboard/__tests__/act6-dashboard-defects.test.tsx
// 6막 round1 #7 — 「어휘의 무게중심」 빈 구획 · V7 막대 위 출처 불명 「12.5」 · 하단 탭 여백.
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { renderToString } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import type { RecordLadderData } from '@/lib/learner/record-ladder-query'
import type { RecordRung } from '@/lib/learner/record-ladder'

import { hasLexicalReach } from '../LexicalReach'
import { RecordLadder, shortDate } from '../RecordLadder'

const text = (html: string) => html.replace(/<!-- -->/g, '')

function ladder(reachedOn: string | null): RecordLadderData {
  const rungs: RecordRung[] = Array.from({ length: 12 }, (_, level) => ({
    level,
    state: level < 7 ? 'passed' : level === 7 ? 'current' : 'ahead',
    reachedOn: level === 7 ? reachedOn : null,
  }))
  return { level: 7, rungs, books: 0, articles: null }
}

describe('어휘의 무게중심 구획 접기', () => {
  it('순위를 아는 단어가 0개면 제목까지 접는다', () => {
    expect(hasLexicalReach({ bands: [], ranked: 0, medianRank: null })).toBe(false)
  })
  it('순위를 아는 단어가 있거나 조회 실패면 구획을 둔다', () => {
    expect(hasLexicalReach({ bands: [{ key: 'a', label: '~1k', count: 3 }], ranked: 3, medianRank: 500 })).toBe(true)
    expect(hasLexicalReach({ bands: [], ranked: 0, medianRank: null, failed: true })).toBe(true)
  })
  it('페이지가 이 판정으로 구획을 감싼다', () => {
    const page = readFileSync(resolve(__dirname, '../../../app/(main)/dashboard/page.tsx'), 'utf8')
    expect(page).toContain('horizon && hasLexicalReach(horizon.reach) &&')
  })
})

describe('지나온 칸 날짜 표기', () => {
  it('날짜를 소수처럼 보이지 않게 「월/일」로 쓴다', () => {
    expect(shortDate('2026-12-05')).toBe('12/5')
  })
  it('닿은 날이 찍히면 범례가 붙고 「12.5」 는 없다', () => {
    const html = text(renderToString(<RecordLadder data={ladder('2026-12-05')} />))
    expect(html).toContain('12/5')
    expect(html).not.toContain('12.5')
    expect(html).toContain('막대 위 날짜는 그 칸에 닿은 날이에요.')
  })
  it('날짜가 하나도 없으면 범례도 없다', () => {
    const html = text(renderToString(<RecordLadder data={ladder(null)} />))
    expect(html).not.toContain('record-ladder-date-legend')
  })
})

describe('하단 탭 여백(셸 한 곳)', () => {
  it('탭 컴포넌트가 --tabbar-h 스페이서를 내고, 그 값이 탭 높이+safe-area 를 센다', () => {
    const bar = readFileSync(resolve(__dirname, '../../layout/MobileTabBar.tsx'), 'utf8')
    expect(bar).toContain('h-[var(--tabbar-h)] shrink-0')
    const css = readFileSync(resolve(__dirname, '../../../app/globals.css'), 'utf8')
    expect(css).toMatch(/--tabbar-h: calc\(86px \+ env\(safe-area-inset-bottom, 0px\)\)/)
  })
})

describe('6막 2차 N5 — 값 없는 줄 · 제목 중복', () => {
  it('못 읽은 수는 「—」 대신 그 줄을 빼고, 실측 0 은 0 으로 보인다', () => {
    const html = text(renderToString(<RecordLadder data={ladder(null)} />))
    expect(html).not.toContain('문제까지 푼 글')
    expect(html).not.toContain('—')
    expect(html).toMatch(/data-testid="record-books">0</)
  })
  it('학습 관리 섹션은 자체 제목을 달지 않는다(구획 제목 하나)', () => {
    const src = readFileSync(resolve(__dirname, '../ManageSection.tsx'), 'utf8')
    expect(src).not.toMatch(/<h2[^>]*>\s*학습 관리/)
  })
})

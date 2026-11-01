// apps/web/src/components/dashboard/__tests__/activity-trace-unique-words.test.tsx
// T-0348 — 카드 숫자와 낭독 설명이 날짜별 합이 아닌 서로 다른 리뷰 단어 수를 말한다. 익힌 어휘라고 말하지 않는다.
import { renderToString } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import type { TraceDay } from '@/lib/learner/growth-math'

import { ActivityTrace } from '../ActivityTrace'

function days(): TraceDay[] {
  const out: TraceDay[] = Array.from({ length: 28 }, (_, i) => ({ date: `2026-10-${String(i + 4).padStart(2, '0')}`, reviews: 0, words: 0 }))
  for (const i of [25, 26, 27]) out[i] = { ...out[i], reviews: 3, words: 3 }
  return out
}
const text = (html: string) => html.replace(/<!-- -->/g, '')

describe('ActivityTrace — 리뷰한 단어 (T-0348)', () => {
  it('같은 3단어 × 사흘: 화면 · aria 모두 3, 날짜별 합 9 는 어디에도 없다', () => {
    const html = text(renderToString(<ActivityTrace days={days()} streak={3} activeDays={3} uniqueWords={3} />))
    expect(html).toMatch(/리뷰한 단어<\/dt><dd[^>]*>3개</)
    expect(html).toContain('리뷰 9건, 리뷰한 단어 3개')
    expect(html).not.toMatch(/단어 9개/)
    expect(html).toContain('9건')
    expect(html).not.toMatch(/익힌|외운|아는 단어/)
  })
  it('값을 모르면 단어 칸을 날짜별 합으로 채우지 않고 뺀다', () => {
    const html = text(renderToString(<ActivityTrace days={days()} streak={3} activeDays={3} />))
    expect(html).not.toContain('리뷰한 단어')
    expect(html).not.toMatch(/단어 9개/)
  })
})

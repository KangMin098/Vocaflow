// apps/web/src/components/csat/home/__tests__/today-vocab-first.test.tsx
// 지시 #10-1 가) — 「이 지문은 어휘부터」를 실제 문항 자료(vocab-load-data.json)와 판정 함수(vocabVerdict)에 학습자 수준을 넣어 그린 화면으로 확인한다.
//   계정 값을 바꾸지 않는다. 서버(today-load)가 하는 일 — vocabVerdict(vocabLoadOf(문항), 수준).state === 'vocab_first' → row.vocabFirst — 을 그대로 따른다.
//   2015#18: 사전에서 찾은 63낱말 중 V-Level 6 이하 56(0.889 < 0.90 → 어휘부터) · V-Level 8 이하 0.90 이상(표시 안 함).
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import type { CsatToday, TodayRow } from '@/lib/csat/map/today-load'
import { vocabLoadOf, vocabVerdict } from '@/lib/csat/vocab-load'

import { TodayPanel } from '../TodayPanel'

const ITEM = '2015#18'
const rowAt = (level: number | null): TodayRow => ({
  kind: 'review', href: '/csat/item/2015-18?phase=delayed', title: '2015학년도 수능 18번', sub: '글의 목적',
  ...(vocabVerdict(vocabLoadOf(ITEM), level).state === 'vocab_first' ? { vocabFirst: true } : {}),
}) as TodayRow
const today = (row: TodayRow): CsatToday => ({ status: 'ok', starter: null, rows: [row], counts: { review: 1, contrast: 0, apply: 0, step: 0 }, waiting: { review: 0, apply: 0 }, nextReviewAt: null, goalGap: null, reassess: null })
const html = (level: number | null) => renderToStaticMarkup(<TodayPanel today={today(rowAt(level))} />)

describe('「이 지문은 어휘부터」 — 실제 문항 · 수준별 판정으로 그린 오늘 할 일 줄', () => {
  it('수준 6: 문항 제목 · 유형 뒤, 같은 줄 링크 안에 「 · 이 지문은 어휘부터」', () => {
    expect(vocabVerdict(vocabLoadOf(ITEM), 6)).toMatchObject({ state: 'vocab_first', known: 56, counted: 63 })
    const h = html(6)
    expect(h).toMatch(/2015학년도 수능 18번<span[^>]*> · 글의 목적<\/span><span[^>]*data-testid="csat-today-vocab-first"[^>]*> · 이 지문은 어휘부터<\/span>/)
    // 줄의 링크(href) 안에 있다 — 따로 누르는 단추 · 다른 행동이 아니다
    expect(h.indexOf('csat-today-vocab-first')).toBeGreaterThan(h.indexOf('href="/csat/item/2015-18?phase=delayed"'))
    expect(h.indexOf('csat-today-vocab-first')).toBeLessThan(h.indexOf('</a>'))
  })
  it('수준 8: 같은 문항이라도 표시하지 않는다', () => {
    expect(vocabVerdict(vocabLoadOf(ITEM), 8).state).toBe('ok')
    expect(html(8)).not.toContain('이 지문은 어휘부터')
  })
  it('미진단(수준 없음 · 0): 표시하지 않는다(QA 계정 상태)', () => {
    expect(vocabVerdict(vocabLoadOf(ITEM), null)).toEqual({ state: 'unknown', why: 'no_level' })
    expect(vocabVerdict(vocabLoadOf(ITEM), 0)).toEqual({ state: 'unknown', why: 'no_level' })
    expect(html(null)).not.toContain('이 지문은 어휘부터')
  })
})

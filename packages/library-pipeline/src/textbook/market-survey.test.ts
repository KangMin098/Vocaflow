// packages/library-pipeline/src/textbook/market-survey.test.ts
import { describe, expect, it } from 'vitest'

import { SCHOOL_LEVEL_ORDER } from './brand-catalog'
import {
  MARKET_SURVEY_BY_LEVEL_KIND,
  MARKET_SURVEY_KINDS,
  MARKET_SURVEY_SOURCE,
  MARKET_SURVEY_TOTAL,
  marketSurvey,
  marketSurveyOfKind,
} from './market-survey'
import { MARKET_SERIES_TOTAL } from './series-catalog'

describe('조사 분모 — 코퍼스 실측과 이름을 갈라 둔다', () => {
  it('출처와 날짜를 갖는다', () => {
    expect(MARKET_SURVEY_SOURCE.doc).toContain('brand-portfolio-20261205/README.md')
    expect(MARKET_SURVEY_SOURCE.surveyedAt).toBe('2026-12-05')
  })

  it('모든 학교급 × 칸이 표에 있다 — 빠진 칸은 null(못 잼)이지 undefined 가 아니다', () => {
    for (const level of SCHOOL_LEVEL_ORDER) {
      for (const kind of MARKET_SURVEY_KINDS) {
        expect(MARKET_SURVEY_BY_LEVEL_KIND[level][kind], `${level}·${kind}`).not.toBeUndefined()
      }
    }
  })

  it('센 칸은 양의 정수다 — 0 을 「못 잼」 대신 쓰지 않는다', () => {
    for (const row of Object.values(MARKET_SURVEY_BY_LEVEL_KIND)) {
      for (const v of Object.values(row)) {
        if (v != null) {
          expect(Number.isInteger(v)).toBe(true)
          expect(v).toBeGreaterThan(0)
        }
      }
    }
  })

  it('총수는 센 칸의 합이고 null 은 합에서 빠진다', () => {
    expect(MARKET_SURVEY_TOTAL).toBe(48)
    const byKind = MARKET_SURVEY_KINDS.reduce((n, k) => n + (marketSurveyOfKind(k) ?? 0), 0)
    expect(byKind).toBe(MARKET_SURVEY_TOTAL)
    // 코퍼스 22 와 다른 수다 — 둘을 같은 상수로 합치지 않는다.
    expect(MARKET_SURVEY_TOTAL).not.toBe(MARKET_SERIES_TOTAL)
  })

  it('marketSurvey 는 표 값을 돌려주고, 못 센 칸·모르는 칸은 null', () => {
    expect(marketSurvey('phonics', '미취학')).toBe(3)
    expect(marketSurvey('exam', '수능')).toBe(8)
    expect(marketSurvey('writing', '중등')).toBeNull()
    expect(marketSurvey('syntax', '미취학')).toBeNull()
    expect(marketSurvey('integrated', '초등')).toBeNull()
    expect(marketSurvey('reading', '전 학령')).toBeNull()
    expect(marketSurvey('school', '고등')).toBeNull()
    expect(marketSurveyOfKind('integrated')).toBeNull()
  })
})

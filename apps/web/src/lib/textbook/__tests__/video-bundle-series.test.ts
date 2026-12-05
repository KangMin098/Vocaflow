// apps/web/src/lib/textbook/__tests__/video-bundle-series.test.ts
import { describe, expect, it } from 'vitest'
import { SERIES_CATALOG } from '@vocaflow/library-pipeline/textbook-series-catalog'

import { bundleSeries, shippedSeriesOf } from '../video-bundle-series'

describe('영상 번들 시리즈 — 조판 기록 실측', () => {
  it('옛 행(series null)은 독해로 센다', () => {
    expect([...shippedSeriesOf([{ series: null }, { series: 'vocab' }])].sort()).toEqual(['reading', 'vocab'])
  })

  it('낸 권이 없는 시리즈는 번들에서 빠진다(카탈로그 순서 유지)', () => {
    const shipped = shippedSeriesOf([{ series: null }, { series: SERIES_CATALOG[2]!.id }])
    const ids = bundleSeries(SERIES_CATALOG, shipped).map((s) => s.id)
    expect(ids).toEqual([SERIES_CATALOG[0]!.id, SERIES_CATALOG[2]!.id])
    expect(SERIES_CATALOG.length).toBeGreaterThan(ids.length)
  })

  it('조판 기록이 비면 번들 시리즈도 0 — 상수로 채우지 않는다', () => {
    expect(bundleSeries(SERIES_CATALOG, shippedSeriesOf([]))).toEqual([])
  })
})

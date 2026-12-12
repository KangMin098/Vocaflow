// packages/library-pipeline/src/textbook/brand-catalog.test.ts
//
// 브랜드 → 시리즈 → 권 세 층이 헐거워지지 않게 잠근다.
// ⚠️ 학교급으로 단을 가두는 회귀는 **일부러 두지 않는다**(WORKORDER v2 0단계 — 구간에 상한이 없다).

import { describe, expect, it } from 'vitest'

import { BRAND_CATALOG, SCHOOL_LEVEL_ORDER, brandById, rungRole } from './brand-catalog'
import { brandFingerprint } from './brand'
import { LEVEL_SCALE } from './level-scale'
import snapshot from './level-scale.snapshot.json'
import { SERIES_CATALOG } from './series-catalog'

describe('브랜드 층', () => {
  it('브랜드 id·이름이 겹치지 않는다', () => {
    expect(new Set(BRAND_CATALOG.map((b) => b.id)).size).toBe(BRAND_CATALOG.length)
    expect(new Set(BRAND_CATALOG.map((b) => b.name)).size).toBe(BRAND_CATALOG.length)
  })

  it('브랜드 학교급이 묶는 순서 안에 있다', () => {
    for (const b of BRAND_CATALOG) expect(SCHOOL_LEVEL_ORDER).toContain(b.schoolLevel)
  })

  it('모든 시리즈가 실재하는 brandId 를 갖는다', () => {
    const ids = new Set(BRAND_CATALOG.map((b) => b.id))
    for (const s of SERIES_CATALOG) expect(ids.has(s.brandId), `${s.brand} → ${s.brandId}`).toBe(true)
  })

  it('시리즈 이름이 브랜드 이름으로 시작한다', () => {
    for (const s of SERIES_CATALOG) {
      const b = BRAND_CATALOG.find((x) => x.id === s.brandId)!
      expect(s.brand.startsWith(b.name), `${s.brand} 가 ${b.name} 로 안 시작한다`).toBe(true)
    }
  })

  it('기존 세 시리즈는 Vocaflow 브랜드다 — 옮기면 이미 낸 19권이 갈린다', () => {
    for (const id of ['reading', 'vocab', 'syntax']) {
      expect(SERIES_CATALOG.find((s) => s.id === id)?.brandId).toBe('vocaflow')
    }
  })

  it('브랜드 층을 더해도 조판 지문이 안 바뀐다 — 바뀌면 이미 낸 권이 전부 「개정」이 된다', () => {
    // 2026-12-05 브랜드 층 도입 직전 main(e7127acf5) 에서 잰 값.
    expect(brandFingerprint()).toBe(FINGERPRINT_BEFORE)
  })
})

describe('rungRole — 기본 · 선행 · 최상위', () => {
  it('기본 범위 안은 기본', () => {
    expect(rungRole(brandById('kite'), 4)).toBe('기본')
  })
  it('위로 벗어났는데 실제 대상이 윗 학교급이면 선행 — Dot V2(초2~3) · Kite V5(중2~3) · Anchor V6(고1)', () => {
    expect(rungRole(brandById('dot'), 2)).toBe('선행')
    expect(rungRole(brandById('kite'), 5)).toBe('선행')
    expect(rungRole(brandById('anchor'), 6)).toBe('선행')
  })
  it('고등·수능 V8 은 최상위 — 실제 고3 상위 · 선행 고1 둘 다 고등', () => {
    for (const id of ['summit', 'axis', 'prime', 'apex', 'zenith', 'sprint'] as const) {
      expect(rungRole(brandById(id), 8), id).toBe('최상위')
    }
  })
  it('전 학령 브랜드는 최상위를 두지 않는다', () => {
    expect(rungRole(brandById('vocaflow'), 8)).toBe('선행')
  })
})

describe('수준 눈금 스냅샷', () => {
  it('V1~V8 여덟 단이 빈칸 없이 있다', () => {
    expect(LEVEL_SCALE.map((r) => r.level)).toEqual([1, 2, 3, 4, 5, 6, 7, 8])
    for (const r of LEVEL_SCALE) {
      expect(r.reality.length).toBeGreaterThan(0)
      expect(r.advanced.length).toBeGreaterThan(0)
    }
  })

  it('스냅샷이 날짜와 출처 질의를 갖는다 — DB 대조는 scripts/textbook/level-scale-check.mjs', () => {
    expect(snapshot.measuredOn).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    expect(snapshot.source).toContain('vocaflow_levels')
  })
})

const FINGERPRINT_BEFORE = '8ded9c49'

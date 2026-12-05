// packages/library-pipeline/src/textbook/brand-marks.test.ts
import { describe, expect, it } from 'vitest'

import { BRAND_CATALOG } from './brand-catalog'
import { BRAND_MARKS, MARK_STROKE, brandMarkSvg, hasBrandMark } from './brand-marks'

const ids = Object.keys(BRAND_MARKS) as (keyof typeof BRAND_MARKS)[]

describe('브랜드 표식 — 한 벌의 규칙', () => {
  it('vocaflow 를 뺀 15 브랜드 전부가 표식을 갖고, vocaflow 는 없다', () => {
    const want = BRAND_CATALOG.map((b) => b.id).filter((id) => id !== 'vocaflow').sort()
    expect(ids.slice().sort()).toEqual(want)
    expect(ids).toHaveLength(15)
    expect(hasBrandMark('vocaflow')).toBe(false)
  })

  it('도형은 세 개 이하이고 실루엣이 서로 같지 않다', () => {
    const seen = new Set<string>()
    for (const id of ids) {
      expect(BRAND_MARKS[id].prims.length).toBeLessThanOrEqual(3)
      const key = BRAND_MARKS[id].prims.map((p) => p.el).join('')
      expect(seen.has(key)).toBe(false)
      seen.add(key)
    }
  })

  it('단색 · 선 굵기 하나 · 그라디언트/그림자/이미지/글자 없음', () => {
    for (const id of ids) {
      const svg = brandMarkSvg(id, 0, 0, 80, '#123456')
      expect(svg).toContain(`stroke-width="${MARK_STROKE}"`)
      expect(svg.match(/stroke-width=/g)).toHaveLength(1)
      const colors = new Set(svg.match(/#[0-9a-fA-F]{6}/g))
      expect([...colors]).toEqual(['#123456'])
      expect(svg).not.toMatch(/Gradient|filter|<image|<text|opacity|url\(/)
    }
  })
})

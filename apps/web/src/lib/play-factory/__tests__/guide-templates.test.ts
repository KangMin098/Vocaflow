// apps/web/src/lib/play-factory/__tests__/guide-templates.test.ts
import { describe, expect, it } from 'vitest'

import { ACTIVITY_KINDS, GUIDE_DEFAULTS, bannedPhrases, linkHazards, type PlayGuidePack } from '../guide-pack'
import { GUIDE_TEMPLATES, ISLAND_BANDS, islandBand, pickTemplate, templateTexts } from '../guide-templates'

describe('guide-templates', () => {
  it('유형 8 × 구간 3 = 24, id 가 겹치지 않는다', () => {
    expect(GUIDE_TEMPLATES).toHaveLength(24)
    expect(new Set(GUIDE_TEMPLATES.map((t) => t.id)).size).toBe(24)
    for (const k of ACTIVITY_KINDS) for (const b of ISLAND_BANDS) expect(GUIDE_TEMPLATES.some((t) => t.kind === k && t.band === b)).toBe(true)
  })

  it('공용 금지 문구와 틀별 금지 표현이 틀·예시에 없다', () => {
    for (const t of GUIDE_TEMPLATES) {
      const texts = templateTexts(t)
      expect(texts.flatMap(bannedPhrases), t.id).toEqual([])
      for (const b of t.banned) for (const s of texts) expect(s.includes(b), `${t.id}: ${b}`).toBe(false)
      expect(t.banned.length).toBeGreaterThan(0)
      expect(t.example.open).not.toMatch(/\{(topic|word)\}/)
    }
  })

  it('영어 한 문장은 상한 낱말 수 안', () => {
    for (const t of GUIDE_TEMPLATES) for (const m of [t.open, t.point, t.link]) {
      expect(m.en.trim().split(/\s+/).length, t.id).toBeLessThanOrEqual(GUIDE_DEFAULTS.enSentenceMaxWords)
    }
  })

  it('잇기에 위험 낱말이 없다', () => {
    for (const t of GUIDE_TEMPLATES) {
      const g = { version: 1, grade: 'B', island: 1, learnKo: 'x', moments: { link: { ...t.link, answer: { kind: 'did_it' } } } } as PlayGuidePack
      expect(linkHazards(g), t.id).toEqual([])
    }
  })

  it('섬 1~3 은 같은 그림 다시 찾기, 5~6 만 생각 견주기', () => {
    for (const k of ACTIVITY_KINDS) {
      for (const i of [1, 2, 3, 4]) expect(pickTemplate(k, i).pointChangesBelief).toBe(false)
      for (const i of [5, 6]) expect(pickTemplate(k, i).pointChangesBelief).toBe(true)
    }
    expect(islandBand(3)).toBe('3-4')
    expect(() => pickTemplate('draw', 0)).toThrow()
    expect(() => pickTemplate('draw', 7)).toThrow()
  })
})

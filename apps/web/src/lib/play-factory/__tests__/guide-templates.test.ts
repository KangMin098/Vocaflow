// apps/web/src/lib/play-factory/__tests__/guide-templates.test.ts
import { describe, expect, it } from 'vitest'

import { GUIDE_DEFAULTS, LATER_LINE_TEMPLATES, LOOP_KINDS, LOOP_RULES, bannedPhrases, linkHazards, type LinkKind, type PlayGuidePack } from '../guide-pack'
import {
  DEFAULT_PARENT_TIP,
  ISLAND_WORDS,
  LOOP_TEMPLATES,
  englishOutsideIsland,
  linkAllowed,
  momentsFromLoop,
  pickLoopTemplate,
  templateEnglish,
  templateTexts,
} from '../guide-templates'

describe('guide-templates 2판 — 고리 6 × 세 순간', () => {
  it('고리 유형마다 틀 하나, 허용 잇기는 LOOP_RULES.links 와 같고 잇기 틀이 모두 있다', () => {
    expect(LOOP_TEMPLATES.map((t) => t.kind)).toEqual([...LOOP_KINDS])
    for (const t of LOOP_TEMPLATES) {
      expect(t.links).toEqual(LOOP_RULES[t.kind].links)
      expect(t.lowestIsland).toBe(LOOP_RULES[t.kind].lowestIsland)
      expect(t.laterLineKo).toBe(LATER_LINE_TEMPLATES[t.kind])
      for (const l of t.links) expect(t.link[l], `${t.kind}.${l}`).toBeDefined()
      expect(Object.keys(t.link).every((l) => t.links.includes(l as LinkKind))).toBe(true)
      expect(t.activityKinds.length).toBeGreaterThan(0)
    }
  })

  it('금지 문구·틀별 금지 표현이 없고 자리표시는 예시에서 모두 채워진다', () => {
    for (const t of LOOP_TEMPLATES) {
      const texts = templateTexts(t)
      expect(texts.flatMap(bannedPhrases), t.id).toEqual([])
      for (const b of t.banned) for (const s of texts) expect(s.includes(b), `${t.id}: ${b}`).toBe(false)
      const { moments } = momentsFromLoop({ kind: t.kind }, t.example)
      for (const m of Object.values(moments)) expect(JSON.stringify(m)).not.toMatch(/\{(thing|thingKo|topic)\}/)
    }
  })

  it('영어 한 문장은 상한 낱말 수 안', () => {
    for (const t of LOOP_TEMPLATES) for (const en of templateEnglish(t)) {
      expect(en.trim().split(/\s+/).length, t.id).toBeLessThanOrEqual(GUIDE_DEFAULTS.enSentenceMaxWords)
    }
  })

  it('섬 1~3 유형의 영어는 그 섬 낱말과 {thing} 만 쓴다', () => {
    for (const t of LOOP_TEMPLATES.filter((x) => x.lowestIsland <= 3)) {
      for (const en of templateEnglish(t)) expect(englishOutsideIsland(en.replace(/\{thing\}/g, ''), t.lowestIsland), `${t.id}: ${en}`).toEqual([])
    }
  })

  it('섬 1~3 기본 부모 도움말이 쓰이고, 잇기에 위험 낱말이 없다', () => {
    expect(pickLoopTemplate('find_count').open.parentTipKo).toBe(DEFAULT_PARENT_TIP)
    expect(DEFAULT_PARENT_TIP).toBe('어림이 틀려도 고쳐 주지 마세요. 세어 보면 스스로 압니다.')
    for (const t of LOOP_TEMPLATES) for (const l of t.links) {
      const { moments } = momentsFromLoop({ kind: t.kind }, t.example, l)
      const g = { version: 1, grade: 'B', island: 6, learnKo: 'x', moments: { link: moments.link } } as PlayGuidePack
      expect(linkHazards(g), `${t.kind}.${l}`).toEqual([])
    }
  })

  it('momentsFromLoop: 열기·짚기는 answer 없이 고리를 쓰고, 잇기는 did_it · 허용 밖 잇기는 첫 허용으로', () => {
    const r = momentsFromLoop({ kind: 'find_count' }, { thing: 'cats', thingKo: '고양이' }, 'draw')
    expect(r.linkKind).toBe('find')
    expect(r.moments.open.answer).toBeUndefined()
    expect(r.moments.point.answer).toBeUndefined()
    expect(r.moments.link.answer).toEqual({ kind: 'did_it' })
    expect(r.moments.open.en).toBe('How many cats?')
    expect(r.moments.open.laterLineKo).toBe(LATER_LINE_TEMPLATES.find_count)
    expect(r.moments.point.replies).toHaveLength(3)
    expect(linkAllowed('compare_order', 'together')).toBe(true)
    expect(linkAllowed('find_count', 'together')).toBe(false)
  })
})

describe('englishOutsideIsland', () => {
  it('섬 1: 수·색·big·small·동물·How many / Where is 는 범위 안, 복수형 허용', () => {
    expect(englishOutsideIsland('How many red cats?', 1)).toEqual([])
    expect(englishOutsideIsland('Where is the big dog?', 1)).toEqual([])
    expect(englishOutsideIsland('Is it the same?', 1)).toEqual(['same'])
  })
  it('섬 2 는 same·different·next, 섬 3 은 long·short·tall·first·more 를 더한다', () => {
    expect(englishOutsideIsland('Same or different?', 2)).toEqual([])
    expect(englishOutsideIsland('Which is long?', 2)).toEqual(['long'])
    expect(englishOutsideIsland('Which is long and tall?', 3)).toEqual([])
    expect(ISLAND_WORDS[3]).toEqual(expect.arrayContaining(['same', 'first', 'two', 'green']))
  })
  it('이야기 낱말은 범위 안, 섬 4 이상은 검사하지 않는다', () => {
    expect(englishOutsideIsland('Where is the cube?', 1)).toEqual(['cube'])
    expect(englishOutsideIsland('Where is the cube?', 1, ['cube'])).toEqual([])
    expect(englishOutsideIsland('Why does the ice melt?', 4)).toEqual([])
  })
})

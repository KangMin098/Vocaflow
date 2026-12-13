// apps/web/src/lib/play-content/__tests__/curriculum-plan.test.ts
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { ACTIVITY_REGISTRY } from '@/components/kids/activities/registry'
import { KIDS_UNITS } from '@/app/kids/_data/catalog'
import { ISLAND_ONE_THEMES } from '../island-one'
import { CURRICULUM_ISLANDS, CURRICULUM_UNITS, KCURR1_EXCLUSIONS, KCURR2_DEFERRED, KCURR2_EXCLUSIONS, curriculumTotals, todoLevelFor, wordsIntroducedThrough } from '../curriculum-plan'

type KcurrWord = { word: string; list: 1 | 2 }
const kcurr = JSON.parse(readFileSync(new URL('../../../../../../scripts/kids/curriculum-v2/kcurr2022.json', import.meta.url), 'utf8')) as { words: KcurrWord[] }
const listOf = new Map(kcurr.words.map(w => [w.word, w.list]))

describe('curriculum plan v2', () => {
  it('has 6 islands, 30 levels and 180 units with six units per level', () => {
    expect(CURRICULUM_ISLANDS).toHaveLength(6)
    const levels = CURRICULUM_ISLANDS.flatMap(i => i.levels)
    expect(levels.map(l => l.order)).toEqual(Array.from({ length: 30 }, (_, i) => i + 1))
    expect(CURRICULUM_UNITS).toHaveLength(180)
    expect(new Set(CURRICULUM_UNITS.map(u => u.id)).size).toBe(180)
    for (const level of levels) expect(level.unitIds).toHaveLength(6)
  })

  it('makes every sixth unit a review unit with no new words', () => {
    CURRICULUM_UNITS.forEach((unit, index) => {
      expect(unit.unitInLevel).toBe((index % 6) + 1)
      expect(unit.levelOrder).toBe(Math.floor(index / 6) + 1)
      expect(unit.kind).toBe(unit.unitInLevel === 6 ? 'review' : 'teach')
      if (unit.kind === 'review') expect(unit.newWords).toEqual([])
    })
  })

  it('never introduces a word twice', () => {
    const all = CURRICULUM_UNITS.flatMap(u => u.newWords)
    expect(new Set(all).size).toBe(all.length)
  })

  it('uses the specified new-word counts per island', () => {
    const expected: Record<number, number> = { 2: 8, 3: 12, 4: 12, 5: 15, 6: 15 }
    for (const unit of CURRICULUM_UNITS.filter(u => u.island > 1 && u.kind === 'teach')) expect(unit.newWords, unit.id).toHaveLength(expected[unit.island])
    for (const unit of CURRICULUM_UNITS) for (const w of unit.sightWords ?? []) expect(unit.newWords).toContain(w)
    expect(CURRICULUM_UNITS.filter(u => u.island === 4 && u.kind === 'teach').every(u => u.sightWords?.length === 4)).toBe(true)
  })

  it('mirrors island 1 from the existing base units and ISLAND_ONE_THEMES', () => {
    const island = CURRICULUM_UNITS.filter(u => u.island === 1)
    expect(island.map(u => u.id)).toEqual([...KIDS_UNITS.map(u => u.id), ...ISLAND_ONE_THEMES.map(t => t[0])])
    ISLAND_ONE_THEMES.forEach(([id, title, line]) => {
      const unit = island.find(u => u.id === id)!
      expect(unit.title).toBe(title)
      expect(unit.practiceWords).toEqual(line.split(' '))
    })
    KIDS_UNITS.forEach(base => expect(island.find(u => u.id === base.id)!.practiceWords).toEqual([...base.wordIds]))
    expect(new Set(island.flatMap(u => u.practiceWords ?? [])).size).toBe(curriculumTotals().perIsland[0])
  })

  it('uses only registered activity kinds, five days per unit', () => {
    const kinds = new Set(Object.keys(ACTIVITY_REGISTRY))
    for (const unit of CURRICULUM_UNITS) {
      expect(unit.activities).toHaveLength(5)
      for (const day of unit.activities) for (const kind of day) expect(kinds.has(kind), `${unit.id} ${kind}`).toBe(true)
    }
  })

  it('takes every island 2+ word from the exported 2022 curriculum lists', () => {
    for (const unit of CURRICULUM_UNITS.filter(u => u.island > 1)) for (const w of unit.newWords) {
      expect(listOf.has(w), `${unit.id} ${w}`).toBe(true)
      expect(KCURR1_EXCLUSIONS[w] ?? KCURR2_EXCLUSIONS[w]).toBeUndefined()
      expect(KCURR2_DEFERRED).not.toContain(w)
    }
  })

  it('covers every non-excluded elementary word (kcurr2022_1) by the end of island 5', () => {
    const through5 = new Set(wordsIntroducedThrough(25))
    const missing = kcurr.words.filter(w => w.list === 1 && !KCURR1_EXCLUSIONS[w.word] && !through5.has(w.word)).map(w => w.word)
    expect(missing).toEqual([])
    for (const w of Object.keys(KCURR1_EXCLUSIONS)) expect(listOf.get(w)).toBe(1)
  })

  it('brings in middle-school words only after the elementary list is used up', () => {
    // 초등 목록 내용어 719개 < 섬 2~4 칸 800개 — 중학 낱말은 섬 4 둘째 레벨부터 빈칸을 채우고,
    // 그 뒤의 초등 낱말은 섬 4 주제 유닛(때·자리·학교…)과 사이트 워드 칸에만 남는다.
    const firstList2 = CURRICULUM_UNITS.find(u => u.island > 1 && u.newWords.some(w => listOf.get(w) === 2))!
    expect(firstList2.island).toBe(4)
    expect(firstList2.levelOrder).toBeGreaterThanOrEqual(17)
    expect(CURRICULUM_UNITS.filter(u => u.island <= 3).flatMap(u => u.newWords).every(w => listOf.get(w) !== 2 || w === 'rice')).toBe(true)
    const list1After4 = CURRICULUM_UNITS.filter(u => u.island > 4).flatMap(u => u.newWords).filter(w => listOf.get(w) === 1)
    for (const w of list1After4) expect(CURRICULUM_UNITS.some(u => u.sightWords?.includes(w)), w).toBe(true)
  })

  it('totals the plan near the 2,000-word rung', () => {
    const totals = curriculumTotals()
    expect(totals.perIsland).toEqual([74, 200, 300, 300, 375, 375])
    expect(totals.total).toBe(1624)
    expect(totals.total).toBeGreaterThan(1500)
    expect(totals.total).toBeLessThanOrEqual(2000)
  })

  it('maps islands to rungs, grades and Todo levels', () => {
    expect(CURRICULUM_ISLANDS.map(i => i.rung)).toEqual([0, 0, 1, 1, 2, 2])
    expect(todoLevelFor(1)).toBe('A')
    expect(todoLevelFor(30)).toBe('Z')
    for (const unit of CURRICULUM_UNITS) {
      expect(unit.todoLevel).toBe(todoLevelFor(unit.levelOrder))
      expect(unit.reader.title.length).toBeGreaterThan(0)
      expect(unit.reader.pattern.length).toBeGreaterThan(0)
    }
    expect(CURRICULUM_UNITS.filter(u => u.island >= 4).every(u => u.writing)).toBe(true)
  })
})

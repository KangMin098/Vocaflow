// apps/web/src/lib/play-content/__tests__/chants.test.ts
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { projectPlayChantUnits } from '../chants'
import { activityWords, type KidsUnit, type KidsWord } from '@/components/kids/contracts'
import { validatePlayBundle } from '@/app/kids/_data/bundles'
const bundle = validatePlayBundle(JSON.parse(readFileSync(path.resolve(process.cwd(), '../../scripts/kids/expansion/island-one.bundle.json'), 'utf8')))
const words = [...new Map(bundle.courses.flatMap(course => course.activities.flatMap(activityWords)).map(word => [word.word, word])).values()]
describe('vetted source-unit rhythm groups', () => {
  it('covers all 30 units and every source word in 64 groups of 2–4 without reordering', () => {
    const before = JSON.stringify(bundle.units), result = projectPlayChantUnits(bundle.units, [...words].reverse())
    expect(result).toHaveLength(30); expect(result.flatMap(unit => unit.groups)).toHaveLength(64)
    for (const unit of result) {
      expect(unit.groups.flat().map(word => word.word)).toEqual(bundle.units.find(source => source.id === unit.id)!.wordIds)
      expect(unit.groups.every(group => group.length >= 2 && group.length <= 4)).toBe(true)
    }
    expect(JSON.stringify(bundle.units)).toBe(before)
  })
  it('omits the whole unit when any source word loses server approval', () => {
    const safe = words.filter(word => word.word !== 'ear')
    expect(projectPlayChantUnits(bundle.units, safe).map(unit => unit.id)).toEqual(bundle.units.filter(unit => !unit.wordIds.includes('ear')).map(unit => unit.id))
  })
  it('rejects repeated and one-word source lists and handles empty inputs', () => {
    const unit = bundle.units[0]
    expect(projectPlayChantUnits([{ ...unit, wordIds: ['sun', 'sun'] }, { ...unit, wordIds: ['sun'] }], words)).toEqual([])
    expect(projectPlayChantUnits([], words)).toEqual([]); expect(projectPlayChantUnits(bundle.units, [])).toEqual([])
  })
  it.each([2,3,4,5,6,7,8,9,10,11,12])('never creates an isolated single word for size %s', size => {
    const source = Array.from({ length: size }, (_, index) => ({ ...words[0], word: `word${index}` })) as KidsWord[]
    const unit = { ...bundle.units[0], wordIds: source.map(word => word.word) } as KidsUnit
    const groups = projectPlayChantUnits([unit], source)[0].groups
    expect(groups.every(group => group.length >= 2 && group.length <= 4)).toBe(true); expect(groups.flat()).toHaveLength(size)
  })
})

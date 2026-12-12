// apps/web/src/lib/course/__tests__/representative-units.test.ts
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { parseCourse } from '../model'

const sql = readFileSync(resolve(process.cwd(), '../../supabase/migrations/20261207091000_course_representative_units.sql'), 'utf8')
const definitions = [...sql.matchAll(/\('([^']+)','([^']+)',(\d+),'([^']+)','(\[.*\])'::jsonb,true\)/g)].map((match) => parseCourse({
  id: match[1], series: match[2], volume_step: Number(match[3]), title: match[4], units: JSON.parse(match[5]),
}))

describe('representative course references', () => {
  it('contains three valid published-volume references at V2, V4 and V5', () => {
    expect(definitions).toHaveLength(3)
    expect(definitions.every(Boolean)).toBe(true)
    expect(definitions.map((course) => course?.volume_step)).toEqual([2, 4, 5])
  })
  it('transfers the unit vocabulary and structure to another article on the second step', () => {
    for (const course of definitions) {
      const unit = course!.units[0]
      expect(unit.steps).toHaveLength(4)
      expect(unit.wordTags.length).toBeGreaterThan(0)
      expect(unit.structureTags.length).toBeGreaterThan(0)
      unit.steps.slice(1).forEach((step, index) => expect(step.materialId).not.toBe(unit.steps[index].materialId))
      const ids = unit.steps.flatMap((step) => step.itemIds)
      expect(new Set(ids).size).toBe(ids.length)
    }
  })
})

// apps/web/src/lib/play-factory/__tests__/guide-pilots.test.ts
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { loopCoherence, type PlayGuidePack } from '../guide-pack'

/** 시범 6권(scripts/play/guide/pilot)이 「세 순간이 같은 고리를 묻는가」 검사를 통과하는지 — 2판 §2 점검을 회귀로 고정. */
const dir = join(__dirname, '../../../../../../scripts/play/guide/pilot')
const pilots = readdirSync(dir).filter((f) => f.endsWith('.json') && !f.includes('summary'))
  .map((f) => JSON.parse(readFileSync(join(dir, f), 'utf8')) as { title?: string; elements?: { guide?: PlayGuidePack } })
  .filter((p) => p.elements?.guide?.loop)

describe('pilot guide packs', () => {
  it('finds the six pilots', () => expect(pilots.length).toBe(6))
  it('covers all three island 1~3 loop kinds', () => {
    expect(new Set(pilots.map((p) => p.elements!.guide!.loop!.kind))).toEqual(new Set(['find_count', 'sort_pattern', 'compare_order']))
  })
  for (const p of pilots) it(`${p.title}: three moments ask the same loop`, () => expect(loopCoherence(p.elements!.guide!)).toEqual([]))
})

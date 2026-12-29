// apps/web/src/components/kids/papercut/motion/thing/__tests__/meal.test.ts
import { describe, expect, it } from 'vitest'
import { meaningScene, planScenes } from '../../day/word-scenes'
import { WORD_ART } from '../../../game-art/word-art.generated'
import { isMeal, MEALS, THING_SEQUENCES } from '../parts'
import atlas from '../meal-atlas.json'
import { buildLetterIsland, letterIslandWordArt } from '@/lib/play-content/letter-island'
import { readFileSync } from 'node:fs'

describe('담긴 것', () => {
  it('네 음식이 실제 계획에 나오며 기존 해와 두 장면을 볼 수 있던 날을 지킨다', () => {
    const plans = buildLetterIsland().courses.map(c => ({
      day: `${c.unitId}/${c.dayInUnit}`, words: [...planScenes(c, WORD_ART).values()].map(s => s.word),
    }))
    const words = new Set(plans.flatMap(p => p.words))
    for (const w of ['juice', 'jam', 'soup', 'salad']) expect(words.has(w), w).toBe(true)
    expect(plans.find(p => p.day === 'i2-l06-u1/5')?.words).toContain('sun')
    expect(plans.find(p => p.day === 'i2-l09-u5/5')?.words).toHaveLength(2)
  })
  it('코스의 카드와 같은 칸을 쓰고 모든 프레임이 시트 안에 있다', () => {
    const cells = JSON.parse(readFileSync('../../art-src/game/thing/things-src.json', 'utf8'))
    const art = letterIslandWordArt()
    expect(Object.keys(atlas.frames).sort()).toEqual(Object.keys(MEALS).sort())
    for (const [word, f] of Object.entries(atlas.frames)) {
      expect(cells[word]).toEqual(art[word])
      expect(f.x + f.w).toBeLessThanOrEqual(atlas.width)
      expect(f.y + f.h).toBeLessThanOrEqual(atlas.height)
    }
  })
  it('음식 네 가지는 서로 다른 동작, 그릇 두 가지는 견본으로만 둔다', () => {
    const words = Object.keys(MEALS).filter(isMeal)
    expect(words.sort()).toEqual(['jam', 'juice', 'salad', 'soup'])
    expect(new Set(words.map(w => MEALS[w])).size).toBe(4)
    for (const word of words) expect(meaningScene(word, {})).toEqual({ scene: 'meal', word })
    for (const word of ['glass', 'bottle']) expect(meaningScene(word, {})).toBeNull()
    expect(THING_SEQUENCES.meal.steps[0]).toMatchObject({ at: 0, part: 'line', move: 'say' })
    expect(THING_SEQUENCES.meal.steps[1].at).toBeGreaterThanOrEqual(860)
    expect(THING_SEQUENCES.meal.skippable).toBe(true)
  })
})

// apps/web/src/lib/play-factory/__tests__/story-model.test.ts
import { describe, expect, it } from 'vitest'
import { PLAY_SNACK_STORY } from '@/lib/play-content/stories'
import { parsePlayStoryBrief, storyBriefFromExisting, storyProductionPlan } from '../story-model'

const brief = () => storyBriefFromExisting(PLAY_SNACK_STORY)

describe('Play story production specification', () => {
  it('prefills a detached specification without modifying existing story assets', () => {
    const original = JSON.stringify(PLAY_SNACK_STORY)
    const input = brief()
    expect(input).toMatchObject({ id: 'pip-snack', revision: 1, vLevel: 0 })
    expect(input.scenes).toHaveLength(4)
    input.scenes[0].words.push('sun')
    input.scenes[0].description = 'Changed production description'
    expect(JSON.stringify(PLAY_SNACK_STORY)).toBe(original)
    expect(input).not.toHaveProperty('image')
    expect(input.scenes[0]).not.toHaveProperty('audio')
  })
  it('normalizes and detaches valid title, descriptions and word arrays', () => {
    const input = brief()
    input.title = `  ${input.title}  `
    input.scenes[0].description = `  ${input.scenes[0].description}  `
    const parsed = parsePlayStoryBrief(input)
    expect(parsed.title).toBe(PLAY_SNACK_STORY.title)
    expect(parsed.scenes[0].description).toBe(PLAY_SNACK_STORY.scenes[0].description)
    expect(parsed.scenes[0].words).not.toBe(input.scenes[0].words)
    parsed.scenes[0].words.push('sun')
    expect(input.scenes[0].words).toEqual(['bread', 'cup'])
  })
  it.each([null, [], 'story', 42, {}, { ...brief(), id: '../story' }, { ...brief(), id: 'A-story' }, { ...brief(), revision: 0 }, { ...brief(), revision: 1.5 }, { ...brief(), revision: 10000 }, { ...brief(), title: ' ' }, { ...brief(), title: 'x'.repeat(101) }, { ...brief(), vLevel: 1 }])('rejects invalid story headers %#', input => {
    expect(() => parsePlayStoryBrief(input)).toThrow()
  })
  it.each([[], brief().scenes.slice(0, 3), [...brief().scenes, brief().scenes[0]], Array(4), [brief().scenes[0], undefined, ...brief().scenes.slice(2)]])('requires four actual scenes %#', scenes => {
    expect(() => parsePlayStoryBrief({ ...brief(), scenes })).toThrow()
  })
  it.each([
    null, { description: 'short', words: ['sun'] }, { description: 'x'.repeat(801), words: ['sun'] },
    { description: 'A complete original picture scene.', words: [] },
    { description: 'A complete original picture scene.', words: ['sun', 'sun'] },
    { description: 'A complete original picture scene.', words: ['Sun'] },
    { description: 'A complete original picture scene.', words: ['ice-cream'] },
    { description: 'A complete original picture scene.', words: [42] },
    { description: 'A complete original picture scene.', words: ['sun', 'cup', 'milk', 'bread', 'family'] },
    { description: 'A complete original picture scene.', words: Array(1) },
  ])('rejects invalid scene descriptions and target words %#', scene => {
    expect(() => parsePlayStoryBrief({ ...brief(), scenes: [scene, ...brief().scenes.slice(1)] })).toThrow()
  })
  it('builds four exact atlas coordinates, audible captions and an original Pip prompt without mutation', () => {
    const input = parsePlayStoryBrief(brief())
    const snapshot = JSON.stringify(input)
    const plan = storyProductionPlan(input)
    expect(plan.scenes.map(({ x, y }) => [x, y])).toEqual([[0, 0], [1, 0], [0, 1], [1, 1]])
    expect(plan.scenes.map(scene => scene.caption)).toEqual(['Bread. Cup.', 'Milk. Cup.', 'Bread. Family.', 'Happy. Family.'])
    expect(plan.scenes.map(scene => scene.id)).toEqual([1, 2, 3, 4].map(index => `pip-snack-scene-${index}`))
    expect(plan.prompt).toContain('owned Pip character reference')
    expect(plan.prompt).toContain('Do not imitate commercial characters or artwork')
    expect(plan.prompt).toContain('no text or lettering')
    expect(plan.prompt).toContain('Panel 4 (column 2, row 2)')
    expect(plan.prompt).toContain('\n')
    expect(JSON.stringify(input)).toBe(snapshot)
    plan.scenes[0].words.push('sun')
    expect(input.scenes[0].words).toEqual(['bread', 'cup'])
  })
})

// apps/web/src/components/kids/__tests__/skill-recommend.test.ts
// @vitest-environment happy-dom
import { beforeEach, describe, expect, it } from 'vitest'
import { recommendForSkill, writeGhost } from '@/lib/play-content/ghost-run'

describe('이번 주 덜 자란 기능 놀이 추천', () => {
  beforeEach(() => localStorage.clear())
  it('recommends a play of the weakest skill when one exists', () => {
    expect(recommendForSkill(['scene-order', 'letter-tiles', 'sound-compare'], 'listen')).toBe('sound-compare')
    expect(recommendForSkill(['scene-order', 'letter-tiles'], 'write')).toBe('letter-tiles')
  })
  it('falls back to all plays when the skill has no play here', () => {
    expect(recommendForSkill(['scene-order', 'letter-tiles'], 'speak')).toBe('scene-order')
    expect(recommendForSkill(['scene-order', 'learned-say'], 'speak')).toBe('learned-say')
    expect(recommendForSkill(['scene-order', 'letter-tiles'], null)).toBe('scene-order')
    expect(recommendForSkill(['scene-order'], 'listen')).toBe('scene-order')
  })
  it('still prefers untried plays inside the skill', () => {
    writeGhost('sound-compare', { got: 3, total: 5 })
    expect(recommendForSkill(['sound-compare', 'learned-listen', 'scene-order'], 'listen')).toBe('learned-listen')
  })
})

// apps/web/src/components/kids/papercut/motion/__tests__/timelines.test.ts
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { SKIP_WITHIN_S, TimelinePlayer } from '../core'
import { CHOOSE_CORRECT, CHOOSE_WRONG, ISLAND_OPEN, LIMITS, REWARD_COMPLETE } from '../timelines'

describe('reward timelines (canon §6: reward ≤2.5s, island open ≤6s, skip ≤0.2s)', () => {
  it('stays inside the length limits', () => {
    expect(REWARD_COMPLETE.length).toBeLessThanOrEqual(LIMITS.reward)
    expect(CHOOSE_CORRECT.length).toBeLessThanOrEqual(1.5)
    expect(CHOOSE_WRONG.length).toBeLessThanOrEqual(0.6)
    expect(ISLAND_OPEN.length).toBeLessThanOrEqual(LIMITS.islandOpen)
    for (const tl of [REWARD_COMPLETE, ISLAND_OPEN, CHOOSE_CORRECT]) for (const cue of tl.cues) expect(cue.at + (cue.dur ?? 0)).toBeLessThanOrEqual(tl.length)
  })
  it('a tap mid-reward ends it within one step of the outside clock', () => {
    const ends: number[] = []
    const p = new TimelinePlayer(REWARD_COMPLETE, e => { if (e.type === 'end') ends.push(p.time) })
    p.advance(1.0)
    p.skip()
    expect(p.finished).toBe(true)
    expect(ends[0] - 1.0).toBeLessThanOrEqual(SKIP_WITHIN_S)
  })
  it('CSS delays match the timeline data (paper-reward.css)', () => {
    const css = readFileSync(path.join(__dirname, '../../paper-reward.css'), 'utf8')
    const ms = (sel: string) => Number(new RegExp(String.raw`${sel}[^{]*\{[^}]*animation-delay: (\d+)ms`).exec(css)?.[1])
    const at = (id: string) => Math.round(REWARD_COMPLETE.cues.find(c => c.id === id)!.at * 1000)
    expect(ms('pc-complete-stamp')).toBe(at('stamp'))
    expect(ms('pc-complete-star-2')).toBe(at('star-2'))
    const lastStar = at('star-2') + 800
    expect(lastStar).toBeLessThanOrEqual(2500)
  })
})

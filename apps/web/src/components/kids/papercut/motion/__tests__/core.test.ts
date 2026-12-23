// apps/web/src/components/kids/papercut/motion/__tests__/core.test.ts
import { describe, expect, it } from 'vitest'
import { ambientScale, FrameGovernor, PathFollower, Spring, SPRINGS, TimelinePlayer, type TimelineEvent } from '../core'

describe('Spring', () => {
  it('settles on the target without fixed-time easing', () => {
    const s = new Spring(0, SPRINGS.pop).set(1)
    let peak = 0
    for (let i = 0; i < 120; i++) peak = Math.max(peak, s.step(1 / 60))
    expect(peak).toBeGreaterThan(1) // 튐(넘쳤다 돌아옴)
    expect(s.value).toBeCloseTo(1, 2)
  })
  it('snap moves instantly (reduced motion)', () => {
    const s = new Spring(0).set(5).snap()
    expect(s.value).toBe(5)
    expect(s.resting).toBe(true)
  })
})

describe('PathFollower', () => {
  const path = new PathFollower([{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 10 }])
  it('walks by distance and reports direction', () => {
    expect(path.at(0.25)).toMatchObject({ x: 5, y: 0 })
    expect(path.at(0.75).y).toBeCloseTo(5)
    expect(path.at(0.75).angle).toBeCloseTo(Math.PI / 2)
  })
  it('measures distance to the line', () => {
    expect(path.nearest({ x: 5, y: 2 }).distance).toBeCloseTo(2)
  })
  it('places evenly spaced spots on the line', () => {
    const spots = path.evenly(0, 1, 4)
    expect(spots).toHaveLength(4)
    for (const p of spots) expect(path.nearest(p).distance).toBeLessThan(1e-9)
  })
})

describe('TimelinePlayer', () => {
  const tl = { id: 'stamp', length: 2, skippable: true, cues: [{ at: 1, id: 'star' }, { at: 0.2, id: 'stamp' }, { at: 1.9, id: 'final:rest' }] }
  it('fires cues in order as the outside clock advances', () => {
    const seen: string[] = []
    const p = new TimelinePlayer(tl, e => seen.push(e.type === 'cue' ? e.cue.id : `end:${e.skipped}`))
    p.advance(0.5); expect(seen).toEqual(['stamp'])
    p.advance(1.6); expect(seen).toEqual(['stamp', 'star', 'final:rest', 'end:false'])
  })
  it('skip ends at once and still lands the final state', () => {
    const seen: TimelineEvent[] = []
    const p = new TimelinePlayer(tl, e => seen.push(e))
    p.advance(0.3); p.skip()
    expect(p.finished).toBe(true)
    expect(seen.map(e => (e.type === 'cue' ? e.cue.id : `end:${e.skipped}`))).toEqual(['stamp', 'final:rest', 'end:true'])
  })
})

describe('FrameGovernor', () => {
  it('sheds particles, then mesh, then parallax when frames stay low', () => {
    const g = new FrameGovernor({ minFps: 45, holdSeconds: 1, sample: 60 })
    const shed: string[] = []
    for (let i = 0; i < 200; i++) { const f = g.frame(1 / 30); if (f) shed.push(f) }
    expect(shed).toEqual(['particles', 'mesh', 'parallax'])
  })
  it('keeps everything at 60fps', () => {
    const g = new FrameGovernor()
    for (let i = 0; i < 200; i++) expect(g.frame(1 / 60)).toBeNull()
    expect(g.averageFps).toBeCloseTo(60)
  })
})

describe('ambientScale', () => {
  it('halves while English plays and is zero under reduced motion', () => {
    expect(ambientScale(false, false)).toBe(1)
    expect(ambientScale(true, false)).toBe(0.5)
    expect(ambientScale(true, true)).toBe(0)
  })
})

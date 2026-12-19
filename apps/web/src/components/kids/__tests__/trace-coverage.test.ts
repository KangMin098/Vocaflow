// apps/web/src/components/kids/__tests__/trace-coverage.test.ts
import { describe, expect, it } from 'vitest'
import { densify, inkWidth, traceCoverage, traceMilestone, traceRadius, TRACE_DONE_RATIO, type Point } from '../trace-coverage'

const line: Point[] = Array.from({ length: 21 }, (_, i) => [100 + i * 10, 150])

describe('trace road lighting (feedback, not a grade)', () => {
  it('lights only the road cells the child passed near', () => {
    const half = traceCoverage(line, densify([[100, 152], [200, 148]]), traceRadius('touch'))
    expect(half.lit.slice(0, 11).every(Boolean)).toBe(true)
    expect(half.lit.slice(15).some(Boolean)).toBe(false)
    expect(half.ratio).toBeLessThan(TRACE_DONE_RATIO)
    expect(traceCoverage(line, densify([[100, 150], [300, 150]]), 24).ratio).toBe(1)
  })
  it('a quick stroke with few sample points still lights the road between them', () => {
    expect(traceCoverage(line, [[100, 150], [300, 150]], 24).ratio).toBeLessThan(0.3)
    expect(traceCoverage(line, densify([[100, 150], [300, 150]]), 24).ratio).toBe(1)
  })
  it('scribbling far from the road lights nothing', () => {
    expect(traceCoverage(line, densify([[10, 10], [390, 20]]), 32).ratio).toBe(0)
  })
  it('pen is drawn thinner or thicker by pressure; fingers get one friendly width and more room', () => {
    expect(inkWidth('pen', 0.1)).toBe(7); expect(inkWidth('pen', 1)).toBe(16); expect(inkWidth('pen', 0)).toBe(11)
    expect(inkWidth('touch', 0.9)).toBe(12)
    expect(traceRadius('touch')).toBeGreaterThan(traceRadius('pen'))
  })
})

describe('trace progress milestones (sound ladder)', () => {
  it('steps through quarters of the finish line and caps at done', () => {
    expect(traceMilestone(0)).toBe(0)
    expect(traceMilestone(NaN)).toBe(0)
    expect(traceMilestone(TRACE_DONE_RATIO * 0.24)).toBe(0)
    expect(traceMilestone(TRACE_DONE_RATIO * 0.25)).toBe(1)
    expect(traceMilestone(TRACE_DONE_RATIO * 0.5)).toBe(2)
    expect(traceMilestone(TRACE_DONE_RATIO * 0.75)).toBe(3)
    expect(traceMilestone(TRACE_DONE_RATIO)).toBe(4)
    expect(traceMilestone(1)).toBe(4)
  })
})

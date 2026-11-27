// apps/web/src/lib/reader/__tests__/scene-motion.test.ts
import { describe, expect, it } from 'vitest'
import { imagePlacement, layerDisplacement, motionEnvelope, motionForArtwork, MOTION_ARTWORK_SAMPLES, validMotionSpec } from '../scene-motion'

describe('shared illustrated scene motion contract', () => {
  it('accepts all reviewed artwork profiles and never infers motion for an unknown image', () => {
    for (const sample of MOTION_ARTWORK_SAMPLES) {
      expect(validMotionSpec(sample.spec)).toBe(true)
      expect(motionForArtwork(sample.source)).toBe(sample.spec)
    }
    expect(motionForArtwork('/someone-elses/treasure-island.webp')).toBeUndefined()
  })

  it.each([null, {}, { layers: null }, { ...MOTION_ARTWORK_SAMPLES[0].spec, layers: [null] }, { ...MOTION_ARTWORK_SAMPLES[0].spec, durationMs: Infinity }, { ...MOTION_ARTWORK_SAMPLES[0].spec, protectedAreas: [[.5, 0, .1, 1]] }, { ...MOTION_ARTWORK_SAMPLES[0].spec, layers: [{ ...MOTION_ARTWORK_SAMPLES[0].spec.layers[0], amplitude: [.5, 0] }] }])('rejects malformed or unbounded motion without rendering it: %j', value => {
    expect(validMotionSpec(value)).toBe(false)
  })

  it('returns the original pose at both ends and keeps displacement inside the declared bounds', () => {
    expect(motionEnvelope(0)).toBe(0)
    expect(motionEnvelope(1)).toBe(0)
    expect(motionEnvelope(NaN)).toBe(0)
    for (const { spec } of MOTION_ARTWORK_SAMPLES) for (const layer of spec.layers) {
      expect(layerDisplacement(layer, 0, .5)).toEqual([0, 0])
      const end = layerDisplacement(layer, 1, .5)
      expect(Math.abs(end[0]) + Math.abs(end[1])).toBe(0)
      let moving = false
      for (let i = 0; i <= 20; i++) {
        const offset = layerDisplacement(layer, i / 20, .73)
        expect(Math.abs(offset[0])).toBeLessThanOrEqual(Math.abs(layer.amplitude[0]))
        expect(Math.abs(offset[1])).toBeLessThanOrEqual(Math.abs(layer.amplitude[1]))
        moving ||= Math.abs(offset[0]) + Math.abs(offset[1]) > 0
      }
      expect(moving).toBe(true)
    }
  })

  it('maps the same source coordinates through cover crops and whole-image containment', () => {
    const cover = imagePlacement(576, 690, 720, 1080, 'cover', 'center 33%')!
    expect(cover.width).toBe(576)
    expect(cover.height).toBe(864)
    expect(cover.top).toBeCloseTo(-57.42)
    const contain = imagePlacement(576, 690, 720, 1080, 'contain')!
    expect(contain.left).toBeCloseTo(58)
    expect(contain.top).toBeCloseTo(0)
    expect(contain.width).toBeCloseTo(460)
    expect(contain.height).toBeCloseTo(690)
    expect(imagePlacement(0, 690, 720, 1080, 'cover')).toBeNull()
  })
})

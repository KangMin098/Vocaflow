// apps/web/src/lib/vcb/compose/__tests__/band-presets.test.ts
import { describe, expect, it } from 'vitest'

import { BAND_PRESETS, presetIsBuildable, presetsForBand } from '../band-presets'
import { getBlueprint } from '../blueprints'

describe('BAND_PRESETS', () => {
  it('다섯 구간 모두 프리셋이 있다', () => {
    for (const b of ['preschool', 'elementary', 'middle', 'high', 'general'] as const) {
      expect(presetsForBand(b).length).toBeGreaterThan(0)
    }
  })
  it('모두 조립 가능한 청사진이고, 레시피 칸 범위가 기대 배울 칸 안이다', () => {
    for (const p of BAND_PRESETS) {
      expect(presetIsBuildable(p)).toBe(true)
      const r = getBlueprint(p.blueprint)!.build(p.params)
      expect(r.meta.slug).toBe(p.params.slug)
      const f = r.select.filters
      if (f.v_level_min != null) expect(f.v_level_min).toBeGreaterThanOrEqual(p.learnV.min)
      if (f.v_level_max != null) expect(f.v_level_max).toBeLessThanOrEqual(p.learnV.max)
    }
  })
  it('키가 겹치지 않는다', () => {
    expect(new Set(BAND_PRESETS.map((p) => p.key)).size).toBe(BAND_PRESETS.length)
  })
})

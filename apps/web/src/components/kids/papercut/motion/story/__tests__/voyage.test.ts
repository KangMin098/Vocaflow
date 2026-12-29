// apps/web/src/components/kids/papercut/motion/story/__tests__/voyage.test.ts
import { expect, it } from 'vitest'
import { diaryUrl, guideBeat, voyageSeconds } from '../voyage'
import { HERO_SEAT } from '../../rig/layered-art'
import { HERO_KITS } from '../../rig/heroes'
it('keeps the same diary hero across both growth boundaries', () => {
  for(const [kit,first] of Object.entries(HERO_KITS)) for (const who of HERO_SEAT[first]) {
    for(let i=1;i<=6;i++) expect(diaryUrl(i,who)).toBe('/kids/papercut/hero-diary/i'+i+'/'+kit+'.webp')
  }
})
it('points before the trial and lights the tower for every completion', () => {
  expect(guideBeat(false,2)).toEqual({pose:'point',lit:0})
  expect(guideBeat(true,.3).lit).toBe(0)
  expect(guideBeat(true,2)).toEqual({pose:'joy',lit:1})
  expect(voyageSeconds.sail).toBe(12)
})
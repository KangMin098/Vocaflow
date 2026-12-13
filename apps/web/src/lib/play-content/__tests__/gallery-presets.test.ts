// apps/web/src/lib/play-content/__tests__/gallery-presets.test.ts
import { describe, expect, it } from 'vitest'
import { GALLERY_PRESETS, GALLERY_WORD_POOL, galleryChildId, galleryCompanions, galleryGrowth } from '../gallery-presets'
import { coinsEarned } from '../coins'
import { learnedCount } from '../growth'

describe('Play 화면 갤러리 성장 예시', () => {
  it('기능 동료(루미)는 예시마다 0 → 2 → 3 → 4 → 5 단계로 올라 모든 단계 원화가 한 번씩 화면에 나온다', () => {
    const lumi = GALLERY_PRESETS.map(preset => galleryCompanions(preset).find(state => state.companion.id === 'lumi')!.stage)
    expect(lumi).toEqual([0, 2, 3, 4, 5])
    // 어느 동료든 단계는 예시가 오를수록 내려가지 않는다
    const byPreset = GALLERY_PRESETS.map(preset => galleryCompanions(preset))
    for (let i = 1; i < byPreset.length; i++) byPreset[i].forEach((state, j) => expect(state.stage, state.companion.id).toBeGreaterThanOrEqual(byPreset[i - 1][j].stage))
  })

  it('최대 예시에서는 원화가 있는 동료 전부가 마지막 단계다', () => {
    const states = galleryCompanions(GALLERY_PRESETS[GALLERY_PRESETS.length - 1])
    expect(states.length).toBeGreaterThanOrEqual(11)
    for (const state of states) expect(state.stage, state.companion.id).toBe(5)
  })

  it('낱말 수·금화가 예시 값과 맞고 단계가 오를수록 늘어난다', () => {
    expect(GALLERY_WORD_POOL.length).toBeGreaterThanOrEqual(Math.max(...GALLERY_PRESETS.map(p => p.words)))
    const coins = GALLERY_PRESETS.map(preset => {
      const growth = galleryGrowth(preset)
      expect(learnedCount(growth)).toBe(preset.words)
      expect(growth.knownWords).toHaveLength(preset.words)
      return coinsEarned(growth).total
    })
    expect(coins[0]).toBe(0)
    for (let i = 1; i < coins.length; i++) expect(coins[i]).toBeGreaterThan(coins[i - 1])
  })

  it('기기 저장 이름이 예시마다 다르고 실제 프로필과 겹치지 않는 접두사를 쓴다', () => {
    const ids = GALLERY_PRESETS.map(p => galleryChildId(p.id))
    expect(new Set(ids).size).toBe(ids.length)
    for (const id of ids) expect(id.startsWith('gallery-preview-')).toBe(true)
  })

  it('결정적이다', () => {
    for (const preset of GALLERY_PRESETS) expect(galleryGrowth(preset)).toEqual(galleryGrowth(preset))
  })
})

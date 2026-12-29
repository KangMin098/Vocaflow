// apps/web/src/lib/play-world/friends/__tests__/r64-media.test.ts
// 64차 4A — 섬 1 굿즈 48 그림 연결 · 가방 → 차림 · 섬 여는 영상이 콘티 앞에 한 번 · 섬마다 받을 것에 효과 · 둘째 판
import { describe, expect, it } from 'vitest'
import { goodsCatalog, ISLAND1_PROPS, outfitOf } from '../goods'
import { ROSTER } from '../roster'
import { frontierScenes, sceneMediaAhead, scenesToShow, SCENES } from '../scenes'
import { GOODS } from '@/components/kids/papercut/motion/rig/goods'
import { atlas2Of, bigSpinUrl, fxOf, FX_NAMES, islandOpening, r64Bytes } from '@/lib/play-world/motion/media-r64'
import { heroBundleUrls, islandMotionUrls, KIT_OF, urlsBytes } from '@/lib/play-world/motion/flip-assets'

describe('64차 4A media', () => {
  it('섬 1 굿즈 48 모두 D2 그림 이름 · 서로 다름 · 피규어는 돌려 보기', () => {
    const one = goodsCatalog(ROSTER).filter(g => g.island === 1)
    expect(one).toHaveLength(48)
    const names = one.map(g => g.name)
    expect(names.every(n => n && GOODS.includes(n))).toBe(true)
    expect(new Set(names).size).toBe(48)
    expect(new Set(GOODS)).toEqual(new Set(names))
    for (const g of one) expect(g.art).toMatch(/^\/kids\/papercut\/anime\/goods\/.+\.webp$/)
    // 돌려 보기: 친구 피규어 5 · 주인공 Jun · Mo · Ari · 큰 피규어 2(Kit 피규어는 D2 판이 아직 없다)
    expect(one.filter(g => g.spin).map(g => g.name).sort()).toEqual(['ari-figure', 'dov-figure', 'jun-figure', 'mip-figure', 'mo-figure', 'pip-figure', 'pip-scene', 'tav-figure', 'tug-figure', 'tug-scene'])
    expect(one.filter(g => g.kind === 'big-figure').map(g => g.name)).toEqual(['pip-scene', 'tug-scene'])
    expect(bigSpinUrl('pip-scene')).toMatch(/goods\/pip-scene-spin\.webp$/)
    expect(goodsCatalog(ROSTER).filter(g => g.island > 1).every(g => !g.name)).toBe(true)
  })

  it('가방 → 차림: 모자 · 목도리는 몸에, 장식은 가방에', () => {
    const c = goodsCatalog(ROSTER), props = c.filter(g => g.kind === 'prop' && g.island === 1)
    expect(props.map(g => g.name)).toEqual([...ISLAND1_PROPS])
    const o = outfitOf(props.slice(0, 3).map(g => g.id), c)
    expect(o).toEqual({ hat: 'hat-kit', scarf: 'scarf-mo', bag: ['jun-keyring'] })
    expect(outfitOf(['nope'], c)).toEqual({ bag: [] })
  })

  it('섬 여는 영상: 여섯 섬 · 콘티 장면 앞 · 한 번 · 다음 섬 앞에서만 미리 받기', () => {
    for (let i = 1; i <= 6; i++) expect(islandOpening(i)?.video).toMatch(new RegExp(`play-story-anim/island-open/v1/isl${i}\\.mp4$`))
    expect(SCENES.filter(s => s.id.endsWith('-arrive'))).toHaveLength(6)
    const at0 = frontierScenes(0).map(s => s.id)
    expect(at0[0]).toBe('i1-arrive')
    expect(at0).toContain('i1-open')
    expect(scenesToShow(0, []).map(s => s.id)).toEqual(['i1-arrive'])
    expect(scenesToShow(0, ['i1-arrive'])).toEqual([])
    expect(scenesToShow(5, []).map(s => s.id)).toContain('i2-arrive')
    expect(sceneMediaAhead(1).filter(u => u.endsWith('.mp4'))).toEqual([islandOpening(1)!.video])
    expect(sceneMediaAhead(4).filter(u => u.endsWith('.mp4'))).toEqual([islandOpening(1)!.video, islandOpening(2)!.video])
    expect(sceneMediaAhead(6).some(u => u.includes('isl1.mp4'))).toBe(false)
  })

  it('효과 열둘 · 둘째 판 열둘이 섬마다 받을 것에 · 크기 한도 안', () => {
    expect(FX_NAMES).toHaveLength(12)
    expect(fxOf('ripple')).toMatchObject({ frameCount: 12, fps: 12, loop: true })
    expect(fxOf('color-bloom')?.mode).toBe('alpha-mask')
    for (const kit of ['kit', 'jun', 'mo', 'ari'].flatMap(k => [1, 2, 3].map(n => `${k}-${n}`))) expect(Object.keys(atlas2Of(kit)?.frames ?? {}).length).toBeGreaterThan(5)
    for (const who of KIT_OF.keys()) expect(heroBundleUrls(who).some(u => u.includes('/anime/hero2/'))).toBe(true)
    const one = islandMotionUrls(1, {}, ROSTER)
    expect(one.filter(u => u.includes('/fx/'))).toHaveLength(12)
    expect(one.filter(u => u.includes('/anime/hero2/'))).toHaveLength(1)
    expect(urlsBytes(one)).toBeLessThan(10 * 1024 * 1024)
    expect(r64Bytes()).toBe(37429292)
  })
})

describe('64차 4B 소품', () => {
  it('섬 2~6 소품 넷은 지도 · 나침반 · 등불 · 깃발 그림', async () => {
    const { islandProp } = await import('../goods')
    expect([1, 2, 3, 4].map(i => islandProp(3, i))).toEqual(['prop-mapisl3', 'prop-compass', 'prop-lantern', 'prop-flag'])
    const props = goodsCatalog(ROSTER).filter(g => g.kind === 'prop' && g.island > 1)
    expect(props).toHaveLength(20)
    expect(props.every(g => g.art.startsWith('https://'))).toBe(true)
  })
})

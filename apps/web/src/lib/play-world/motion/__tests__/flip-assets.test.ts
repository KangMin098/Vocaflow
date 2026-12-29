// apps/web/src/lib/play-world/motion/__tests__/flip-assets.test.ts
import { afterEach, describe, expect, it } from 'vitest'
import bundle from '../motion-bundle.json'
import { flipStorageOn, friendSheetUrls, heroBundleUrls, islandMotionUrls, KIT_OF, MOTION_BASE, motionUrl, setFlipStorage, urlsBytes } from '../flip-assets'
import { layeredOf, newHeroesOn, setNewHeroes } from '@/components/kids/papercut/motion/rig/layered-art'
import { heroPoseUrl } from '@/components/kids/papercut/motion/cast/hero-pose'
import { withPictures } from '@/lib/play-device/day-prefetch'
import { ROSTER } from '@/lib/play-world/friends/roster'

afterEach(() => setFlipStorage(false))

describe('63차 3 움직임 그림 묶음', () => {
  it('목록은 Storage 의 세 갈래 264 개(64차 Ren 둘 더) · 열두 벌 모두 판이 있다', () => {
    const keys = Object.keys(bundle.objects)
    expect(keys.length).toBe(264)
    expect(keys.every(k => /^anime\/(hero|still|friend)\/[a-z0-9-]+\.webp$/.test(k))).toBe(true)
    expect(KIT_OF.size).toBe(12)
    for (const key of KIT_OF.values()) expect(motionUrl(`anime/hero/${key}.webp`)).toBe(`${MOTION_BASE}/anime/hero/${key}.webp`)
    expect(motionUrl('anime/hero/nope.webp')).toBeNull()
  })

  it('꺼지면 지금 그대로 · 켜면 Storage 판 · ari-2 · ari-3 은 켰을 때만 · 끄면 되돌린다', () => {
    const heroesWere = newHeroesOn()
    setNewHeroes(true) // 857b6e2bb7: 새 주인공 그림은 이 스위치가 켜져야 보인다
    const [ari2] = [...KIT_OF].find(([, k]) => k === 'ari-2')!, [kit1] = [...KIT_OF].find(([, k]) => k === 'kit-1')!
    const before2 = layeredOf(ari2), local = layeredOf(kit1)!.sheet
    expect(local.startsWith('/kids/')).toBe(true)
    setFlipStorage(true)
    expect(flipStorageOn()).toBe(true)
    expect(layeredOf(kit1)!.sheet).toBe(`${MOTION_BASE}/anime/hero/kit-1.webp`)
    expect(layeredOf(ari2)!.sheet).toBe(`${MOTION_BASE}/anime/hero/ari-2.webp`)
    // 멈춘 자세도 같은 Storage 갈래에서
    expect(heroPoseUrl(kit1, 'wave')).toBe(`${MOTION_BASE}/anime/still/kit-1-wave.webp`)
    expect(motionUrl('anime/still/kit-1-wave.webp')).not.toBeNull()
    setFlipStorage(false)
    expect(layeredOf(kit1)!.sheet).toBe(local)
    expect(layeredOf(ari2)?.sheet ?? null).toBe(before2?.sheet ?? null)
    setNewHeroes(heroesWere)
  })

  it('한 벌 = 판 하나 + 멈춘 자세 열여섯 · 말벗은 두 모습', () => {
    for (const who of KIT_OF.keys()) expect(heroBundleUrls(who)).toHaveLength(18)
    expect(friendSheetUrls('Pip')).toHaveLength(2)
  })

  it('섬마다 그 섬에 쓸 것만 · 섬 3 · 5 는 자란 모습까지 · 크기는 몇 MB 안', () => {
    const sizes = [1, 2, 3, 4, 5, 6].map(i => urlsBytes(islandMotionUrls(i, {}, ROSTER)))
    for (const s of sizes) { expect(s).toBeGreaterThan(0); expect(s).toBeLessThan(10 * 1024 * 1024) /* 64차 4A: 효과 판 12 · 둘째 자세 판 하나 더 */ }
    const one = islandMotionUrls(1, {}, ROSTER), three = islandMotionUrls(3, {}, ROSTER)
    expect(three.filter(u => u.includes('/anime/hero/'))).toHaveLength(2)
    expect(one.filter(u => u.includes('/anime/hero/'))).toHaveLength(1)
    expect(new Set(one).size).toBe(one.length)
    const m = withPictures({ audio: ['a.mp3'], pictures: [] }, [...one, 'https://evil.example/x.webp'])
    expect(m.pictures).toEqual(one)
    expect(m.audio).toEqual(['a.mp3'])
  })
})

// apps/web/src/components/kids/papercut/game-art/__tests__/map-lead.test.ts
// 섬 지도 위를 걷는 것은 지금의 「나」다(게시판 §82) — 핍이 아니면 그 주인공의 구운 자세 그림, 핍 것(깜박임 · 걷기 시트)은 빠진다.
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { mapLeadArt } from '../GameMap'
import { WHOS } from '../../motion/grow/cast'
import { newPoseUrl } from '../../motion/cast/hero-pose'
import { setNewHeroes } from '../../motion/rig/layered-art'

const pub = (u: string) => join(__dirname, '../../../../../../public', u)

describe('mapLeadArt', () => {
  it('keeps Pip art with blink and walk sheet for Pip', () => {
    const a = mapLeadArt('pip')
    expect(a.idle).toMatch(/pip-pose-idle|pip-pose-point/)
    expect(a.walkA).toMatch(/pip-pose-walk/)
  })
  afterEach(() => { setNewHeroes(false) })
  it('switch off (PLAY_FRIENDS 꺼짐): the baked paper poses, as before D2', () => {
    setNewHeroes(false)
    expect(mapLeadArt('tug').idle).toBe('/kids/papercut/hero/tug-idle.webp')
    for (const who of WHOS.filter(w => w !== 'pip')) {
      const a = mapLeadArt(who)
      expect(a.idle).toBe(`/kids/papercut/hero/${who}-idle.webp`)
      expect(a.walkA).toBe(`/kids/papercut/hero/${who}-walk-a.webp`)
      expect(a.blink).toBeUndefined()
      expect(a.sheet).toBeUndefined()
      for (const u of [a.idle, a.point!, a.walkA, a.walkB]) expect(existsSync(pub(u)), u).toBe(true)
    }
  })
  it('switch on: a hero with new art uses its anime still, others the baked pose', () => {
    setNewHeroes(true)
    expect(newPoseUrl('tug', 'idle')).toContain('/anime/still/')
    expect(mapLeadArt('tug').idle).toBe(newPoseUrl('tug', 'idle'))
    for (const who of WHOS.filter(w => w !== 'pip')) {
      const a = mapLeadArt(who)
      expect(a.idle).toBe(newPoseUrl(who, 'idle') ?? `/kids/papercut/hero/${who}-idle.webp`)
      expect(a.walkA).toBe(newPoseUrl(who, 'walk-a') ?? `/kids/papercut/hero/${who}-walk-a.webp`)
      expect(a.blink).toBeUndefined()
      expect(a.sheet).toBeUndefined()
      for (const u of [a.idle, a.point!, a.walkA, a.walkB]) expect(existsSync(pub(u)), u).toBe(true)
    }
  })
})

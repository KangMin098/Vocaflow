// apps/web/src/components/kids/papercut/game-art/__tests__/map-lead.test.ts
// 섬 지도 위를 걷는 것은 지금의 「나」다(게시판 §82) — 핍이 아니면 그 주인공의 구운 자세 그림, 핍 것(깜박임 · 걷기 시트)은 빠진다.
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { mapLeadArt } from '../GameMap'
import { WHOS } from '../../motion/grow/cast'
import { newPoseUrl } from '../../motion/cast/hero-pose'

const pub = (u: string) => join(__dirname, '../../../../../../public', u)

describe('mapLeadArt', () => {
  it('keeps Pip art with blink and walk sheet for Pip', () => {
    const a = mapLeadArt('pip')
    expect(a.idle).toMatch(/pip-pose-idle|pip-pose-point/)
    expect(a.walkA).toMatch(/pip-pose-walk/)
  })
  it('uses the chosen hero poses and drops Pip-only blink/sheet', () => {
    for (const who of WHOS.filter(w => w !== 'pip')) {
      const a = mapLeadArt(who)
      // 새 그림(anime still, 63차 새 주인공 등록)이 있는 아이는 그 멈춘 자세, 없으면 구운 자세 그림
      expect(a.idle).toBe(newPoseUrl(who, 'idle') ?? `/kids/papercut/hero/${who}-idle.webp`)
      expect(a.walkA).toBe(newPoseUrl(who, 'walk-a') ?? `/kids/papercut/hero/${who}-walk-a.webp`)
      expect(a.blink).toBeUndefined()
      expect(a.sheet).toBeUndefined()
      for (const u of [a.idle, a.point!, a.walkA, a.walkB]) expect(existsSync(pub(u)), u).toBe(true)
    }
  })
})

// apps/web/src/lib/play-world/motion/__tests__/friends-motion-assets.test.ts
import { describe, expect, it } from 'vitest'
import bundle from '../friends-motion-bundle.json'
import { FRIEND_MOTION_POSES, friendMotionPreview } from '../friends-motion-assets'

const origin = 'https://assets.example'
const names = 'pip tug mip tav dov fen gub mub rup nok zig fub bim teb vun bix rok hev lod mox kol jot zun tob wem ren lum vox wim gav'.split(' ')

describe('말벗 움직임 개발 자산', () => {
  it('기본값은 꺼짐이고 알 수 없는 말벗·모습·주소는 반환하지 않는다', () => {
    expect(friendMotionPreview('Pip', 1, origin)).toBeNull()
    expect(friendMotionPreview('../pip', 1, origin, true)).toBeNull()
    expect(friendMotionPreview('constructor', 1, origin, true)).toBeNull()
    expect(friendMotionPreview('Pip', 0 as 1, origin, true)).toBeNull()
    for (const bad of ['', 'javascript:alert(1)', 'file:///tmp/assets', 'https://user:password@assets.example']) expect(friendMotionPreview('pip', 1, bad, true)).toBeNull()
  })

  it('30친구 두 모습의 정확한 프레임·기준점과 잔여 차이를 보존한다', () => {
    expect(Object.keys(bundle.forms)).toHaveLength(60)
    expect(bundle.qualityApproved).toBe(false)
    for (const name of names) for (const look of [1, 2] as const) {
      const value = friendMotionPreview(name, look, origin, true)!
      expect(value.name).toBe(name)
      expect(value.form).toBe(look === 1 ? 'a' : 'b')
      expect(value.canvas).toEqual({ w: 640, h: 640 })
      expect(value.pivot).toEqual({ x: 320, y: 590 })
      expect(value.quality.approved).toBe(false)
      expect(value.quality.headScaleToleranceVerified).toBe(false)
      expect(value.quality.notes.length).toBeGreaterThan(10)
      expect(Object.keys(value.poses).sort()).toEqual([...FRIEND_MOTION_POSES].sort())
      expect(Object.keys(value.atlasData.frames).sort()).toEqual(['rest', ...FRIEND_MOTION_POSES].sort())
      for (const frame of Object.values(value.atlasData.frames)) {
        expect(frame.sourceSize).toEqual({ w: 640, h: 640 })
        expect(frame.foot).toEqual({ x: 320, y: 590 })
      }
    }
  })

  it('검증한 불변 객체와 두 버킷을 사용하고 atlas 이미지 주소를 함께 바꾼다', () => {
    const value = friendMotionPreview('Gav', 2, origin + '/ignored', true)!
    expect(value.atlasData.meta.image).toBe(value.urls.atlas)
    expect(value.urls.atlas).toMatch(/^https:\/\/assets\.example\/storage\/v1\/object\/public\/book-reader-assets\/play-motion\/friends-motion\/20261229-v1\/gav-b\/atlas-[a-f0-9]{16}\.webp$/)
    expect(value.urls.checkVideo).toContain('/public/play-story-anim/')
    for (const form of Object.values(bundle.forms)) for (const file of [...Object.values(form.poses), form.atlas, form.checkImage, form.checkVideo]) {
      expect(file.sha256).toMatch(/^[a-f0-9]{64}$/)
      expect(file.object).toContain(file.sha256.slice(0, 16))
      expect(file.bytes).toBeGreaterThan(0)
      expect(file.object).not.toContain('..')
    }
  })
})

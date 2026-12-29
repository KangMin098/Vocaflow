// apps/web/src/lib/play-world/motion/friends-motion-assets.ts
// 개발 검수용 자산 조회. 호출자가 PLAY_FRIENDS를 명시하고, 기존 말벗 그림은 교체하지 않는다.
import bundle from './friends-motion-bundle.json'

export const FRIEND_MOTION_POSES = ['walk-a', 'walk-b', 'prepare', 'air', 'land', 'sit', 'sleep', 'look-back', 'rest-blink'] as const
export type FriendMotionPose = typeof FRIEND_MOTION_POSES[number]
export interface MotionObject { bucket: string; object: string; sha256: string; bytes: number }
interface Frame {
  frame: { x: number; y: number; w: number; h: number }
  rotated: boolean
  trimmed: boolean
  spriteSourceSize: { x: number; y: number; w: number; h: number }
  sourceSize: { w: number; h: number }
  anchor: { x: number; y: number }
  foot: { x: number; y: number }
}
export interface FriendMotionForm {
  name: string
  form: 'a' | 'b'
  island: number
  canvas: { w: number; h: number }
  pivot: { x: number; y: number }
  quality: { approved: boolean; headScaleToleranceVerified: boolean; notes: string }
  poses: Record<FriendMotionPose, MotionObject>
  atlas: MotionObject & { data: { frames: Record<string, Frame>; animations: Record<string, string[]>; poses: string[]; meta: { image: string; format: string; scale: string; size: { w: number; h: number } } } }
  checkImage: MotionObject
  checkVideo: MotionObject
}
const forms = bundle.forms as Record<string, FriendMotionForm>

/** 새 그림은 미승인 상태다. 개발 검수에만 쓰며 기본값은 꺼짐이다. */
export function friendMotionPreview(name: string, look: 1 | 2, storageOrigin: string, playFriends = false) {
  if (!playFriends || (look !== 1 && look !== 2)) return null
  const key = `${name.toLowerCase()}-${look === 1 ? 'a' : 'b'}`
  if (!Object.prototype.hasOwnProperty.call(forms, key)) return null
  let origin: URL
  try { origin = new URL(storageOrigin) } catch { return null }
  if (!['http:', 'https:'].includes(origin.protocol) || origin.username || origin.password) return null
  const form = forms[key]
  const url = (file: MotionObject) => `${origin.origin}/storage/v1/object/public/${file.bucket}/${file.object}`
  const image = url(form.atlas)
  return {
    ...form,
    atlasData: { ...form.atlas.data, meta: { ...form.atlas.data.meta, image } },
    urls: {
      atlas: image,
      poses: Object.fromEntries(FRIEND_MOTION_POSES.map(pose => [pose, url(form.poses[pose])])) as Record<FriendMotionPose, string>,
      checkImage: url(form.checkImage),
      checkVideo: url(form.checkVideo),
    },
  }
}

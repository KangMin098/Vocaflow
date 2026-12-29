// apps/web/src/lib/play-world/friends/island-travel.ts
import type { FriendsScene } from './scenes'

/** 기존 콘티의 섬 마침 직후에만 붙이는 무음 영상. 여섯 번째 섬에는 다음 항로가 없다. */
export function islandTravel(island: number): FriendsScene[] {
  const origin = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/+$/, '')
  if (!origin || !Number.isInteger(island) || island < 1 || island > 6) return []
  const base = `${origin}/storage/v1/object/public`
  const clip = (kind: 'close' | 'sail', file: string): FriendsScene => ({
    id: `i${island}-${kind}-film`,
    kind: 'island-finish',
    island,
    lines: [],
    media: {
      video: `${base}/play-story-anim/island-${kind}/v1/${file}.mp4`,
      still: `${base}/book-reader-assets/play-motion/v1/island-${kind}/${file}.jpg`,
    },
  })
  const clips = [clip('close', `isl${island}`)]
  if (island < 6) clips.push(clip('sail', `sail${island}`))
  return clips
}

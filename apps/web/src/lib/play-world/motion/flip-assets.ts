// apps/web/src/lib/play-world/motion/flip-assets.ts
// 63차 3 — 주인공 자세 판 · 멈춘 자세 · 말벗 판을 개발 Storage(book-reader-assets/play-motion/v1)에서 읽는다. PLAY_FRIENDS === '1' 일 때만.
// - 켜면(setFlipStorage(true)) 열두 벌의 층 그림(layeredOf)을 Storage 판 주소로 바꿔 끼운다: 고르기 · 홈 · 만남 · 자람 · 등대 장면이 모두 같은 그림을 넘긴다.
//   새 ari-2 · ari-3(extra-heroes.json)은 켰을 때만 들어온다 — 꺼지면 원래 그림으로 되돌리고 새 벌은 뺀다(지금과 같다).
// - 섬마다 받을 것(islandMotionUrls): 그 섬의 지금 모습 한 벌(판 + 멈춘 자세) · 섬 3 · 5 는 자란 모습 한 벌 더 · 그 섬 다섯 레벨 말벗의 두 모습.
// 그림 묶음은 저장소에 넣지 않는다 — 목록(motion-bundle.json)만 둔다.
import bundle from './motion-bundle.json'
import extra from './extra-heroes.json'
import { HERO_KITS, openRaw } from '@/components/kids/papercut/motion/rig/heroes'
import { isPosed } from '@/components/kids/papercut/motion/rig/pose-body'
import { HERO_SEAT, layeredOf, wearLayered, type SkinArt } from '@/components/kids/papercut/motion/rig/layered-art'
import { HERO_POSES } from '@/components/kids/papercut/motion/cast/hero-pose'
import type { Who } from '@/components/kids/papercut/motion/grow/cast'
import { lookAt, grownPicks } from '@/lib/play-world/friends/hero-looks'
import type { Picks } from '@/components/kids/papercut/motion/grow/growth'
import { LEVELS_PER_ISLAND, type Roster } from '@/lib/play-world/friends/roster'
import { atlas2Of, fxUrls, r64UrlBytes } from './media-r64'

export const MOTION_BASE = `https://jajenrevcbmrpaliomxv.supabase.co/storage/v1/object/public/${bundle.bucket}/${bundle.prefix}`
const OBJECTS = bundle.objects as Record<string, number>
/** 올린 것만 주소로 준다. 없으면 null */
export const motionUrl = (key: string): string | null => (key in OBJECTS ? `${MOTION_BASE}/${key}` : null)
/** 올린 것의 크기(바이트). 없으면 0 */
export const motionBytes = (url: string): number => OBJECTS[url.startsWith(MOTION_BASE + '/') ? url.slice(MOTION_BASE.length + 1) : ''] ?? r64UrlBytes(url)

/** 이름(Who) → 벌 이름(kit-모습). ari-2 · ari-3 도 자리가 있다 */
export const KIT_OF: ReadonlyMap<Who, string> = new Map(Object.entries(HERO_KITS).flatMap(([kit, first]) => ([1, 2, 3] as const).map(n => [HERO_SEAT[first][n - 1], `${kit}-${n}`] as [Who, string])))
const EXTRA = extra as Record<string, unknown>

let on = false
/** 켰을 때 바꿔 끼운 것: 이름 → 그 전 그림(없었으면 null). 끌 때 이것만 되돌린다 */
const swapped = new Map<Who, SkinArt | null>()
/** 켜면 Storage 판으로, 끄면 원래대로. 지금 등록된 그림만 판 주소를 바꾸고(다른 장면이 비운 자리는 그대로), 새 벌은 더한다. 여러 번 불러도 같다 */
export function setFlipStorage(next: boolean): void {
  if (next === on) return
  on = next
  if (!on) { for (const [who, was] of swapped) wearLayered(who, was); swapped.clear(); return }
  for (const [who, key] of KIT_OF) {
    const sheet = motionUrl(`anime/hero/${key}.webp`), now = layeredOf(who)
    if (!sheet) continue
    if (now && isPosed(now) && now.sheet.includes('/anime/hero/')) { swapped.set(who, now); wearLayered(who, { ...now, sheet }) }
    else if (!now && EXTRA[key]) { swapped.set(who, null); wearLayered(who, openRaw(EXTRA[key], sheet)) }
  }
}
export const flipStorageOn = (): boolean => on

/** 한 벌의 판과 멈춘 자세 전부(+ sit) */
export function heroBundleUrls(who: Who): string[] {
  const key = KIT_OF.get(who); if (!key) return []
  return [`anime/hero/${key}.webp`, ...[...HERO_POSES, 'sit'].map(p => `anime/still/${key}-${p}.webp`)].map(motionUrl).filter((u): u is string => !!u).concat(atlas2Of(key)?.url ?? [])
}
/** 말벗 이름의 두 모습(a · b) */
export const friendSheetUrls = (name: string): string[] => ['a', 'b'].map(l => motionUrl(`anime/friend/${name.toLowerCase()}-${l}.webp`)).filter((u): u is string => !!u)

/** 섬 하나에서 받을 그림 주소. 섬 3 · 5 는 마칠 때 자라므로 다음 모습도 */
export function islandMotionUrls(island: number, picks: Picks, roster: Roster): string[] {
  const looks = grownPicks(picks), now = lookAt(island - 1), out = new Set<string>()
  const add = (w: Who | undefined) => { if (w) for (const u of heroBundleUrls(w)) out.add(u) }
  add(looks[now]); if (island === 3 || island === 5) add(looks[lookAt(island)])
  for (const f of roster.friends) if (f.level > (island - 1) * LEVELS_PER_ISLAND && f.level <= island * LEVELS_PER_ISLAND) for (const u of friendSheetUrls(f.name)) out.add(u)
  // 64차 4A: 효과 판 열둘(약 1.7 MB)은 어느 섬에서나 쓰인다
  for (const u of fxUrls()) out.add(u)
  return [...out]
}
export const urlsBytes = (urls: readonly string[]): number => urls.reduce((a, u) => a + motionBytes(u), 0)

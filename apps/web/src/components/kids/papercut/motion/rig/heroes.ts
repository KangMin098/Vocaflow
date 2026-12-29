// apps/web/src/components/kids/papercut/motion/rig/heroes.ts
// 새 주인공의 자세 묶음 명단 — heroes.json(scripts/play-world/layered/hero/pack-kit.py 가 짓는다)의 짧은 숫자를 PoseArt 로 푼다. 그림은 여기서 부르지 않는다: 장면이 쓸 한 벌만 그때 올린다.
import type { Pin } from './layered-art'
import type { PoseArt } from './pose-body'
import data from './heroes.json'
import light from './heroes-pick.json'

type Raw = { pins: Record<string, Pin>; top: number; gap: number; poses: Record<string, number[]>; patches: Record<string, number[]> }
/** Codex 가 붙인 벌 이름 → 그 아이가 앉는 결(grow/cast.ts 의 TEMPER). 세 모습은 selfAt 이 잇는다 */
export const HERO_KITS = { kit: 'pip', jun: 'tug', mo: 'fen', ari: 'zig' } as const satisfies Record<string, string>
export const HERO_URL = (kit: string, stage: number): string => `/kids/papercut/anime/hero/${kit}-${stage}.webp`
const two = (v: readonly number[], i: number): Pin => [v[i], v[i + 1]]
export function openKit(kit: string, stage: number): PoseArt | null {
  const r = (data as unknown as Record<string, Raw>)[`${kit}-${stage}`]; return r ? openRaw(r, HERO_URL(kit, stage)) : null
}
/** 첫 고르기의 가벼운 벌: 자세 여덟만 0.8배로. 넷을 한 화면에 올려도 온 벌 하나보다 작다(pack-pick.py) */
export const PICK_URL = (kit: string): string => `/kids/papercut/anime/hero/pick-${kit}.webp`
export function openPick(kit: string): PoseArt | null { const r = (light.kits as unknown as Record<string, Raw>)[kit]; return r ? { ...openRaw(r, PICK_URL(kit)), density: light.density } : null }
/** 63차: 같은 숫자 꼴을 다른 판 주소(Storage)로 푼다 */
export function openRaw(raw: unknown, sheet: string): PoseArt {
  const r = raw as Raw
  const cell = (v: number[]) => ({ frame: [v[0], v[1], v[2], v[3]] as const, at: two(v, 4) })
  return { sheet, pins: r.pins, skull: { top: r.top, bottom: r.pins.chin[1] }, foot: [272, 614], face: r.gap,
    poses: Object.fromEntries(Object.entries(r.poses).map(([n, v]) => [n, { ...cell(v), head: two(v, 6), hands: { ...(v[8] || v[9] ? { l: two(v, 8) } : {}), ...(v[10] || v[11] ? { r: two(v, 10) } : {}) }, open: !!v[12], loose: Array.from({ length: (v.length - 13) / 2 }, (_, i) => two(v, 13 + i * 2)) }])),
    patches: Object.fromEntries(Object.entries(r.patches).map(([n, v]) => [n, cell(v)])) }
}

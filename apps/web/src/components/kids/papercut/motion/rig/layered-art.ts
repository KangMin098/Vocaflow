// apps/web/src/components/kids/papercut/motion/rig/layered-art.ts
// 층으로 나뉜 캐릭터 그림의 약속. 그림 한 벌 = 같은 판에 그린 투명 PNG 여럿 + 판 위의 점(pins).
// 묶는 법: scripts/play-world/layered/pack.py (빈 곳을 잘라 한 장으로 모으고, 그물 칸과 머리 겉면을 잰다).
// 여기에 오른 「누구」는 관절 조각 대신 그물 살(mesh-body)을 입는다. 장면 · 자세 · 관절 이름은 그대로다. 비어 있으면 앱은 지금과 같다.
import type { Who } from '../grow/cast'
import shipped from './layered.json'

export type Pin = readonly [number, number]
/** 한 층: 묶음 그림의 자리 · 판에서의 자리 · 그물 칸 수 · 그림이 있는 칸(1)과 빈 칸(0) */
export type ArtLayer = { frame: readonly [number, number, number, number]; at: Pin; size: Pin; grid: readonly [number, number]; cells: string }
export type LayeredArt = {
  sheet: string
  /** 판 위의 점. 이름은 NEEDED_PINS 와 가닥(뿌리 · 끝) */
  pins: Readonly<Record<string, Pin>>
  layers: Readonly<Record<string, ArtLayer>>
  /** 머리 그림의 반폭(위에서 아래로 고르게 잰 것)과 가운데 · 위 · 아래 */
  skull: { mid: number; top: number; bottom: number; half: readonly number[] }
  /** 늦게 따라오는 가닥: 어디에 매달리고(머리 · 몸), 얼마나 무르고, 그림의 앞뒤 */
  strands: Readonly<Record<string, { on: 'head' | 'body'; soft: number; z: number; /** 이 관절이 도는 만큼 같이 돈다(귀 ↔ gill, 꼬리 ↔ tail) */ with?: string; /** 모자를 쓰면 감춘다 */ hat?: boolean; /** 받은 망토를 두르면 감춘다 */ cape?: boolean }>>
  /** FACE_DEPTH 와 다른 높이(코가 납작한 아이 · 주둥이가 긴 아이) */
  depth?: Readonly<Record<string, number>>
  /** 윗옷의 색(말로 지은 색을 물들일 곳) */
  cloth?: readonly [number, number, number]
}
/** 꼭 있어야 하는 층 */
export const NEEDED_LAYERS = ['head', 'eyes-open', 'eyes-closed', 'mouth-smile', 'mouth-open', 'body', 'arm-l', 'arm-r', 'leg-l', 'leg-r', 'hand-l', 'hand-r', 'foot-l', 'foot-r'] as const
/** 있으면 쓰고, 없으면 옆의 것으로 대신한다 */
export const SPARE_LAYERS: Readonly<Record<string, string>> = { 'eyes-happy': 'eyes-closed', 'mouth-small': 'mouth-smile', 'mouth-sad': 'mouth-small', 'hand-open-l': 'hand-l', 'hand-open-r': 'hand-r', 'hand-point-l': 'hand-open-l', 'hand-point-r': 'hand-open-r', 'hand-fist-l': 'hand-l', 'hand-fist-r': 'hand-r', 'hand-soft-l': 'hand-l', 'hand-soft-r': 'hand-r' }
/** 머리 겉면에 얹혀 고개를 따라 도는 것과 그 높이(머리 반폭의 몫). 머리 밖으로 튀어나온 코일수록 크다 */
export const FACE_DEPTH: Readonly<Record<string, number>> = { mask: 0, 'eyes-open': 0.02, 'eyes-closed': 0.02, 'eyes-happy': 0.02, 'brow-l': 0.03, 'brow-r': 0.03, 'mouth-smile': 0.06, 'mouth-open': 0.06, 'mouth-small': 0.06, 'mouth-sad': 0.06, nose: 0.34, brim: 0.12 }
export const NEEDED_PINS = ['neck', 'hip', 'eye-l', 'eye-r', 'eye-edge', 'mouth', ...(['l', 'r'] as const).flatMap(s => [`shoulder-${s}`, `elbow-${s}`, `wrist-${s}`, `thigh-${s}`, `knee-${s}`, `ankle-${s}`, `sole-${s}`])] as const

/** 없는 층은 대신할 것을 따라간다. 끝내 없으면 null */
export function layerFor(art: LayeredArt, name: string): string | null { let n: string | undefined = name; for (let i = 0; i < 4 && n; i++) { if (art.layers[n]) return n; n = SPARE_LAYERS[n] } return null }
/** 받은 그림이 약속을 지켰는지. 빈 목록이면 쓸 수 있다 */
export function checkArt(art: LayeredArt): string[] {
  const out: string[] = []
  for (const n of NEEDED_LAYERS) if (!art.layers[n]) out.push(`층이 없다: ${n}`)
  for (const n of NEEDED_PINS) if (!art.pins[n]) out.push(`점이 없다: ${n}`)
  for (const n of Object.keys(art.strands)) { if (!art.layers[n]) out.push(`가닥의 층이 없다: ${n}`); if (!art.pins[`${n}-root`] || !art.pins[`${n}-tip`]) out.push(`가닥의 뿌리 · 끝이 없다: ${n}`) }
  for (const [n, l] of Object.entries(art.layers)) if (l.cells.length !== l.grid[0] * l.grid[1]) out.push(`그물 칸이 맞지 않는다: ${n}`)
  return out
}

const drawn = new Map<Who, LayeredArt>(Object.entries(shipped as unknown as Record<string, LayeredArt>) as [Who, LayeredArt][])
/** 이 「누구」의 층 그림. 없으면 null — 지금의 관절 조각으로 선다 */
export const layeredOf = (w: Who): LayeredArt | null => drawn.get(w) ?? null
/** 새 그림을 바꿔 끼운다(검사와 시험 화면). null 이면 도로 조각으로 */
export function wearLayered(w: Who, art: LayeredArt | null): void { if (art) drawn.set(w, art); else drawn.delete(w) }

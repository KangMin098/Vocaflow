// apps/web/src/components/kids/papercut/motion/rig/layered-art.ts
// 층으로 나뉜 캐릭터 그림의 약속. 그림 한 벌 = 같은 판에 그린 투명 PNG 여럿 + 판 위의 점(pins).
// 묶는 법: scripts/play-world/layered/pack.py (빈 곳을 잘라 한 장으로 모으고, 그물 칸과 머리 겉면을 잰다).
// 여기에 오른 「누구」는 관절 조각 대신 그물 살(mesh-body)을 입는다. 장면 · 자세 · 관절 이름은 그대로다. 비어 있으면 앱은 지금과 같다.
import type { Group, Who } from '../grow/cast'
import type { StageData } from '../grow/stages'
import { HERO_KITS, openKit, openPick } from './heroes'
import type { PoseArt } from './pose-body'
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
  strands: Readonly<Record<string, { on: 'head' | 'body'; soft: number; z: number; /** 이 관절이 도는 만큼 같이 돈다(귀 ↔ gill, 꼬리 ↔ tail) */ with?: string; /** 몸이 기울어도 땅 쪽으로 늘어지는 몫 0~1(긴 머리 · 치맛자락) */ hang?: number; /** 마디 수(긴 머리는 4~5) */ joints?: number; /** 머리에 달렸지만 몸 뒤에 그린다(뒷머리). z 는 몸에서 잰 앞뒤: 다리 -4 보다 뒤면 -4.6 */ behind?: boolean; /** 모자를 쓰면 감춘다 */ hat?: boolean; /** 받은 망토를 두르면 감춘다 */ cape?: boolean }>>
  /** FACE_DEPTH 와 다른 높이(코가 납작한 아이 · 주둥이가 긴 아이) */
  depth?: Readonly<Record<string, number>>
  /** 머리카락이 고개보다 늦게 오는 그림: 얼굴의 타원 [가운데 x, y, 반폭, 반높이]. 이 밖의 머리털 끝이 흔들린다(머리와 한 장으로 그렸을 때) */
  swing?: readonly [number, number, number, number]
  /** 윗옷의 색(말로 지은 색을 물들일 곳) */
  cloth?: readonly [number, number, number]
}
/** 꼭 있어야 하는 층 */
export const NEEDED_LAYERS = ['head', 'eyes-open', 'eyes-closed', 'mouth-smile', 'mouth-open', 'body', 'arm-l', 'arm-r', 'leg-l', 'leg-r', 'hand-l', 'hand-r', 'foot-l', 'foot-r'] as const
/** 있으면 쓰고, 없으면 옆의 것으로 대신한다 */
export const SPARE_LAYERS: Readonly<Record<string, string>> = { 'eyes-happy': 'eyes-closed', 'mouth-small': 'mouth-smile', 'mouth-sad': 'mouth-small', 'hand-open-l': 'hand-l', 'hand-open-r': 'hand-r', 'hand-point-l': 'hand-open-l', 'hand-point-r': 'hand-open-r', 'hand-fist-l': 'hand-l', 'hand-fist-r': 'hand-r', 'hand-soft-l': 'hand-l', 'hand-soft-r': 'hand-r' }
/** 머리 겉면에 얹혀 고개를 따라 도는 것과 그 높이(머리 반폭의 몫). 머리 밖으로 튀어나온 코일수록 크다 */
export const FACE_DEPTH: Readonly<Record<string, number>> = { mask: 0, 'eyes-open': 0.02, 'eyes-closed': 0.02, 'eyes-happy': 0.02, 'brow-l': 0.03, 'brow-r': 0.03, 'mouth-smile': 0.06, 'mouth-open': 0.06, 'mouth-small': 0.06, 'mouth-sad': 0.06, nose: 0.34, brim: 0.12, /** 사람의 앞머리. 뒷머리는 몸 뒤에 있어야 하니 가닥(behind)으로 낸다 */ bangs: 0.1 }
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

/** 두 길: 층 그림을 휘는 것(LayeredArt)과 자세 그림을 넘기는 것(PoseArt) */
export type SkinArt = LayeredArt | PoseArt
/** 한 아이의 세 모습이 앉는 자리(grow/cast.ts 의 TEMPER 와 같은 세로줄. 거기서 들여오면 서로 물린다) */
export const HERO_SEAT: Readonly<Record<string, readonly [Who, Who, Who]>> = { pip: ['pip', 'bix', 'lum'], tug: ['tug', 'rok', 'vox'], fen: ['fen', 'kol', 'ren'], zig: ['zig', 'jot', 'wim'] }
/** 새 주인공 벌(D2 · heroes.json). PLAY_FRIENDS 가 켜졌을 때만 보인다 — 꺼지면 D2 전과 같다(종이 조각 · 무리마다 고른 아이) */
const kits = new Map<Who, SkinArt>(Object.entries(HERO_KITS).flatMap(([kit, first]) => ([1, 2, 3] as const).flatMap(n => { const a = openKit(kit, n); return a ? [[HERO_SEAT[first][n - 1], a] as [Who, SkinArt]] : [] })))
const drawn = new Map<Who, SkinArt>([...kits, ...(Object.entries(shipped as unknown as Record<string, SkinArt>) as [Who, SkinArt][])])
/** 64차: 서버는 환경값을 바로 읽고, 브라우저는 서버가 넘긴 friends 로 setNewHeroes 가 켠다(PlayHeroes.setHeroFriends) */
let kitsOn = typeof window === 'undefined' && typeof process !== 'undefined' && process.env?.PLAY_FRIENDS === '1'
/** 새 주인공 벌을 켜고 끈다. 바뀌었으면 true */
export function setNewHeroes(on: boolean): boolean { if (kitsOn === on) return false; kitsOn = on; return true }
export const newHeroesOn = (): boolean => kitsOn
/** 이 「누구」의 층 그림. 없으면 null — 지금의 관절 조각으로 선다 */
export const layeredOf = (w: Who): SkinArt | null => { const a = (kitsOn && picking && light.get(w)) || drawn.get(w); return a && (kitsOn || a !== kits.get(w)) ? a : null }
let picking = false; const light = new Map<Who, SkinArt>(Object.entries(HERO_KITS).flatMap(([kit, first]) => { const a = openPick(kit); return a ? [[first as Who, a] as [Who, SkinArt]] : [] }))
/** 첫 고르기를 세우는 동안만: 네 아이가 가벼운 벌을 입는다. f 가 끝나면 도로 온 벌이다(기다리는 일을 안에 두지 않는다) */
export function withPick<T>(f: () => T): T { picking = true; try { return f() } finally { picking = false } }
/** 새 그림을 바꿔 끼운다(검사와 시험 화면). null 이면 도로 조각으로 */
export function wearLayered(w: Who, art: SkinArt | null): void { if (art) drawn.set(w, art); else drawn.delete(w) }

// ── 그림에서 재는 뼈: 무리의 뼈에 그림을 늘여 맞추지 않는다. 2.5등신이든 5등신이든 그린 비례 그대로 선다 ──
/** 화면에서의 키: 자랄수록 조금 커 보인다(장면이 준 키의 배) */
export const TALL: Readonly<Record<Group, number>> = { 1: 1, 2: 1.08, 3: 1.18 }
/** 조립 판에서의 어깨 반폭. 지닌 것(나침반 · 가방 · 망토)이 이 너비에 맞게 그려져 있다 */
const SHOULDER = 180, GROUND = 1800, MID = 963, EYES_TO_NECK = 1024 - 735
type Measured = { pins: LayeredArt['pins']; skull: { top: number; bottom: number } }
const made = new WeakMap<Measured, Partial<Record<Group, StageData>>>()
export function frameOf(art: Measured, group: Group): StageData {
  const had = made.get(art)?.[group]; if (had) return had
  const P = (n: string): Pin => art.pins[n], wide = Math.max(1, (P('shoulder-r')[0] - P('shoulder-l')[0]) / 2), k = SHOULDER / wide, mid = (P('shoulder-l')[0] + P('shoulder-r')[0]) / 2, sole = Math.max(P('sole-l')[1], P('sole-r')[1])
  const at = (p: Pin): [number, number] => [MID + (p[0] - mid) * k, GROUND + (p[1] - sole) * k], neck = at(P('neck')), hip = at(P('hip')), eyes = (P('eye-l')[1] + P('eye-r')[1]) / 2, crown = art.pins.crown ? at(art.pins.crown)[1] : GROUND + (art.skull.top - sole) * k
  const joint: Record<string, Pin> = { body: [MID, hip[1]], head: [966, neck[1]], tail: [MID + 165, hip[1] + 2] }, hand = {} as Record<'l' | 'r', Pin>
  for (const s of ['l', 'r'] as const) { joint[`arm-upper-${s}`] = at(P(`shoulder-${s}`)); joint[`arm-lower-${s}`] = at(P(`elbow-${s}`)); joint[`leg-upper-${s}`] = [at(P(`thigh-${s}`))[0], hip[1]]; joint[`leg-lower-${s}`] = at(P(`knee-${s}`)); const w = at(P(`wrist-${s}`)), e = joint[`arm-lower-${s}`], d = Math.hypot(w[0] - e[0], w[1] - e[1]) || 1; hand[s] = [w[0] + ((w[0] - e[0]) / d) * 24 * k, w[1] + ((w[1] - e[1]) / d) * 24 * k] }
  const shoulder = (joint['arm-upper-l'][1] + joint['arm-upper-r'][1]) / 2, S: StageData = { head: ((P('neck')[1] - eyes) * k) / EYES_TO_NECK, tall: TALL[group], top: crown, neck: neck[1] - 18, hip: hip[1], shoulder, compass: shoulder + (hip[1] - shoulder) * 0.36, chin: neck[1] - 34, joint, hand }
  made.set(art, { ...made.get(art), [group]: S }); return S
}
/** 몇 등신인가(정수리 ~ 땅 ÷ 정수리 ~ 턱). 턱은 머리 그림의 아래 끝 */
export const headsTall = (art: Measured): number => { const sole = Math.max(art.pins['sole-l'][1], art.pins['sole-r'][1]), top = art.pins.crown?.[1] ?? art.skull.top; return (sole - top) / Math.max(1, (art.pins.chin?.[1] ?? art.skull.bottom) - top) }

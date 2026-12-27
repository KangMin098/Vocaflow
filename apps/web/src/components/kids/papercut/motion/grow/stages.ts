// apps/web/src/components/kids/papercut/motion/grow/stages.ts
// 몸의 단계(PLAY_CHARACTER_GROWTH_DESIGN §2 · §5) — 1 듣는 핍 · 2 읽는 핍 · 3 이야기하는 핍. 마친 섬 수에서 셈하고 저장하지 않는다.
// 장면은 모두 단계 1 의 조립 판(2006×2006) 좌표로 말한다. 여기서 그 좌표를 그 단계의 몸으로 옮기므로 장면은 고치지 않는다.
// 조각과 자리표는 scripts/play-world/grow/make_stages.py 가 만든다. 조각 이름과 관절 이름은 단계마다 같다.
import base from '../body/body-atlas.json'
import gear from './gear-atlas.json'
import { growthNow } from './growth'
import data from './stages.json'

export type Stage = 1 | 2 | 3
export type GrownStage = 2 | 3
export const stageOf = (islandsDone: number): Stage => (islandsDone >= 5 ? 3 : islandsDone >= 3 ? 2 : 1)
export const stageNow = (): Stage => stageOf(growthNow().islandsDone)
type P = readonly number[]
type Frame = { x: number; y: number; w: number; h: number; cx: number; cy: number }
export type StageData = { head: number; tall: number; top: number; neck: number; hip: number; shoulder: number; compass: number; chin: number; joint: Record<string, P>; hand: Record<'l' | 'r', P>; frames: Record<string, Frame>; poses: Record<string, { size: number[]; head: number[]; body: number[]; side?: number }>; cell: { k: number; ground: number }; still: { k: number; ground: number; sit: number } }
export const STAGES = data as unknown as Record<GrownStage, StageData>
const DIR = '/kids/papercut/grow'
export const stageAtlas = (s: GrownStage): string => `${DIR}/pip-${s}-atlas.webp`
export const stageSheets = (s: GrownStage) => ({ sheet: `${DIR}/pip-${s}-walk.webp`, sit: `${DIR}/pip-${s}-sit.webp`, cheer: `${DIR}/pip-${s}-cheer.webp` })
/** 앱이 쓰는 멈춘 그림(pip-pose-*)의 그 단계 그림. 단계 1 은 지금 그림 그대로 */
export const stillPip = (pose: string, stage: Stage = stageNow()): string => { const n = pose.replace(/^pip-pose-/, ''); return stage === 1 || !STAGES[stage].poses[`pip-pose-${n}`] ? `/kids/papercut/pip-pose-${n}.webp` : `${DIR}/pip-${stage}-${n}.webp` }

// ── 단계 1 의 몸 ──
const J1 = base.rig.parts as unknown as Record<string, { joint: number[]; parent: string | null }>
const NECK = 1024, HIP = 1408, GROUND = 1800, COMPASS = 1238, HAND = { l: [714, 1346], r: [1214, 1344] } as const
const inHead = (n: string) => n === 'head' || J1[n]?.parent === 'head'
export const PARTS_DRAWN = ['body', 'arm-upper-l', 'arm-upper-r', 'arm-lower-l', 'arm-lower-r', 'leg-upper-l', 'leg-upper-r', 'leg-lower-l', 'leg-lower-r'] as const
/** 화면에서의 크기: 장면이 준 키보다 tall 배 크게 보이는 배율(조립 판 → 조립 판) */
export const stageScale = (s: GrownStage): number => (STAGES[s].tall * 1766) / (GROUND - STAGES[s].top)
/** 땅에 앉을 때 엉덩이가 내려가는 만큼(조립 판) */
export const seatOf = (s: Stage): number => (s === 1 ? 290 : (GROUND - STAGES[s].hip - 104) * stageScale(s))

/** 판 위의 한 점(손이 갈 곳 · 물건이 놓일 곳)을 그 단계의 판으로. 머리 쪽은 머리와 같이, 몸과 다리 쪽은 길어진 만큼 */
export function boardTo(s: Stage, x: number, y: number): [number, number] {
  if (s === 1) return [x, y]
  const S = STAGES[s]
  if (y <= NECK) return [963 + (x - 963) * S.head, S.neck + 18 + (y - NECK) * S.head]
  if (y <= HIP) return [963 + (x - 963) * S.head, S.neck + 18 + ((y - NECK) / (HIP - NECK)) * (S.hip - S.neck - 18)]
  return [963 + (x - 963) * S.head, S.hip + ((y - HIP) / (GROUND - HIP)) * (GROUND - S.hip)]
}
/** 조각에 붙은 한 점을 그 관절에서 잰 자리로. 머리에 붙은 것은 머리 관절이 통째로 줄어들므로 그대로다 */
export function onPart(s: Stage, n: string, x: number, y: number): [number, number] {
  const j = J1[n].joint; if (s === 1 || inHead(n)) return [x - j[0], y - j[1]]
  const S = STAGES[s], me = S.joint[n], limb = /^(arm|leg)-(upper|lower)-([lr])$/.exec(n)
  if (!limb) { const [bx, by] = boardTo(s, x, y); return [bx - me[0], by - me[1]] }
  const side = limb[3] as 'l' | 'r', end = (d: 'old' | 'new'): P => (limb[2] === 'upper' ? (d === 'old' ? J1[`${limb[1]}-lower-${side}`].joint : S.joint[`${limb[1]}-lower-${side}`]) : limb[1] === 'arm' ? (d === 'old' ? HAND[side] : S.hand[side]) : d === 'old' ? [j[0], GROUND] : [me[0], GROUND])
  // 마디의 시작 → 끝을 새 마디로: 길이 방향은 늘고, 옆은 그대로
  const a = end('old'), b = end('new'), u = [a[0] - j[0], a[1] - j[1]], v = [b[0] - me[0], b[1] - me[1]], L = Math.hypot(u[0], u[1]), M = Math.hypot(v[0], v[1]), along = ((x - j[0]) * u[0] + (y - j[1]) * u[1]) / L, off = ((x - j[0]) * -u[1] + (y - j[1]) * u[0]) / L, k = (along * M) / L
  return [(v[0] * k - v[1] * off) / M, (v[1] * k + v[0] * off) / M]
}

// ── 지닌 것: 단계마다 맞는 자리와 크기 ──
type Piece = keyof typeof gear.pieces
export type Fit = { x: number; y: number; sx: number; sy: number }
const G = gear.pieces as unknown as Record<Piece, { c: number[]; h: number; joint: string }>
/** 물건 조각의 가운데(그 단계의 판)와 배율. 머리에 얹는 것은 단계 1 의 판 그대로 */
export function fitGear(s: Stage, n: Piece): Fit {
  const p = G[n], [x, y] = p.c; if (s === 1 || p.joint !== 'body') return { x, y, sx: 1, sy: 1 }
  const S = STAGES[s], tall = p.h / gear.scale, wide = 963 + (x - 963) * 0.94
  switch (n) {
    case 'cordL': case 'cordR': case 'conch': return { x: wide, y: S.compass + (y - COMPASS) * 0.9, sx: 0.94, sy: 0.92 }
    case 'loop': case 'bell': return { x: 963 + (x - 963) * 1.02, y: S.hip + (y - HIP) - 6, sx: 1, sy: 1 }
    case 'strap': case 'strapCut': { const top = S.neck + 14, end = S.hip + 40; return { x, y: (top + end) / 2, sx: 0.98, sy: (end - top) / tall } }
    case 'bag': return { x: x + 8, y: S.hip + (y - HIP) + 14, sx: 1.06, sy: 1.06 }
    case 'cape': { const top = S.neck - 6, end = S.hip + (GROUND - S.hip) * 0.56; return { x, y: (top + end) / 2, sx: 0.98, sy: (end - top) / tall } }
    case 'compass': return { x: 963, y: S.compass, sx: 1, sy: 1 }
    default: return { x, y: S.neck + (y - NECK) + 4, sx: 0.98, sy: 1 }
  }
}
/** 매달린 자리(흔들리는 축)도 같이 옮긴다: 그 조각의 가운데에서 잰 거리를 배율만큼 */
export function pinGear(s: Stage, n: Piece, at: P): [number, number] { const f = fitGear(s, n), c = G[n].c; return [f.x + (at[0] - c[0]) * f.sx, f.y + (at[1] - c[1]) * f.sy] }

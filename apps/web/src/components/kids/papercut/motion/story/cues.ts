// apps/web/src/components/kids/papercut/motion/story/cues.ts
// 콘티의 컷 → 무대의 지시. 자세 이름 · 초 · 친구 · 대사는 board.json 이 정하고(그대로 읽는다), 여기서는 어디에 서고 카메라가 어디를 보는가만 정한다.
// 섬 1 의 일곱 장면은 컷마다 손으로 정했고, 나머지는 배경과 등장하는 이로 고른다. 자리는 배경 판의 화소(2048×1280).
import { BUDDY_ORDER, buddiesOf } from '../rig/sheet-buddy'
import board from './board.json'

export type BoardCut = { s: number; bg: string; pose?: string; seq?: [string, number][]; friend?: string; act?: 'hello' | 'joy' | 'say' | 'wow'; keep?: string[]; do?: 'rest' | 'talk' | 'point'; hum?: 1; lamp?: 1; grow?: 1; lines?: [string, string][] }
export type BoardScene = { id: string; island: number; kind: 'open' | 'meet' | 'close'; friend?: string; cuts: BoardCut[] }
export const BOARD = board as unknown as readonly BoardScene[]
export const sceneOf = (id: string): BoardScene | null => BOARD.find(s => s.id === id) ?? null
export const secondsOf = (s: BoardScene): number => s.cuts.reduce((n, c) => n + c.s, 0)
/** 그 때의 자세(컷의 초). 정한 차례가 없으면 한 자세 */
export const poseAt = (c: BoardCut, s: number): { name: string; since: number } => { let name = c.pose ?? 'idle', at = 0; for (const [n, t] of c.seq ?? []) if (s >= t) { name = n; at = t } return { name, since: s - at } }

export type Enter = 'here' | 'peek' | 'rise' | 'roll' | 'pop' | 'door' | 'hop'
type At = readonly [x: number, y: number]
export type Cue = {
  place: 'isl' | 'lh'; /** 카메라: 볼 곳 x y · 당긴 만큼. 둘이면 컷 동안 옮겨 간다 */ cam: readonly (readonly [number, number, number])[]
  /** 주인공이 가는 자리: 초와 자리. 걷기 · 뛰기 자세일 때 발이 움직이도록 맞춘다 */ hero?: readonly (readonly [s: number, x: number, y: number])[]; /** 주인공의 키(판의 높이의 몫) */ tall?: number
  friend?: { at: At; from?: At; t: number; in: Enter; /** 나온 뒤 주인공 둘레를 도는 때 */ orbit?: readonly [number, number] }
  /** 함께 있는 친구들 */ pals?: readonly { n: string; at: At; act?: readonly [number, 'hello' | 'joy' | 'say' | 'wow']; from?: At }[]
  keeper?: { n: string; at: At; h?: number; poses: readonly (readonly [number, 'rock' | 'rest' | 'talk' | 'point'])[]; from?: At }
  /** 색이 돌아오는 때(초 a → b)와 번지기 시작하는 곳 */ colour?: readonly [a: number, b: number, x: number, y: number]
  /** 등불: 밝기(0~1)가 바뀌는 때. from 이 있으면 그 자리에서 날아와 곁에 선다. to 가 있으면 큰 등으로 올라간다 */ lamp?: { a: number; b: number; t?: number; from?: At; to?: At }
  boat?: 'sail' | 'shore' | 'leave'; stones?: 'glow' | 'tower'; prints?: number; drop?: number; shell?: number; hum?: At; /** 큰 등이 켜지는 때(초) */ beam?: number; grow?: number
}
const SAND: Cue['hero'] = [[0, 860, 1062]], BUSH_CAM = [[860, 800, 1.32]] as const
/** 섬 1: 컷마다 */
const ONE: Readonly<Record<string, readonly Cue[]>> = {
  'i1-open': [
    { place: 'isl', cam: [[420, 700, 1.42], [600, 760, 1.12]], boat: 'sail' },
    { place: 'isl', cam: [[600, 860, 1.22], [820, 860, 1.22]], boat: 'shore', hero: [[0, 420, 944], [2.2, 420, 944], [3, 700, 1066], [5.7, 700, 1066], [7, 860, 1062]] },
    { place: 'isl', cam: [[980, 860, 1.2], [1130, 850, 1.36]], boat: 'shore', hero: SAND, keeper: { n: 'tam', at: [1330, 1066], h: 300, poses: [[0, 'rock'], [3.4, 'rest'], [7, 'talk'], [8.2, 'rest']] } },
    { place: 'isl', cam: [[1090, 860, 1.34], [1090, 840, 1.24]], hero: SAND, keeper: { n: 'tam', at: [1330, 1066], h: 300, poses: [[0, 'rest'], [0.8, 'talk'], [4, 'point'], [6.4, 'rest'], [7.2, 'talk']] }, lamp: { a: 0.05, b: 0.16, t: 1.2, from: [1330, 850] } },
    { place: 'isl', cam: [[1000, 860, 1.24], [820, 900, 1.3]], hero: SAND, keeper: { n: 'tam', at: [1330, 1066], h: 300, poses: [[0, 'rest'], [1, 'talk'], [2.4, 'rest']] }, lamp: { a: 0.16, b: 0.16 }, prints: 3.2 },
  ],
  'i1-l1': [
    { place: 'isl', cam: [[760, 520, 1.3], [860, 600, 1.18]], hero: SAND, lamp: { a: 0.16, b: 0.16 }, colour: [0.6, 3.6, 220, 280] },
    { place: 'isl', cam: [[900, 640, 1.18], [980, 700, 1.22]], hero: [[0, 860, 1062], [2.6, 980, 1062]], friend: { at: [1290, 700], from: [1420, 560], t: 1.1, in: 'peek' }, lamp: { a: 0.16, b: 0.16 } },
    { place: 'isl', cam: [[1040, 780, 1.24]], hero: [[0, 980, 1062]], friend: { at: [1270, 1058], from: [1290, 700], t: 0, in: 'here', orbit: [0.4, 3.4] }, lamp: { a: 0.16, b: 0.34, t: 3 } },
    { place: 'isl', cam: [[1080, 850, 1.3], [1090, 870, 1.42]], hero: [[0, 980, 1062]], friend: { at: [1200, 1064], from: [1270, 1058], t: 0.3, in: 'hop' }, lamp: { a: 0.34, b: 0.34 } },
  ],
  'i1-l2': [
    { place: 'isl', cam: [BUSH_CAM[0], [900, 810, 1.26]], hero: [[0, 560, 1062]], pals: [{ n: 'pip', at: [360, 1040] }], lamp: { a: 0.34, b: 0.34 }, colour: [0.4, 4.4, 840, 690] },
    { place: 'isl', cam: [[840, 830, 1.34]], hero: [[0, 560, 1062]], pals: [{ n: 'pip', at: [360, 1040], act: [2.2, 'wow'] }], friend: { at: [930, 1046], from: [860, 800], t: 0.8, in: 'rise' }, lamp: { a: 0.34, b: 0.34 } },
    { place: 'isl', cam: [[820, 850, 1.4]], hero: [[0, 560, 1062]], pals: [{ n: 'pip', at: [770, 1066], from: [360, 1040], act: [1.6, 'hello'] }], friend: { at: [960, 1056], from: [930, 1046], t: 0, in: 'here' }, lamp: { a: 0.34, b: 0.34 } },
    { place: 'isl', cam: [[780, 860, 1.32]], hero: [[0, 560, 1062]], pals: [{ n: 'pip', at: [770, 1066], act: [0.5, 'joy'] }], friend: { at: [960, 1056], from: [960, 1056], t: 0, in: 'here' }, lamp: { a: 0.34, b: 0.5, t: 0.4 } },
  ],
  'i1-l3': [
    { place: 'isl', cam: [[760, 900, 1.36], [860, 900, 1.3]], hero: [[0, 540, 1066]], pals: [{ n: 'tug', at: [340, 1040] }], stones: 'glow', lamp: { a: 0.5, b: 0.5 }, colour: [0.4, 4.6, 700, 1080] },
    { place: 'isl', cam: [[880, 900, 1.36]], hero: [[0, 540, 1066]], pals: [{ n: 'tug', at: [340, 1040], act: [2.6, 'wow'] }], friend: { at: [1010, 1062], from: [1290, 1090], t: 1, in: 'roll' }, stones: 'glow', lamp: { a: 0.5, b: 0.5 } },
    { place: 'isl', cam: [[900, 890, 1.3]], hero: [[0, 540, 1066]], pals: [{ n: 'tug', at: [340, 1040], act: [3.4, 'joy'] }], friend: { at: [1010, 1062], from: [1010, 1062], t: 0, in: 'here' }, stones: 'tower', lamp: { a: 0.5, b: 0.5 } },
    { place: 'isl', cam: [[800, 890, 1.28]], hero: [[0, 540, 1066]], pals: [{ n: 'tug', at: [340, 1040] }], friend: { at: [1010, 1062], from: [1010, 1062], t: 0, in: 'here' }, stones: 'tower', lamp: { a: 0.5, b: 0.66, t: 0.3 } },
  ],
  'i1-l4': [
    { place: 'isl', cam: [[900, 780, 1.4], [860, 800, 1.3]], hero: [[0, 540, 1062]], lamp: { a: 0.66, b: 0.66 }, colour: [0.4, 4.4, 850, 690] },
    { place: 'isl', cam: [[840, 830, 1.34]], hero: [[0, 540, 1062]], friend: { at: [960, 1052], from: [850, 790], t: 0.9, in: 'pop' }, lamp: { a: 0.66, b: 0.66 } },
    { place: 'isl', cam: [[800, 860, 1.36]], hero: [[0, 540, 1062], [1.7, 720, 1064]], friend: { at: [1000, 1056], from: [960, 1052], t: 0, in: 'here' }, lamp: { a: 0.66, b: 0.66 } },
    { place: 'isl', cam: [[860, 860, 1.3], [980, 880, 1.4]], hero: [[0, 720, 1064]], friend: { at: [1000, 1056], from: [1000, 1056], t: 0, in: 'here' }, lamp: { a: 0.66, b: 0.82, t: 0.3 }, prints: 1.2 },
  ],
  'i1-l5': [
    { place: 'isl', cam: [[1470, 640, 1.42], [1400, 760, 1.32]], hero: [[0, 1080, 1040]], keeper: { n: 'tam', at: [1700, 1010], h: 260, poses: [[0, 'rest'], [2.6, 'point'], [4.2, 'rest']] }, lamp: { a: 0.82, b: 0.82 }, colour: [0.4, 4.4, 1500, 600] },
    { place: 'isl', cam: [[1390, 790, 1.4]], hero: [[0, 1080, 1040]], keeper: { n: 'tam', at: [1700, 1010], h: 260, poses: [[0, 'rest']] }, friend: { at: [1390, 1010], from: [1480, 740], t: 0.8, in: 'door' }, lamp: { a: 0.82, b: 0.82 } },
    { place: 'isl', cam: [[1370, 820, 1.34], [1120, 850, 1.24]], hero: [[0, 1080, 1040], [3.4, 760, 1062]], keeper: { n: 'tam', at: [1700, 1010], h: 260, poses: [[0, 'rest']] }, friend: { at: [500, 1062], from: [1390, 1010], t: 0, in: 'hop' }, lamp: { a: 0.82, b: 0.82 } },
    { place: 'isl', cam: [[760, 850, 1.24], [700, 860, 1.32]], hero: [[0, 760, 1062]], friend: { at: [500, 1062], from: [500, 1062], t: 0, in: 'here' }, lamp: { a: 0.82, b: 1, t: 0.4 } },
  ],
  'i1-close': [
    { place: 'lh', cam: [[1260, 800, 1.3], [1440, 640, 1.5]], tall: 0.235, hero: [[0, 1060, 910], [3, 1240, 800], [7.6, 1390, 716]], keeper: { n: 'tam', at: [1590, 612], from: [1300, 780], h: 130, poses: [[0, 'rest']] }, pals: buddiesOf(1).map((n, i) => ({ n, at: [1240 - i * 96, 800 + i * 34] as const, from: [880 - i * 130, 960 + (i % 2) * 40] as const })), lamp: { a: 1, b: 1 }, colour: [0.2, 7.6, 1200, 860] },
    { place: 'lh', cam: [[1560, 330, 1.95], [1180, 560, 1.06]], tall: 0.125, hero: [[0, 1452, 306]], keeper: { n: 'tam', at: [1672, 308], h: 82, poses: [[0, 'rest'], [0.8, 'point'], [3, 'rest'], [5, 'talk']] }, lamp: { a: 1, b: 1, t: 2.6, to: [1560, 240] }, beam: 4 },
    { place: 'isl', cam: [[820, 860, 1.2], [760, 980, 1.46]], hero: [[0, 1080, 1060]], keeper: { n: 'tam', at: [470, 1066], h: 230, poses: [[0, 'rest'], [6, 'talk'], [8.4, 'rest']] }, lamp: { a: 1, b: 1 }, prints: 1.4, drop: 4.4, shell: 7 },
    { place: 'isl', cam: [[860, 800, 1.14], [700, 760, 1.24]], hero: [[0, 760, 1060]], keeper: { n: 'tam', at: [400, 1050], h: 250, poses: [[0, 'rest'], [1.2, 'point'], [6, 'rest']] }, pals: [{ n: 'pip', at: [930, 1066], act: [6.6, 'hello'] }, ...buddiesOf(1).slice(1).map((n, i) => ({ n, at: [1090 + i * 142, 1036 + (i % 2) * 34] as const }))], lamp: { a: 1, b: 1 }, boat: 'leave' },
  ],
}
const SPOT: Readonly<Record<string, readonly [x: number, y: number, z: number]>> = { shore: [860, 820, 1.16], beach: [940, 830, 1.2], sky: [980, 700, 1.16], bush: [980, 850, 1.3], stones: [940, 880, 1.32], door: [1160, 820, 1.32], hill: [1120, 780, 1.18], town: [1080, 770, 1.12] }
export const KEEPER_ART = ['tam'] as const
/** 나머지 섬: 배경과 등장하는 이로 고른다 */
export function generic(s: BoardScene, i: number): Cue {
  const c = s.cuts[i], high = c.bg === 'top' || c.bg === 'stairs', first = s.cuts.findIndex(q => q.friend === s.friend && !!s.friend), here = !!s.friend && first >= 0 && i >= first, [x, y, z] = high ? [980, 800, 1.12] : SPOT[c.bg] ?? SPOT.beach, walk = c.pose === 'walk', walked = s.cuts.slice(0, i).filter(q => q.pose === 'walk').length
  const hx = 700 + 130 * Math.min(3, walked), at = Math.max(0, BUDDY_ORDER.indexOf((s.friend ?? '') as never)), names = s.kind === 'close' ? buddiesOf(s.island) : s.kind === 'open' ? BUDDY_ORDER.slice(Math.max(0, (s.island - 1) * 5 - 2), (s.island - 1) * 5) : [BUDDY_ORDER[Math.max(0, at - 1)]].filter(n => n !== s.friend)
  const side: readonly At[] = [[440, 1036], [270, 1078], [1560, 1040], [1720, 1082], [130, 1030]], ways: readonly Enter[] = ['peek', 'rise', 'pop', 'roll', 'door'], talker = c.lines?.find(l => names.includes(l[0] as never))?.[0]
  return { place: high ? 'lh' : 'isl', cam: i % 2 ? [[x + 40, y, z + 0.08], [x, y + 10, z]] : [[x, y, z], [x + 30, y + 14, z + 0.08]], hero: walk ? [[0, hx, 1062], [1.8, hx + 130, 1062]] : [[0, hx, 1062]],
    pals: names.map((n, k) => ({ n, at: side[k], ...(talker === n ? { act: [0.4, 'say'] as const } : c.act === 'joy' ? { act: [1 + k * 0.3, 'joy'] as const } : {}) })), ...(here ? { friend: { at: [1080, 1060], from: i === first ? [1240, c.bg === 'sky' ? 620 : 860] : [1080, 1060], t: i === first ? 0.8 : 0, in: i === first ? ways[at % 5] : 'here' } } : {}),
    ...(c.keep ? { keeper: { n: c.keep[0], at: [1330, 1052], h: 290, poses: [[0, 'rest'], [1, c.do ?? 'rest'], [Math.max(3, c.s - 3), 'rest']] } } : {}), ...(c.hum ? { hum: [here ? (c.keep ? 1560 : 1330) : 1090, 1056] as const } : {}), ...(c.lamp ? { lamp: { a: 0.7, b: 1, t: 1.4 } } : { lamp: { a: 0.7, b: 0.7 } }), ...(high && c.lamp ? { beam: 2.4 } : {}), ...(s.kind === 'open' && i === 0 ? { boat: 'shore' as const } : {}), ...(c.grow ? { grow: 2 } : {}) }
}
export const cuesOf = (s: BoardScene): readonly Cue[] => ONE[s.id] ?? s.cuts.map((_, i) => generic(s, i))
/** 장면이 시작할 때 섬에 남아 있는 색(0~1). 섬 1 만 잿빛에서 돌아온다 */
export const colourOf = (id: string): number => (id === 'i1-open' ? 0 : id.startsWith('i1-l') ? (Number(id.slice(4)) - 1) * 0.14 : id === 'i1-close' ? 0.72 : 1)
/** 이 장면에 나오는 친구들(그림을 그만큼만 올린다) */
export const castOf = (s: BoardScene): string[] => [...new Set([...(s.friend ? [s.friend] : []), ...cuesOf(s).flatMap(c => (c.pals ?? []).map(p => p.n))])]

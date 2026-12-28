// apps/web/src/components/kids/papercut/motion/grow/cast.ts
// 누구인가 — 세 무리의 주인공(PLAY_CHARACTER_GROWTH_DESIGN §13). 장면은 이 이름 하나만 받는다: 조각 이름 · 관절 이름 · 판의 좌표가 모두 같다.
// 조각과 자리표(cast.json)는 scripts/play-world/grow/make_cast.py 가 만든다. 핍은 지금 조각(body-atlas)을 그대로 쓴다.
import { layeredOf } from '../rig/layered-art'
import data from './cast.json'

export type Group = 1 | 2 | 3
export type CastName = keyof typeof data
export type Who = 'pip' | CastName
export type CastFrame = { x: number; y: number; w: number; h: number; cx: number; cy: number; /** 덧조각: 어디에 매달려 얼마나 늦게 따라오나 */ extra?: { parent: string; joint: readonly number[]; z: number; hang: number } }
export const CAST = data as unknown as Record<CastName, { group: Group; /** 주둥이가 길어 입이 내려간 만큼 */ mouth: number; /** 윗옷의 색 */ top: readonly number[]; frames: Record<string, CastFrame> }>
export const WHOS = ['pip', ...Object.keys(data)] as Who[]
export const isWho = (v: unknown): v is Who => typeof v === 'string' && (WHOS as string[]).includes(v)
export const groupOf = (w: Who): Group => (w === 'pip' ? 1 : CAST[w].group)
export const castOf = (g: Group): Who[] => WHOS.filter(w => groupOf(w) === g)
/** 고르지 않고 넘어가면 되는 아이 */
export const firstOf = (g: Group): Who => castOf(g)[0]
/** 그 주인공의 그림 한 장. 층 그림(rig/layered)을 받은 주인공은 그것이다. 장면은 이 주소를 미리 받아 두기만 한다 */
export const castSheet = (w: CastName): string => layeredOf(w)?.sheet ?? `/kids/papercut/grow/cast-${w}.webp`
/** 따로 받을 그림. 핍이 지금의 조각이면 없다 */
export const artSheet = (w: Who): string | null => layeredOf(w)?.sheet ?? (w === 'pip' ? null : castSheet(w))
/** 관절 핍의 조각(입 · 핍의 몸). 시트로 걷는 배우 자리에 다른 주인공이 설 때 함께 받는다 */
export const BODY_SHEET = '/kids/papercut/body/body-atlas.webp'

/** 몸짓의 결: 같은 동사도 넷이 다르게 한다. 뜻은 같다 */
export type Temper = 'curious' | 'brave' | 'calm' | 'playful'
export const TEMPER: Readonly<Record<Who, Temper>> = { pip: 'curious', tug: 'brave', fen: 'calm', zig: 'playful', bix: 'curious', rok: 'brave', kol: 'calm', jot: 'playful', ren: 'calm', lum: 'curious', vox: 'brave', wim: 'playful' }
/** 주인공은 자란다: 같은 결의 아이가 세 무리에 하나씩 있고, 그 셋이 한 아이의 세 모습이다(2.5 → 3.5 → 5등신). 고르는 것은 처음 한 번이다 */
export const selfAt = (w: Who, g: Group): Who => WHOS.find(x => groupOf(x) === g && TEMPER[x] === TEMPER[w]) ?? firstOf(g)
/** 무리마다 쓸 수 있는 표정. 없는 표정은 가장 가까운 앞의 것으로 */
export const FACES = ['smile', 'happy', 'sleepy', 'oh', 'surprised', 'laugh', 'sad', 'think', 'proud', 'brave', 'calm', 'whisper'] as const
export type Face = (typeof FACES)[number]
const NEAR: Partial<Record<Face, Face>> = { surprised: 'oh', laugh: 'happy', sad: 'oh', think: 'oh', proud: 'happy', brave: 'smile', calm: 'smile', whisper: 'oh' }
export function faceFor(w: Who, f: Face): Face { let v = f; while (FACES.indexOf(v) >= groupOf(w) * 4) v = NEAR[v] ?? 'smile'; return v }
/** 읽어 주는 이름(화면에는 쓰지 않는다). 후보 셋 가운데 첫째 */
export const INTRO_NAME: Readonly<Record<Who, string>> = { pip: 'Pip', tug: 'Tug', fen: 'Fen', zig: 'Zig', bix: 'Bix', rok: 'Rok', kol: 'Kol', jot: 'Jot', ren: 'Ren', lum: 'Lum', vox: 'Vox', wim: 'Wim' }

// apps/web/src/components/kids/papercut/motion/registry.ts
// 움직임 등록표를 읽는 곳. 앱은 registry.json 의 한 줄 한 줄을 이 함수들로만 읽는다.
// 새 낱말 장면 = 등록표 한 줄(틀 template · 낱말 word · 그림 picture · 몸짓 spec). 앱 코드는 고치지 않는다. 새 틀이나 새 놀이만 아래 PARTS 에 부품 파일을 한 줄 더한다.
import data from './registry.json'
import type { Keepsake } from './grow/growth'
import type { TrickWord } from './grow/tricks'
import type { BeastSpec, PuppetSpec, RideSpec, WearSpec } from './thing/parts'

type Base = { id: string; part: string; /** 길이(ms). 아이가 끝내는 놀이는 null */ ms: number | null; island?: number; note?: string }
export type SlotTemplate = 'ride' | 'beast' | 'wear' | 'snack' | 'place' | 'item' | 'puppet'
export type MeaningEntry = Base & {
  kind: 'meaning'; word: string; scene: string
  /** 이 낱말들의 앱 그림(WORD_ART)이 다 있어야 선다 */
  needs?: string[]
  /** 하루 두 자리를 잡는 차례. 작을수록 먼저(없으면 1) */
  rank?: number
  count?: number
  /** 끼우는 틀(scene === 'slot') */
  template?: SlotTemplate
  /** 'word' = 그 수업이 그 낱말에 쓰는 그림. 아니면 그림 주소 */
  picture?: string
  spec?: RideSpec | BeastSpec | WearSpec | PuppetSpec
}
export type GameEntry = Base & { kind: 'game'; /** 유닛 id 의 앞부분. 'sound' = 섬 1 */ units: string[]; /** 거짓이면 아직 아이에게 열지 않는다 */ open: boolean; offer?: string; why?: string }
export type OtherEntry = Base & { kind: 'letters' | 'transition' | 'unit-end' | 'opening' | 'story'; scene?: string; place?: string; short?: number; level?: number }
/** 자라는 핍(grow): 섬마다 지닌 것 · 레벨마다 재주 · 핍의 자리 */
export type GearEntry = Base & { kind: 'gear'; island: number; keepsake: Keepsake }
export type TrickEntry = Base & { kind: 'trick'; level: number; word: TrickWord; /** 이 레벨에서 처음 생겼다 */ fresh: boolean }
export type PlaceEntry = Base & { kind: 'place' }
export type MotionEntry = MeaningEntry | GameEntry | OtherEntry | GearEntry | TrickEntry | PlaceEntry

export const MOTIONS = data.entries as unknown as readonly MotionEntry[]
const meanings = new Map(MOTIONS.flatMap(e => (e.kind === 'meaning' ? [[e.word, e] as const] : [])))
/** 그 낱말의 뜻 장면. 없으면 null */
export const meaningEntry = (word: string): MeaningEntry | null => meanings.get(word.toLowerCase()) ?? null
export const motionById = (id: string): MotionEntry | null => MOTIONS.find(e => e.id === id) ?? null
export const motionsOf = <K extends MotionEntry['kind']>(kind: K): Extract<MotionEntry, { kind: K }>[] => MOTIONS.filter((e): e is Extract<MotionEntry, { kind: K }> => e.kind === kind)
/** 그 유닛에서 고를 수 있는 놀이(열린 것만) */
export const gamesFor = (unitId: string): GameEntry[] => motionsOf('game').filter(g => g.open && g.units.some(u => (u === 'sound' ? !/^i\d-/.test(unitId) : unitId.startsWith(u))))

/** 부품 파일. 묶는 도구가 코드를 나눌 수 있게 주소를 글자 그대로 적는다 */
const PARTS: Readonly<Record<string, () => Promise<Record<string, unknown>>>> = {
  'weather/WeatherMoment': () => import('./weather/WeatherMoment'), 'animals/AnimalMoment': () => import('./animals/AnimalMoment'), 'body/BodyMoment': () => import('./body/BodyMoment'), 'color/ColorMoment': () => import('./color/ColorMoment'),
  'state/StateMoment': () => import('./state/StateMoment'), 'home/HomeMoment': () => import('./home/HomeMoment'), 'life/LifeMoment': () => import('./life/LifeMoment'), 'machine/MachineMoment': () => import('./machine/MachineMoment'), 'market/MarketMoment': () => import('./market/MarketMoment'),
  'thing/ThingMoment': () => import('./thing/ThingMoment'), 'letters/LetterMoment': () => import('./letters/LetterMoment'), 'stage/StageMoments': () => import('./stage/StageMoments'), 'castle/PaperMoment': () => import('./castle/PaperMoment'), 'symbol/SymbolMoment': () => import('./symbol/SymbolMoment'), 'world/IslandOpening': () => import('./world/IslandOpening'),
  'castle/GateBridge': () => import('./castle/GateBridge'), 'crane/CraneOrder': () => import('./crane/CraneOrder'), 'stamp/StampShop': () => import('./stamp/StampShop'), 'blend/SoundMill': () => import('./blend/SoundMill'), 'castle-room/CastleRoom': () => import('./castle-room/CastleRoom'),
  'market-scale/MarketScale': () => import('./market-scale/MarketScale'), 'post/ForestPost': () => import('./post/ForestPost'), 'train/SentenceTrainGame': () => import('./train/SentenceTrainGame'), 'shadow/ShadowPlay': () => import('./shadow/ShadowPlay'), 'rail/WindRail': () => import('./rail/WindRail'), 'room/RoomGame': () => import('./room/RoomGame'),
  'grow/PipGear': () => import('./grow/PipGear'), 'grow/PipTricks': () => import('./grow/PipTricks'), 'grow/PipPlace': () => import('./grow/PipPlace'), 'grow/LeadPicture': () => import('./grow/LeadPicture'), 'cast/MeetMoment': () => import('./cast/MeetMoment'), 'cast/OneMoment': () => import('./cast/OneMoment'), 'craft/PipMaker': () => import('./craft/PipMaker'),
}
/** 등록표의 part('파일#이름')에 적힌 부품을 받는다 */
export async function loadPart(part: string): Promise<unknown> {
  const [file, name] = part.split('#'), load = PARTS[file]
  if (!load || !name) throw new Error(`등록표의 부품을 모른다: ${part}`)
  const found = (await load())[name]
  if (!found) throw new Error(`부품 파일에 그 이름이 없다: ${part}`)
  return found
}

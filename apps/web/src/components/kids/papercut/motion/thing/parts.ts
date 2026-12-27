// apps/web/src/components/kids/papercut/motion/thing/parts.ts
// 섬 2 낱말의 틀(탈것 · 먹을 것 · 동물 · 소리 나는 것 · 입고 쓰는 것 · 담긴 것)과 문. 배우는 앱의 낱말 그림을 오려 종이 딱지로 만든 것이다: art-src/game/thing/make_things.py
// 새 낱말은 이 표가 아니라 등록표(motion/registry.json) 한 줄로 넣는다: 틀(scene) · 그 낱말의 앱 그림(picture) · 몸짓(spec). 아래 표는 부품 시트로 만든 옛 낱말의 것이다.
// 부품 시트에 낱말을 더하려면 그 파일의 GROUPS 와 things-src.json 에 한 칸을 넣고, 아래 표에 그 낱말의 몸짓을 적는다.
import type { Texture } from 'pixi.js'
import type { PartSpec, Sequence } from '../castle/sequence'
import { cutter } from '../home/parts'
import type { SceneContext } from '../PixiStage'
import beast from './beast-atlas.json'
import door from './door-atlas.json'
import meal from './meal-atlas.json'
import ride from './ride-atlas.json'
import snack from './snack-atlas.json'
import tune from './tune-atlas.json'
import wear from './wear-atlas.json'
import sequences from './thing-sequences.json'

export const THING_SEQUENCES = sequences as Record<keyof typeof sequences, Sequence>
export type RideWord = keyof typeof ride.frames
export type SnackWord = keyof typeof snack.frames
export type BeastWord = keyof typeof beast.frames
export type TuneWord = Exclude<keyof typeof tune.frames, 'bow'>
export type WearWord = Exclude<keyof typeof wear.frames, 'helmetOn'>
export const MEALS = { juice: 'sip', jam: 'spread', soup: 'scoop', salad: 'toss', glass: 'rim', bottle: 'uncap' } as const satisfies Record<keyof typeof meal.frames, string>
export type MealWord = keyof typeof MEALS
/** 그릇 두 개는 내용물과 구별되는지 독립 판정 전까지 개발 화면에서만 본다. */
export const isMeal = (word: string): word is Exclude<MealWord, 'glass' | 'bottle'> =>
  Object.hasOwn(MEALS, word) && word !== 'glass' && word !== 'bottle'
export const cutMeal = (PIXI: SceneContext['PIXI'], sheet: Texture) => cutter<MealWord>(PIXI, sheet, meal)

export const THING_PARTS = {
  meal: { moves: ['show'], uses: ['learn', 'story', 'event'] },
  ride: { moves: ['start', 'go', 'hop'], uses: ['learn', 'story', 'event'] },
  snack: { moves: ['take', 'bite', 'wave'], uses: ['learn', 'story', 'event'] },
  beast: { moves: ['come', 'play'], uses: ['learn', 'story', 'event'] },
  door: { moves: ['open', 'pass', 'close'], uses: ['learn', 'story', 'transition'] },
  tune: { moves: ['hit', 'end'], uses: ['learn', 'story', 'event'] },
  wear: { moves: ['on', 'turn'], uses: ['learn', 'story', 'growth'] },
  place: { moves: ['rise', 'arrive', 'cheer'], uses: ['learn', 'story', 'event'] },
  puppet: { moves: ['come', 'act', 'cheer'], uses: ['learn', 'story', 'event'] },
} as const satisfies Record<string, PartSpec>
export const THING_CATALOG: Record<string, PartSpec> = { ...THING_PARTS, line: { moves: ['say'], uses: ['learn', 'event'] } }

/** 길: road 찻길 · rail 기찻길 · water 물. flip = 그림이 오른쪽을 보고 있어 뒤집는다(모두 왼쪽으로 간다). h = 키(장면 단위) */
export type RideSpec = { way: 'road' | 'rail' | 'water'; h: number; flip?: true }
export const RIDES: Readonly<Record<RideWord, RideSpec>> = {
  bus: { way: 'road', h: 350 }, taxi: { way: 'road', h: 320 }, van: { way: 'road', h: 310 }, truck: { way: 'road', h: 360 }, bike: { way: 'road', h: 320, flip: true }, train: { way: 'rail', h: 380 }, boat: { way: 'water', h: 430 },
}
/** 다가오는 걸음(gait)과 와서 하는 짓(play). 날개가 있으면 난다 */
export type BeastSpec = { gait: 'walk' | 'stomp' | 'hop' | 'fly'; play: 'jump' | 'stomp' | 'roll' | 'flip' | 'swim' | 'loop' | 'pounce'; h: number; /** 그림이 오른쪽을 본다 */ flip?: true }
export const BEASTS: Readonly<Record<BeastWord, BeastSpec>> = {
  elephant: { gait: 'stomp', play: 'stomp', h: 440 }, lion: { gait: 'walk', play: 'pounce', h: 380 }, tiger: { gait: 'walk', play: 'pounce', h: 380 }, fox: { gait: 'walk', play: 'pounce', h: 350 }, pig: { gait: 'walk', play: 'roll', h: 320 },
  puppy: { gait: 'hop', play: 'jump', h: 320 }, rabbit: { gait: 'hop', play: 'jump', h: 320 }, monkey: { gait: 'hop', play: 'flip', h: 350 }, duck: { gait: 'walk', play: 'swim', h: 310 }, bee: { gait: 'fly', play: 'loop', flip: true, h: 260 }, bat: { gait: 'fly', play: 'loop', h: 260 },
}
/** 소리 나는 것: how 는 핍이 소리를 내는 법. drum 뒤에 서서 두 손으로 · push 손으로 민다 · keys 건반을 누른다 · listen 듣고 춤춘다 · hold 안고 켠다 */
export const TUNES: Readonly<Record<TuneWord, { how: 'drum' | 'push' | 'keys' | 'listen' | 'hold' }>> = { drum: { how: 'drum' }, bell: { how: 'push' }, piano: { how: 'keys' }, radio: { how: 'listen' }, guitar: { how: 'hold' }, violin: { how: 'hold' } }
/** 입고 쓰는 것: 핍의 어느 조각에(on), 조립 판의 어느 자리에(x · y = 그림 가운데), 얼마나 넓게(w) */
export type WearSpec = { on: 'head' | 'body' | 'leg-lower-l'; x: number; y: number; w: number; z: number }
export const WEARS: Readonly<Record<WearWord, WearSpec>> = {
  cap: { on: 'head', x: 900, y: 430, w: 860, z: 9.5 }, helmet: { on: 'head', x: 950, y: 455, w: 860, z: 9.5 }, jacket: { on: 'body', x: 963, y: 1245, w: 900, z: 6.7 }, coat: { on: 'body', x: 963, y: 1290, w: 920, z: 6.7 }, dress: { on: 'body', x: 963, y: 1315, w: 940, z: 6.7 },
  belt: { on: 'body', x: 963, y: 1345, w: 540, z: 6.7 }, medal: { on: 'body', x: 963, y: 1200, w: 380, z: 6.7 }, sock: { on: 'leg-lower-l', x: 745, y: 1668, w: 380, z: 5 },
}
export const cutTune = (PIXI: SceneContext['PIXI'], sheet: Texture) => cutter<TuneWord | 'bow'>(PIXI, sheet, tune)
export const cutWear = (PIXI: SceneContext['PIXI'], sheet: Texture) => cutter<WearWord | 'helmetOn'>(PIXI, sheet, wear)
export const isTune = (w: string): w is TuneWord => w in TUNES
export const isWear = (w: string): w is WearWord => w in WEARS
export const cutRide = (PIXI: SceneContext['PIXI'], sheet: Texture) => cutter<RideWord>(PIXI, sheet, ride)
export const cutSnack = (PIXI: SceneContext['PIXI'], sheet: Texture) => cutter<SnackWord>(PIXI, sheet, snack)
export const cutBeast = (PIXI: SceneContext['PIXI'], sheet: Texture) => cutter<BeastWord>(PIXI, sheet, beast)
export const cutDoor = (PIXI: SceneContext['PIXI'], sheet: Texture) => cutter<keyof typeof door.frames>(PIXI, sheet, door)
export const isRide = (w: string): w is RideWord => w in ride.frames
export const isSnack = (w: string): w is SnackWord => w in snack.frames
export const isBeast = (w: string): w is BeastWord => w in beast.frames

/** 인형극의 짓(puppet-scene.ts 의 ACTS)과 키. flip = 반대쪽을 보게 */
export type PuppetSpec = { act: import('./puppet-scene').PuppetAct; h?: number; flip?: true; /** 그림 가장자리에서 반듯이 잘린 팔의 끝을 흐리게 푼다 */ fade?: 'left' | 'top' }

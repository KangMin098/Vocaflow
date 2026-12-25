// apps/web/src/components/kids/papercut/motion/thing/parts.ts
// 섬 2 낱말의 틀 셋(탈것 · 먹을 것 · 동물)과 문. 배우는 앱의 낱말 그림을 오려 종이 딱지로 만든 것이다: art-src/game/thing/make_things.py
// 낱말을 더하려면 그 파일의 GROUPS 와 things-src.json 에 한 칸을 넣고, 아래 표에 그 낱말의 몸짓을 적는다.
import type { Texture } from 'pixi.js'
import type { PartSpec, Sequence } from '../castle/sequence'
import { cutter } from '../home/parts'
import type { SceneContext } from '../PixiStage'
import beast from './beast-atlas.json'
import door from './door-atlas.json'
import ride from './ride-atlas.json'
import snack from './snack-atlas.json'
import sequences from './thing-sequences.json'

export const THING_SEQUENCES = sequences as Record<keyof typeof sequences, Sequence>
export type RideWord = keyof typeof ride.frames
export type SnackWord = keyof typeof snack.frames
export type BeastWord = keyof typeof beast.frames
export const THING_PARTS = {
  ride: { moves: ['start', 'go', 'hop'], uses: ['learn', 'story', 'event'] },
  snack: { moves: ['take', 'bite', 'wave'], uses: ['learn', 'story', 'event'] },
  beast: { moves: ['come', 'play'], uses: ['learn', 'story', 'event'] },
  door: { moves: ['open', 'pass', 'close'], uses: ['learn', 'story', 'transition'] },
} as const satisfies Record<string, PartSpec>
export const THING_CATALOG: Record<string, PartSpec> = { ...THING_PARTS, line: { moves: ['say'], uses: ['learn', 'event'] } }

/** 길: road 찻길 · rail 기찻길 · water 물. flip = 그림이 오른쪽을 보고 있어 뒤집는다(모두 왼쪽으로 간다). h = 키(장면 단위) */
export const RIDES: Readonly<Record<RideWord, { way: 'road' | 'rail' | 'water'; h: number; flip?: true }>> = {
  bus: { way: 'road', h: 350 }, taxi: { way: 'road', h: 320 }, van: { way: 'road', h: 310 }, truck: { way: 'road', h: 360 }, bike: { way: 'road', h: 320, flip: true }, train: { way: 'rail', h: 380 }, boat: { way: 'water', h: 430 },
}
/** 다가오는 걸음(gait)과 와서 하는 짓(play). 날개가 있으면 난다 */
export const BEASTS: Readonly<Record<BeastWord, { gait: 'walk' | 'stomp' | 'hop' | 'fly'; play: 'jump' | 'stomp' | 'roll' | 'flip' | 'swim' | 'loop' | 'pounce'; h: number; /** 그림이 오른쪽을 본다 */ flip?: true }>> = {
  elephant: { gait: 'stomp', play: 'stomp', h: 440 }, lion: { gait: 'walk', play: 'pounce', h: 380 }, tiger: { gait: 'walk', play: 'pounce', h: 380 }, fox: { gait: 'walk', play: 'pounce', h: 350 }, pig: { gait: 'walk', play: 'roll', h: 320 },
  puppy: { gait: 'hop', play: 'jump', h: 320 }, rabbit: { gait: 'hop', play: 'jump', h: 320 }, monkey: { gait: 'hop', play: 'flip', h: 350 }, duck: { gait: 'walk', play: 'swim', h: 310 }, bee: { gait: 'fly', play: 'loop', flip: true, h: 260 }, bat: { gait: 'fly', play: 'loop', h: 260 },
}
export const cutRide = (PIXI: SceneContext['PIXI'], sheet: Texture) => cutter<RideWord>(PIXI, sheet, ride)
export const cutSnack = (PIXI: SceneContext['PIXI'], sheet: Texture) => cutter<SnackWord>(PIXI, sheet, snack)
export const cutBeast = (PIXI: SceneContext['PIXI'], sheet: Texture) => cutter<BeastWord>(PIXI, sheet, beast)
export const cutDoor = (PIXI: SceneContext['PIXI'], sheet: Texture) => cutter<keyof typeof door.frames>(PIXI, sheet, door)
export const isRide = (w: string): w is RideWord => w in ride.frames
export const isSnack = (w: string): w is SnackWord => w in snack.frames
export const isBeast = (w: string): w is BeastWord => w in beast.frames

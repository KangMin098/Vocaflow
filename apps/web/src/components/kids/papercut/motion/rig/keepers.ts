// apps/web/src/components/kids/papercut/motion/rig/keepers.ts
// 섬지기 여섯(Tam · Lok · Pem · Gus · Wen · Zin)과 Hum — 자세 다섯을 한 장에 묶은 그림. 칸의 크기와 발밑은 keepers.json 이 정본이다. 누구나 보는 쪽은 오른쪽이다.
import type { Sprite, Texture } from 'pixi.js'
import type { SceneContext } from '../PixiStage'
import data from './keepers.json'

export type KeeperName = keyof typeof data
export const KEEPER_POSES = ['rest', 'talk', 'greet', 'joy', 'closed'] as const
export type KeeperPose = (typeof KEEPER_POSES)[number]
type Cell = { cell: readonly number[]; foot: readonly number[]; tall: number }
const KEEPERS = data as unknown as Readonly<Record<KeeperName, Cell>>
export const isKeeper = (n: string): n is KeeperName => n in KEEPERS
export const keeperUrl = (n: KeeperName): string => `/kids/papercut/anime/keeper/${n}.webp`
/** 쉬는 동안 눈을 감는 때(초). 4초 남짓마다 0.14초 */
export const keeperBlinks = (t: number): boolean => t % 4.3 > 4.16
export type Keeper = { view: Sprite; /** 키 1 일 때의 배율 */ unit: number; pose: (p: KeeperPose) => void }
export function keeper(PIXI: SceneContext['PIXI'], name: KeeperName): Keeper {
  const K = KEEPERS[name], sheet = PIXI.Assets.get<Texture>(keeperUrl(name)), [w, h] = K.cell, cells = KEEPER_POSES.map((_, i) => new PIXI.Texture({ source: sheet.source, frame: new PIXI.Rectangle((i % 3) * w, Math.floor(i / 3) * h, w, h) })), view = new PIXI.Sprite(cells[0]); view.anchor.set(K.foot[0] / w, K.foot[1] / h)
  return { view, unit: 1 / K.tall, pose(p) { view.texture = cells[KEEPER_POSES.indexOf(p)] } }
}

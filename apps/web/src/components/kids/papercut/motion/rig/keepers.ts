// apps/web/src/components/kids/papercut/motion/rig/keepers.ts
// 섬지기 여섯(Tam · Lok · Pem · Gus · Wen · Zin)과 Hum — 자세 다섯을 한 장에 묶은 그림. 칸의 크기와 발밑은 keepers.json 이 정본이다. 누구나 보는 쪽은 오른쪽이다.
import type { Sprite, Texture } from 'pixi.js'
import type { SceneContext } from '../PixiStage'
import { extra, atlas } from './moves/keepers'
import data from './keepers.json'

export type KeeperName = keyof typeof data
export const KEEPER_POSES = ['rest', 'talk', 'greet', 'joy', 'closed'] as const
export type KeeperPose = (typeof KEEPER_POSES)[number] | 'point' | 'think' | 'surprise' | 'walk-a' | 'walk-b' | 'sleep' | 'stir' | 'open' | 'rise'
export const keeperMoves = (name: KeeperName): string[] => extra[name] ? [extra[name]] : []
type Cell = { cell: readonly number[]; foot: readonly number[]; tall: number }
const KEEPERS = data as unknown as Readonly<Record<KeeperName, Cell>>
export const isKeeper = (n: string): n is KeeperName => n in KEEPERS
export const keeperUrl = (n: KeeperName): string => `/kids/papercut/anime/keeper/${n}.webp`
/** 쉬는 동안 눈을 감는 때(초). 4초 남짓마다 0.14초 */
export const keeperBlinks = (t: number): boolean => t % 4.3 > 4.16
export type Keeper = { view: Sprite; /** 키 1 일 때의 배율 */ unit: number; pose: (p: KeeperPose) => void }
export function keeper(PIXI: SceneContext['PIXI'], name: KeeperName): Keeper {
  const K = KEEPERS[name], sheet = PIXI.Assets.get<Texture>(keeperUrl(name)), [w, h] = K.cell, cells = KEEPER_POSES.map((_, i) => new PIXI.Texture({ source: sheet.source, frame: new PIXI.Rectangle((i % 3) * w, Math.floor(i / 3) * h, w, h) })), view = new PIXI.Sprite(cells[0]); view.anchor.set(K.foot[0] / w, K.foot[1] / h)
  const moves = new Map<string, Texture>()
  const url = extra[name]
  if (url && PIXI.Assets.cache.has(url)) {
    const src = PIXI.Assets.get<Texture>(url).source
    for (const [id, [x, y, width, height]] of Object.entries(atlas[name])) {
      if (id !== 'rest') moves.set(id, new PIXI.Texture({ source: src, frame: new PIXI.Rectangle(x, y, width, height) }))
    }
  }
  return { view, unit: 1 / K.tall, pose(p) {
    const next = moves.get(p)
    const id = KEEPER_POSES.findIndex(v => v === p)
    view.texture = next ?? cells[Math.max(0, id)]
    view.anchor.set(next ? 0.5 : K.foot[0] / w, next ? 590 / 640 : K.foot[1] / h)
  } }
}

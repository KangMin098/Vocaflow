// apps/web/src/components/kids/papercut/motion/grow/still-gear.ts
// 한 장짜리 핍 그림(걷기 시트 · 앉기 · 자세 11)에 지닌 것을 얹는 자리. 관절이 없으므로 모자와 나침반의 자리(pose-anchors.json — scripts/play-world/grow/measure_poses.py 가 잰다)에 맞춰 놓는다.
// 화면을 모르는 셈만 한다. Pixi 배우(castle/pip-actor)와 화면 부품(PipGear)이 같이 쓴다.
import atlas from './gear-atlas.json'
import { GEAR, type GearPiece } from './gear'
import type { Keepsake } from './growth'
import anchors from './pose-anchors.json'
import { fitGear, STAGES, stageNow, type Stage } from './stages'

export type PoseName = keyof typeof anchors
type Anchor = { size: number[]; head: number[]; body: number[]; side?: number }
export const POSES = anchors as unknown as Record<PoseName, Anchor>
/** 그 단계의 자리표. 단계 2 · 3 의 그림은 관절에서 구웠으므로 자리가 정확하다 */
export const poseAt = (pose: PoseName, stage: Stage = stageNow()): Anchor => (stage === 1 ? POSES[pose] : STAGES[stage].poses[pose])
export const hasPose = (n: string): n is PoseName => n in anchors
/** 조각 하나: 그림 화소 좌표의 가운데 · 배율(atlas 화소 → 그림 화소) · 기울기. back = 핍의 뒤 */
export type Laid = { piece: GearPiece; k: Keepsake; x: number; y: number; sx: number; sy: number; r: number; back: boolean }
const HEAD = [970, 440], BODY = [963, 1240]
/** 옆모습에서는 앞뒤로 눌린다: 물건마다 나침반에서 떨어진 자리를 새로 준다(조립 판 단위 · 너비 배율) */
const SIDE: Partial<Record<GearPiece, readonly [number, number, number]>> = { cordL: [-150, -110, 0.6], cordR: [-60, -118, 0.7], conch: [-150, 92, 0.86], loop: [-250, 190, 0.8], bell: [-262, 262, 0.9], strapCut: [-110, 0, 0.62], bag: [-70, 262, 0.92], cape: [-520, 200, 0.72], collar: [-130, -168, 0.62], clasp: [-20, -140, 0.8] }
/** 한 장짜리 그림의 모자는 지울 수 없다: 차장 모자를 조금 크게 눌러 써 다 덮는다 */
const CAP = { front: [1.24, 1.08, 0, -2], side: [1.34, 1.22, -46, 4] } as const
/** 몸을 튼 자세: 망토가 배 앞으로 나오지 않게 등 쪽으로 민다 */
const TURN: Partial<Record<string, number>> = { 'pip-pose-walk-a': -250, 'pip-pose-walk-b': -210, 'pip-pose-listen': -70, 'pip-pose-think': -50 }
/** 책을 든 자세: 책 위로 매달린 것이 올라오지 않게 */
const READING = new Set<GearPiece>(['conch', 'cordL', 'cordR', 'bell', 'loop', 'bag', 'strapCut'])

export function layGear(pose: PoseName, worn: readonly Keepsake[], stage: Stage = stageNow()): Laid[] {
  const a = poseAt(pose, stage), grown = stage > 1, out: Laid[] = [], order: Record<string, number> = {}
  for (const k of worn) for (const raw of [...GEAR[k].pieces, ...(GEAR[k].keep ?? [])]) {
    const n: GearPiece = raw === 'strap' && !grown ? 'strapCut' : raw; if ((raw === 'compass' && (!grown || a.side)) || (pose === 'pip-pose-read' && READING.has(n))) continue
    const p = atlas.pieces[n], onHead = p.joint !== 'body', [ax, ay, s, r] = onHead ? a.head : a.body, from = onHead ? HEAD : BODY, side = a.side && !onHead ? SIDE[n === 'strap' ? 'strapCut' : n] : undefined, f = fitGear(stage, n), low = grown && !onHead && side ? f.y - STAGES[stage as 2 | 3].compass : 0
    let dx = (side ? side[0] : (grown && !onHead ? f.x : p.c[0]) - from[0]) * s, dy = (side ? (grown ? low : side[1]) : grown && !onHead ? f.y - STAGES[stage as 2 | 3].compass : p.c[1] - from[1]) * s; const wide = side ? side[2] : 1
    const cap = n === 'cap' ? CAP[a.side ? 'side' : 'front'] : null; if (cap) { dx += cap[2] * s; dy += cap[3] * s } if (n === 'cape' && !grown) dx += (TURN[pose] ?? 0) * s
    ;[dx, dy] = [dx * Math.cos(r) - dy * Math.sin(r), dx * Math.sin(r) + dy * Math.cos(r)]
    out.push({ piece: n, k, x: ax + dx, y: ay + dy, sx: (s / atlas.scale) * wide * f.sx * (cap?.[0] ?? 1), sy: (s / atlas.scale) * f.sy * (cap?.[1] ?? 1), r, back: n === 'cape' || n === 'pencil' }); order[n] = p.z
  }
  return out.sort((x, y) => (order[x.piece] ?? 0) - (order[y.piece] ?? 0))
}

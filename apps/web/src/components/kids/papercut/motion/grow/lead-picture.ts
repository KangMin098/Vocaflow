// apps/web/src/components/kids/papercut/motion/grow/lead-picture.ts
// 멈춘 그림 한 장 — 누구든, 무엇을 지녔든, 무엇이 되게 지었든 관절에서 바로 굽는다. 주인공마다 · 자세마다 그림 파일을 두지 않는 까닭이다.
// 화면 밖에서 한 번 굽고 기억한다(이 창이 열려 있는 동안). 굽지 못하면 null — 부르는 쪽은 지금 쓰는 핍 그림을 그대로 둔다.
import type { Container, Texture } from 'pixi.js'
import { BODY_RIG, makeBodyKit } from '../body/parts'
import { holdPose } from '../craft/craft-rig'
import { pipRig } from '../rig/pip-rig'
import { BODY_SHEET, castSheet, type Who } from './cast'
import { GEAR_ATLAS } from './gear'
import { stance, type Stance } from './stances'

/** 구운 그림의 크기. 발은 바닥에서 4%, 가운데에 선다 — pip-pose-* 와 같은 아래 맞춤으로 놓으면 된다 */
export const LEAD_W = 720, LEAD_H = 960
const BOOK = '/kids/papercut/prop-openbook.webp', made = new Map<string, Promise<string | null>>()
type Tool = { PIXI: typeof import('pixi.js'); draw: (c: Container) => string; close: () => void }
let tool: Promise<Tool> | null = null, idle: ReturnType<typeof setTimeout> | undefined, queue: Promise<unknown> = Promise.resolve()
const open = () => (tool ??= (async () => {
  const PIXI = await import('pixi.js'), canvas = document.createElement('canvas'), r = await PIXI.autoDetectRenderer({ width: LEAD_W, height: LEAD_H, canvas, backgroundAlpha: 0, antialias: true, preserveDrawingBuffer: true, preference: 'webgl' })
  return { PIXI, draw: (c: Container) => { r.render({ container: c, clear: true }); return canvas.toDataURL('image/webp', 0.9) }, close: () => { r.destroy(); tool = null } }
})().catch(e => { tool = null; throw e }))

async function bake(who: Who, pose: Stance, dressed: boolean): Promise<string | null> {
  const { PIXI, draw, close } = await open(); clearTimeout(idle)
  // 화면마다 WebGL 을 하나 더 쥐고 있지 않게, 다 구우면 곧 닫는다
  try {
    await PIXI.Assets.load([BODY_SHEET, GEAR_ATLAS, BOOK, ...(who === 'pip' ? [] : [castSheet(who)])]); const h = 700, k = h / BODY_RIG.height, box = new PIXI.Container(), P = pipRig(PIXI, BODY_RIG, makeBodyKit(PIXI, PIXI.Assets.get<Texture>(BODY_SHEET)).sprite, h, who, dressed)
    if (dressed) { P.craft.full(true); await P.craft.ready() }
    box.addChild(P.view); box.position.set(LEAD_W / 2, LEAD_H * 0.96); const o = stance(P, pose); if (pose === 'idle' && dressed) { holdPose(P, P.craft.things(), 1, 0); P.craft.sway() } // 든 것을 똑바로 세운다
    P.view.position.set(o.x * k, o.y * k - (pose === 'sit' ? 26 : 0)); if (pose === 'read') { const b = new PIXI.Sprite(PIXI.Assets.get<Texture>(BOOK)), at = P.board(963, 1236); b.anchor.set(0.5); b.scale.set((520 * k) / b.texture.width); b.position.set(at.x * k, at.y * k + o.y * k); box.addChild(b) }
    const url = draw(box); box.destroy({ children: true }); return url
  } finally { idle = setTimeout(close, 1500) }
}
/** key = 지닌 것과 지은 말을 한 줄로(바뀌면 다시 굽는다) */
export function leadPicture(who: Who, pose: Stance, dressed: boolean, key: string): Promise<string | null> {
  const id = `${who}|${pose}|${dressed ? key : ''}`; let p = made.get(id)
  if (!p) { p = (queue = queue.then(() => bake(who, pose, dressed).catch(() => null))) as Promise<string | null>; made.set(id, p); void p.then(u => { if (!u) made.delete(id) }); if (made.size > 60) made.delete(made.keys().next().value!) }
  return p
}

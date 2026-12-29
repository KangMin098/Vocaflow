// apps/web/src/components/kids/papercut/motion/grow/lead-picture.ts
// 멈춘 그림 한 장 — 누구든, 무엇을 지녔든, 무엇이 되게 지었든 관절에서 바로 굽는다. 주인공마다 · 자세마다 그림 파일을 두지 않는 까닭이다.
// 화면 밖에서 한 번 굽고 기억한다(이 창이 열려 있는 동안). 굽지 못하면 null — 부르는 쪽은 지금 쓰는 핍 그림을 그대로 둔다.
import type { Container, Texture } from 'pixi.js'
import { BODY_RIG, makeBodyKit } from '../body/parts'
import { holdPose } from '../craft/craft-rig'
import { pipRig } from '../rig/pip-rig'
import fits from '../cast/hero-fit.json'
import { heroBook, heroStance } from '../cast/hero-stance'
import type { HeroPose } from '../cast/hero-pose'
import { artSheet, BODY_SHEET, castSheet, type Who } from './cast'
import { GEAR_ATLAS, gearTexture } from './gear'
import { wornKeepsakes, growthNow } from './growth'
import { stance, type Stance } from './stances'
import { layGear, POSES, type PoseName } from './still-gear'

/** 구운 그림의 크기. 발은 바닥에서 4%, 가운데에 선다 — pip-pose-* 와 같은 아래 맞춤으로 놓으면 된다 */
export const LEAD_W = 720, LEAD_H = 960
const BOOK = '/kids/papercut/prop-openbook.webp', made = new Map<string, Promise<string | null>>()
type Tool = { PIXI: typeof import('pixi.js'); draw: (c: Container, w?: number, h?: number) => string; close: () => void }
let tool: Promise<Tool> | null = null, idle: ReturnType<typeof setTimeout> | undefined, queue: Promise<unknown> = Promise.resolve()
const open = () => (tool ??= (async () => {
  const PIXI = await import('pixi.js'), canvas = document.createElement('canvas'), r = await PIXI.autoDetectRenderer({ width: LEAD_W, height: LEAD_H, canvas, backgroundAlpha: 0, antialias: true, preserveDrawingBuffer: true, preference: 'webgl' })
  return { PIXI, draw: (c: Container, w = LEAD_W, h = LEAD_H) => { if (canvas.width !== w || canvas.height !== h) r.resize(w, h); r.render({ container: c, clear: true }); return canvas.toDataURL('image/webp', 0.9) }, close: () => { r.destroy(); tool = null } }
})().catch(e => { tool = null; throw e }))

async function bake(who: Who, pose: Stance, dressed: boolean): Promise<string | null> {
  const { PIXI, draw, close } = await open(); clearTimeout(idle)
  // 화면마다 WebGL 을 하나 더 쥐고 있지 않게, 다 구우면 곧 닫는다
  try {
    await PIXI.Assets.load([BODY_SHEET, GEAR_ATLAS, BOOK, ...(artSheet(who) ? [artSheet(who)!] : [])]); const h = 700, k = h / BODY_RIG.height, box = new PIXI.Container(), P = pipRig(PIXI, BODY_RIG, makeBodyKit(PIXI, PIXI.Assets.get<Texture>(BODY_SHEET)).sprite, h, who, dressed)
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

/** 앱의 멈춘 자세 열넷(cast/hero-pose)에 지닌 것과 지은 말을 입힌다. 벗은 그림(hero/*.webp · pip-*.webp)과 발 자리 · 크기가 같아 갈아 끼워도 움직이지 않는다 */
const HERO_ZOOM = 1.5
async function bakeHero(who: Who, pose: HeroPose, still: string): Promise<string | null> {
  const { PIXI, draw, close } = await open(); clearTimeout(idle)
  try {
    const box = new PIXI.Container(); let w = 480, h = 640
    if (who === 'pip') { // 핍은 통그림이다: 그림 앞뒤에 물건을 놓는다
      await PIXI.Assets.load([GEAR_ATLAS, still]); const name = (pose.startsWith('mouth') || pose === 'blink' ? 'pip-pose-idle' : `pip-pose-${pose}`) as PoseName; [w, h] = POSES[name].size; const laid = layGear(name, wornKeepsakes(growthNow().islandsDone)), sheet = PIXI.Assets.get<Texture>(GEAR_ATLAS)
      const put = (back: boolean) => { for (const p of laid.filter(q => q.back === back)) { const s = new PIXI.Sprite(gearTexture(PIXI, sheet, p.piece)); s.anchor.set(0.5); s.position.set(p.x, p.y); s.rotation = p.r; s.scale.set(p.sx, p.sy); box.addChild(s) } }
      put(true); box.addChild(new PIXI.Sprite(PIXI.Assets.get<Texture>(still))); put(false)
    } else {
      const [tall, fx, fy] = (fits as unknown as Record<string, Record<HeroPose, number[]>>)[who][pose], k = tall / BODY_RIG.height; await PIXI.Assets.load([BODY_SHEET, GEAR_ATLAS, BOOK, castSheet(who)]); const P = pipRig(PIXI, BODY_RIG, makeBodyKit(PIXI, PIXI.Assets.get<Texture>(BODY_SHEET)).sprite, tall, who, true); P.craft.full(true); await P.craft.ready()
      const o = heroStance(P, pose), things = P.craft.things(); if (things.length && (pose === 'idle' || pose === 'blink' || pose.startsWith('mouth'))) holdPose(P, things, 1, 0); P.craft.sway(); P.worn.sway(); P.view.position.set(o.x * k, o.y * k); const foot = new PIXI.Container(); foot.position.set(fx, fy); foot.addChild(P.view); box.addChild(foot)
      if (pose === 'read') { const b = new PIXI.Sprite(PIXI.Assets.get<Texture>(BOOK)), at = heroBook(P); b.anchor.set(0.5); b.scale.set(at.w / b.texture.width); b.position.set(at.x, at.y); P.view.addChild(b) }
    }
    const z = who === 'pip' ? 1 : HERO_ZOOM; box.scale.set(z); const url = draw(box, Math.round(w * z), Math.round(h * z)); box.destroy({ children: true }); return url
  } finally { idle = setTimeout(close, 1500) }
}
/** 다 구우면 주소, 못 구우면 null. first 는 줄의 앞으로(지금 보이는 자세) */
const line: { id: string; run: () => Promise<void> }[] = []; let busy = false
const pump = async () => { if (busy) return; busy = true; for (let j = line.shift(); j; j = line.shift()) { await j.run(); await new Promise(r => setTimeout(r, 16)) } busy = false }
export function heroPicture(who: Who, pose: HeroPose, key: string, still: string, first = false): Promise<string | null> {
  const id = `hero|${who}|${pose}|${key}`, had = made.get(id); if (had) { const at = line.findIndex(j => j.id === id); if (first && at > 0) line.unshift(...line.splice(at, 1)); return had }
  const p = new Promise<string | null>(done => { line[first ? 'unshift' : 'push']({ id, run: () => bakeHero(who, pose, still).catch(() => null).then(u => { if (!u) made.delete(id); else ready.set(id, u); done(u) }) }) }); made.set(id, p); if (ready.size > 56) { const old = ready.keys().next().value!; ready.delete(old); made.delete(old) } void pump(); return p
}
const ready = new Map<string, string>()
/** 이미 구운 것이 있으면 곧바로(화면이 바뀔 때 한 번 벗었다 입지 않게) */
export const heroReady = (who: Who, pose: HeroPose, key: string): string | undefined => ready.get(`hero|${who}|${pose}|${key}`)

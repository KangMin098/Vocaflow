// scripts/play-world/grow/bake-poses.tsx — 관절 주인공을 자세마다 투명 바탕에 굽는 화면. 브라우저에서 window.bake(이름, 자세) 가 PNG 를 준다 → make_poses.py
import * as PIXI from 'pixi.js'
import { BODY_RIG, makeBodyKit } from '@/components/kids/papercut/motion/body/parts'
import { pipRig } from '@/components/kids/papercut/motion/rig/pip-rig'
import { BODY_SHEET, castSheet } from '@/components/kids/papercut/motion/grow/cast'
import { sitting, stance, step } from '@/components/kids/papercut/motion/grow/stances'
import atlas from '@/components/kids/papercut/motion/grow/trick-atlas.json'
import { TRICK_ATLAS } from '@/components/kids/papercut/motion/grow/trick-actor'
const W = 1500, H = 1600, S = 900, app = new PIXI.Application()
;(async () => {
  await app.init({ width: W, height: H, backgroundAlpha: 0, antialias: true, preserveDrawingBuffer: true, autoStart: false }); document.body.appendChild(app.canvas)
  ;(window as any).bake = async (who: any, pose: string) => {
    await PIXI.Assets.load([BODY_SHEET, castSheet(who), TRICK_ATLAS]); app.stage.removeChildren()
    const P = pipRig(PIXI as any, BODY_RIG, makeBodyKit(PIXI as any, PIXI.Assets.get(BODY_SHEET)).sprite, S, who, true), k = S / BODY_RIG.height, box = new PIXI.Container(); box.position.set(W / 2, H - 200); box.addChild(P.view); app.stage.addChild(box)
    await new Promise(r => setTimeout(r, 60)); let o: any
    if (pose.startsWith('mouth')) { o = stance(P, 'idle'); if (pose === 'mouth-o') P.face('oh'); else P.mouth(pose === 'mouth-a' ? 'mouthOpen' : 'mouthChew') }
    else if (pose === 'walk-a' || pose === 'walk-b') o = step(P, pose === 'walk-a' ? 2 : 6)
    else if (pose === 'sleepy') { o = sitting(P); P.joint('head').rotation = .14; P.face('sleepy') }
    else if (pose === 'read') { o = sitting(P); for (const s of ['l', 'r'] as const) { P.front(`arm-upper-${s}`, true); P.reach(s, s === 'l' ? 800 : 1130, 1290, s === 'l' ? 1 : -1) } P.eyes(true, 0, 12)
const f = (atlas as any).frames.book, b = new PIXI.Sprite(new PIXI.Texture({ source: PIXI.Assets.get(TRICK_ATLAS).source, frame: new PIXI.Rectangle(f.x, f.y, f.w, f.h) })); b.anchor.set(.5); const h = P.board(963, 1270); b.scale.set((P.stage() === 3 ? 400 : 470) / f.w); b.position.set(h.x, h.y); P.view.addChild(b) }
    else o = stance(P, pose as any)
    P.view.position.set(o.x * k, o.y * k); app.render(); return app.canvas.toDataURL('image/png')
  }; (window as any).__ready = true
})()

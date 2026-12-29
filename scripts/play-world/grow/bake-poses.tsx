// scripts/play-world/grow/bake-poses.tsx — 관절 주인공을 자세마다 투명 바탕에 굽는 화면. window.bake(이름, 자세, 마친 섬 수=0) 가 PNG 를 준다(0 · 4 · 6 을 굽는다) → make_poses.py
import * as PIXI from 'pixi.js'
import { BODY_RIG, makeBodyKit } from '@/components/kids/papercut/motion/body/parts'
import { pipRig } from '@/components/kids/papercut/motion/rig/pip-rig'
import { BODY_SHEET, castSheet } from '@/components/kids/papercut/motion/grow/cast'
import { heroBook, heroStance } from '@/components/kids/papercut/motion/cast/hero-stance'
import { GEAR_ATLAS } from '@/components/kids/papercut/motion/grow/gear'
import { wornKeepsakes } from '@/components/kids/papercut/motion/grow/growth'
import atlas from '@/components/kids/papercut/motion/grow/trick-atlas.json'
import { TRICK_ATLAS } from '@/components/kids/papercut/motion/grow/trick-actor'
const W = 1500, H = 1600, S = 900, app = new PIXI.Application()
;(async () => {
  await app.init({ width: W, height: H, backgroundAlpha: 0, antialias: true, preserveDrawingBuffer: true, autoStart: false }); document.body.appendChild(app.canvas)
  ;(window as any).bake = async (who: any, pose: any, /** 마친 섬 수만큼 지닌 모습 */ islands = 0) => {
    await PIXI.Assets.load([BODY_SHEET, castSheet(who), TRICK_ATLAS, GEAR_ATLAS]); app.stage.removeChildren()
    const P = pipRig(PIXI as any, BODY_RIG, makeBodyKit(PIXI as any, PIXI.Assets.get(BODY_SHEET)).sprite, S, who, true), k = S / BODY_RIG.height, box = new PIXI.Container(); box.position.set(W / 2, H - 200); box.addChild(P.view); app.stage.addChild(box); if (islands) P.worn.wear(wornKeepsakes(islands))
    await new Promise(r => setTimeout(r, 40)); const o = heroStance(P, pose); if (islands) { P.worn.sway(); P.worn.sway() }
    if (pose === 'read') { const f = (atlas as any).frames.book, b = new PIXI.Sprite(new PIXI.Texture({ source: PIXI.Assets.get(TRICK_ATLAS).source, frame: new PIXI.Rectangle(f.x, f.y, f.w, f.h) })), at = heroBook(P); b.anchor.set(.5); b.scale.set(at.w / f.w); b.position.set(at.x, at.y); P.view.addChild(b) }
    P.view.position.set(o.x * k, o.y * k); app.render(); return app.canvas.toDataURL('image/png')
  }; (window as any).__ready = true
})()

// scripts/play-world/grow/bake-guardian-groups.tsx — 보호자 화면 「캐릭터가 왜 바뀌나요」의 세 무리 한 줄(public/kids/papercut/grow/guardian-groups.webp)을 굽는 쪽. src 아래에 놓고 묶어 브라우저에서 열면 window.__out 에 webp 가 남는다(굽는 법은 bake-poses.tsx 와 같다)
import * as PIXI from 'pixi.js'
import { BODY_RIG, makeBodyKit } from './components/kids/papercut/motion/body/parts'
import { BODY_SHEET, castOf, castSheet } from './components/kids/papercut/motion/grow/cast'
import { GEAR_ATLAS } from './components/kids/papercut/motion/grow/gear'
import { stance } from './components/kids/papercut/motion/grow/stances'
import { pipRig } from './components/kids/papercut/motion/rig/pip-rig'
void (async () => {
  const P='/kids/papercut', G=[[`${P}/weather/sky-bg.webp`,`${P}/weather/field.webp`],[`${P}/world/ground4-sky.webp`,`${P}/world/ground4-field.webp`],[`${P}/world/ground6-sky.webp`,`${P}/world/ground6-field.webp`]]
  await PIXI.Assets.load([BODY_SHEET,GEAR_ATLAS,`${P}/paper-grain.webp`,...G.flat(),...[1,2,3].flatMap(g=>castOf(g as 1).filter(w=>w!=='pip').map(castSheet))])
  const W=1500,H=560,canvas=document.createElement('canvas'),r=await PIXI.autoDetectRenderer({width:W,height:H,canvas,backgroundAlpha:0,antialias:true,preserveDrawingBuffer:true,preference:'webgl'}),root=new PIXI.Container(),kit=makeBodyKit(PIXI as never,PIXI.Assets.get(BODY_SHEET))
  const cw=486,gap=14
  ;[1,2,3].forEach((g,i)=>{ const card=new PIXI.Container(),inner=new PIXI.Container(); card.position.set(7+i*(cw+gap),8); root.addChild(card)
    card.addChild(new PIXI.Graphics().roundRect(2,8,cw-2,H-22,34).fill({color:0x5a4020,alpha:.2}),new PIXI.Graphics().roundRect(0,0,cw,H-22,34).fill(0xfffaf0)); const m=new PIXI.Graphics().roundRect(12,12,cw-24,H-46,24).fill(0xffffff); card.addChild(inner,m); inner.mask=m
    const sky=new PIXI.Sprite(PIXI.Assets.get(G[i][0])),field=new PIXI.Sprite(PIXI.Assets.get(G[i][1])); console.log(sky.width,sky.height,field.width,field.height)
    const s=(H-46)/sky.texture.height*1.02; sky.anchor.set(.5,0); sky.scale.set(s); sky.position.set(cw/2,10); const fs=Math.max(s,cw/field.texture.width); field.anchor.set(.5,1); field.scale.set(fs*.92); field.position.set(cw/2,H-22); inner.addChild(sky,field)
    const h=[230,258,282][i]; castOf(g as 1).forEach((w,j)=>{ const R=pipRig(PIXI as never,BODY_RIG,kit.sprite,h,w,false),k=h/BODY_RIG.height,box=new PIXI.Container(),back=j%2===1; const o=stance(R,j===0?'wave':'idle'); R.face(j===0?'happy':'smile'); R.view.position.set(o.x*k,o.y*k); box.addChild(new PIXI.Graphics().ellipse(0,0,h*.25,h*.036).fill({color:0x2c3a1c,alpha:.28}),R.view); box.position.set(cw/2+(j-1.5)*100,H-(back?96:62)); box.zIndex=back?0:1; inner.sortableChildren=true; sky.zIndex=field.zIndex=-1; inner.addChild(box) }) })
  r.render({container:root}); (window as any).__out=canvas.toDataURL('image/webp',.88); document.body.append(canvas); (window as any).__ready=true
})().catch(e=>{document.title=String(e); console.error(e)})

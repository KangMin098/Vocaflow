// apps/web/src/components/kids/papercut/motion/sentence-train/paper.ts
import type { Container, Texture } from 'pixi.js'
import type { SceneContext } from '../PixiStage'

// Cut edges share the same upper-left light and cast onto the next sheet.
export function paperParts({ PIXI }: SceneContext, paper: Texture) {
  function plank(parent: Container, x: number, y: number, w: number, h: number, colour: number, r = 9) {
    const layer = new PIXI.Graphics()
    layer.position.set(x,y)
    for (const [offset,alpha] of [[12,0.09],[7,0.18]]) {
      layer.roundRect(offset/2,offset,w,h+4,r).fill({color:0x331832,alpha})
    }
    layer.roundRect(0,5,w,h,r).fill({texture:paper,color:0x653834})
      .roundRect(0,0,w,h,r).fill({texture:paper,color:colour})
      .roundRect(3,1,w-6,3,2).fill({color:0xfff5cb,alpha:0.44})
    parent.addChild(layer)
    return layer
  }
  function pin(parent: Container, x: number,y: number,r = 7) {
    const cap = new PIXI.Graphics().circle(x+1,y+3,r+1).fill(0x613735)
      .circle(x,y,r).fill(0xd3914a).circle(x-1,y-1,r*0.72).fill(0xf9cd76)
      .circle(x-r*0.33,y-r*0.38,r*0.25).fill(0xfff3c2)
    parent.addChild(cap)
  }
  function shadow(parent: Container,x:number,y:number,w:number,h:number) {
    const shade = new PIXI.Graphics()
    for (let k=1;k<=6;k++) shade.ellipse(x+4,y,w*(0.48+k/10),h*k/6).fill({color:0x3e1f30,alpha:0.105})
    parent.addChild(shade)
    return shade
  }
  function dock(parent: Container, top:number) {
    plank(parent,-18,top,1316,226,0x723f38)
    plank(parent,-10,top+4,1300,23,0xb36a3e)
    const tray = plank(parent,58,top+39,1164,135,0x9a5839,28)
    tray.roundRect(12,8,1140,118,22).fill({texture:paper,color:0x502c30})
      .roundRect(14,17,1136,108,19).fill({texture:paper,color:0x31595a})
    for (const x of [26,1254]) for (const y of [top+18,top+154]) pin(parent,x,y,9)
    plank(parent,0,top+185,1280,24,0xb36a3e)
  }
  function canopy(parent: Container, left:number, width:number, count:number) {
    const w=width/count
    for(let i=0;i<count;i++) {
      const tab=new PIXI.Graphics()
      const col=i%2 ? 0xffdc96 : 0xb94532
      tab.roundRect(3,-35,w+1,83,14).fill({color:0x361c31,alpha:0.28})
        .roundRect(0,-39,w+1,79,14).fill(0x873c30)
        .roundRect(0,-42,w+1,78,14).fill({texture:paper,color:col})
        .rect(3,16,w-6,3).fill({color:0xffffe2,alpha:0.48})
      tab.x=left+i*w
      parent.addChild(tab)
    }
  }
  return {plank,pin,shadow,dock,canopy}
}

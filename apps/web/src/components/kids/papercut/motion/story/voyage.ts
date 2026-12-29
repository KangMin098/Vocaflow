// apps/web/src/components/kids/papercut/motion/story/voyage.ts
import type { Texture } from 'pixi.js'
import type { SceneContext, SceneHandle } from '../PixiStage'
import { BODY_RIG, makeBodyKit } from '../body/parts'
import { BODY_SHEET, artSheet, type Who } from '../grow/cast'
import { ease, rest } from '../grow/stances'
import { pipRig } from '../rig/pip-rig'
import { HERO_KITS } from '../rig/heroes'
import { HERO_SEAT } from '../rig/layered-art'
import { keeper, keeperMoves, keeperUrl } from '../rig/keepers'
import { GLOWS, PLACES, islandPlace, lightPlace, placeUrls } from '../world/anime'
import { buildPlace } from '../world/place'

const guides = ['tam','lok','pem','gus','wen','zin'] as const
const light = '/kids/papercut/world/light.webp'
const part = (s: number, start: number, length: number) => ease(Math.min(1, Math.max(0,(s-start)/length)))
export const voyageSeconds = { before: 2.1, after: 3.2, diary: 3.6, sail: 12 }
export type Voyage = keyof typeof voyageSeconds
export function diaryUrl(island: number, who: Who) {
  const person = Object.entries(HERO_KITS).find(([, first]) => HERO_SEAT[first].includes(who))?.[0] ?? 'kit'
  return `/kids/papercut/hero-diary/i${island}/${person}.webp`
}
export function guideBeat(after: boolean, s: number) {
  const pose = after ? s < .95 ? 'point' : s < 1.6 ? 'surprise' : 'joy'
    : s < .72 ? Math.floor(s * 6) % 2 ? 'walk-b' : 'walk-a' : s < 1.36 ? 'think' : 'point'
  return { pose, lit: after ? part(s,.4,.8) : 0 } as const
}

/** 통과 방법은 받지 않는다. 양쪽 모두 같은 등불과 인사로 마친다. */
export async function buildVoyage(ctx: SceneContext, kind: Voyage, island: number, who: Who): Promise<SceneHandle> {
  const { PIXI, root, size, reduced } = ctx
  if (!Number.isInteger(island) || island < 1 || island > 6) throw Error('island')
  const tex = (url: string) => PIXI.Assets.get<Texture>(url)
  const still = voyageSeconds[kind] - .1
  if (kind === 'before' || kind === 'after') {
    const guide = guides[island-1], place = lightPlace(island), spot = GLOWS[place]![0]
    const urls = [keeperUrl(guide), ...keeperMoves(guide)]
    await PIXI.Assets.load(urls)
    const site = await buildPlace(ctx,place)
    const K = keeper(PIXI,guide)
    const shade = new PIXI.Graphics().ellipse(0,0,208,28).fill({color:0x5c4351,alpha:.32})
    const dim = new PIXI.Graphics().rect(0,0,2048,1280).fill(0x2b2754)
    const ray = new PIXI.Graphics().poly([0,0,-1840,-102,-1840,134]).fill(0xffefb0)
    ray.position.set(spot.x,spot.y)
    ray.blendMode = 'add'
    site.on.addChild(dim,ray,shade,K.view)
    const tick = (_dt:number,t:number) => {
      const s = reduced ? still : t
      const {pose,lit} = guideBeat(kind==='after',s)
      site.beam(lit)
      site.tick(s,reduced ? 0 : 1)
      const x = kind === 'after' ? 720 : 345 + 375 * part(s,0,.72)
      K.pose(pose)
      const k = 554 * (pose === 'joy' ? K.unit : 1/473)
      K.view.scale.set(k)
      K.view.position.set(x,1068)
      shade.position.copyFrom(K.view.position)
      dim.alpha = .39 * (1-lit)
      ray.rotation = -.1 - .13*lit
      ray.alpha = .42*lit
    }
    tick(0,0)
    return {urls:[...urls,...site.urls], tick, resize:site.resize, shed:site.shed, destroy:site.destroy}
  }
  const world = new PIXI.Container()
  root.addChild(world)
  const fit = (w:number,h:number) => {
    const z = Math.min(w/1280,h/800)
    world.scale.set(z)
    world.position.set((w-1280*z)/2,(h-800*z)/2)
  }
  fit(size().w,size().h)
  const sea = '/kids/papercut/anime/sea/sea-bg.webp'
  const boat = '/kids/papercut/anime/story/boat.webp'
  const url = diaryUrl(island,who)
  const shores = guides.map((_,i) => islandPlace(i+1))
  const urls = kind === 'diary' ? [sea,url,BODY_SHEET,...(artSheet(who) ? [artSheet(who)!] : [])]
    : [sea,boat,light,...shores.map(p=>placeUrls(p)[1])]
  await PIXI.Assets.load(urls)
  const sky = new PIXI.Sprite(tex(sea))
  sky.width = 1280
  sky.height = 800
  world.addChild(sky)
  if (kind === 'diary') {
    const shade = new PIXI.Graphics().rect(0,0,1280,800).fill({color:0x34204d,alpha:.38})
    const page = new PIXI.Container()
    const leaf = new PIXI.Graphics().roundRect(-12,-252,732,504,12).fill(0xfff3ce)
    const art = new PIXI.Sprite(tex(url))
    art.anchor.set(0,.5)
    art.scale.set(Math.min(708/art.texture.width,470/art.texture.height))
    page.addChild(leaf,art)
    page.position.set(459,372)
    const kit = makeBodyKit(PIXI,tex(BODY_SHEET))
    const hero = pipRig(PIXI,BODY_RIG,kit.sprite,438,who)
    const ground = new PIXI.Graphics().ellipse(274,692,127,17).fill({color:0x352647,alpha:.36})
    hero.view.position.set(274,692)
    hero.view.scale.set(438/BODY_RIG.height)
    world.addChild(shade,page,ground,hero.view)
    const tick = (_dt:number,t:number) => {
      const s = reduced ? still : t, angle = part(s,.05,1.04)*Math.PI
      page.scale.x = -Math.cos(angle)
      page.skew.y = -.12*Math.sin(angle)
      page.x = 459 + 484*(1-part(s,0,1.1))
      art.visible = angle >= Math.PI/2
      rest(hero,s,reduced)
      hero.turn(.8)
      hero.act(s < 1.08 ? 'page-turn' : 'point')
      hero.eyes(true,5,-2)
    }
    tick(0,0)
    return {urls, tick, resize:fit}
  }
  // 한 바퀴를 도는 뱃전에서 본 해안. 멀어지는 섬은 수평선에 가까워진다.
  const islands = shores.map((place,i) => {
    const land = new PIXI.Container(), coast = new PIXI.Sprite(tex(placeUrls(place)[1]))
    coast.position.set(-1024,PLACES[place].mid[0]-980)
    const edge = new PIXI.Graphics().moveTo(-594,-982).lineTo(615,-982)
    for (let j=0;j<=18;j++) {
      const y = -976 + 45*j
      edge.lineTo(624+j*19+12*Math.sin(j*4),y)
    }
    edge.quadraticCurveTo(1060,-8,0,6).quadraticCurveTo(-1022,0,-956,-162)
    for (let j=18;j>=0;j--) edge.lineTo(-550-j*21+13*Math.sin(j*5),-976+45*j)
    edge.closePath().fill(0xffffff)
    if (i === 2) {
      edge.clear().moveTo(-940,-320).lineTo(-282,-695).lineTo(524,-695)
        .lineTo(950,-295).quadraticCurveTo(1070,0,0,6).quadraticCurveTo(-982,0,-940,-320).closePath().fill(0xffffff)
    }
    const lamp = new PIXI.Sprite(tex(light))
    lamp.anchor.set(.5)
    lamp.tint = 0xffde79
    lamp.blendMode = 'add'
    const x = [-398,385,-355,382,395,403][i], y = [-480,-551,-547,-506,-555,-573][i]
    const tower = new PIXI.Graphics()
      .poly([x-67,y+338,x-34,y,x+34,y,x+67,y+338]).fill(0xffeece)
      .poly([x-67,y+338,x-34,y,x-3,y,x-5,y+338]).fill(0xdca372)
      .roundRect(x-53,y-52,106,94,10).fill(0x63354c)
      .rect(x-38,y-41,76,62).fill(0xffe196)
      .poly([x-72,y-49,x,y-112,x+72,y-49]).fill(0x9c4144)
    lamp.position.set(x,y-10)
    land.addChild(coast,edge,tower,lamp)
    coast.mask = edge
    world.addChild(land)
    return { land,lamp }
  })
  const foam = new PIXI.Graphics()
  const ship = new PIXI.Sprite(tex(boat))
  ship.anchor.set(.5,.94)
  ship.scale.set(242/ship.texture.width)
  world.addChild(foam,ship)
  const tick = (_dt:number,t:number) => {
    const s = reduced ? 0 : Math.min(12,t)
    islands.forEach(({land,lamp},i) => {
      const a = ((i-s/2+9)%6)-3
      const dist = Math.abs(a)
      land.visible = reduced || dist < 1.7
      if (!land.visible) return
      const k = reduced ? .178 : .17 + .29*Math.exp(-2.3*a*a)
      land.scale.set(k)
      land.position.set(reduced ? 236+i%3*404 : 640 + a*766, reduced ? 280+Math.floor(i/3)*213 : 383 + k*377)
      lamp.alpha = reduced ? 1 : .06+.94*part(s,i*2,.44)
      lamp.width = lamp.height = 260 + 300*lamp.alpha
    })
    ship.position.set(620+78*Math.sin(s*Math.PI/6),711+5*Math.sin(s*Math.PI))
    ship.rotation = .025*Math.sin(s*Math.PI*1.5)
    foam.clear()
    for(let i=0;i<30;i++) {
      const u = (i/30+s*.5)%1
      foam.ellipse(ship.x+64-378*u,710+12*u*Math.sin(i*17+s*Math.PI),18-12*u,2.1).fill({color:0xfff7d5,alpha:.72*(1-u)})
    }
  }
  tick(0,0)
  return {urls,tick,resize:fit}
}

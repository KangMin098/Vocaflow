// apps/web/src/components/kids/papercut/motion/chain-reaction/scene.ts
import { chain, trainAngles } from '../machine/gears'
import { makeMachineKit } from '../machine/parts'
import { paperParts } from '../sentence-train/paper'
import { friendRig, friendArt } from '../rig/friend-rig'
import { workshop, type Builder } from '../sentence-train/scene'
import { marble, marbleColour } from './chain'

export const marbleRun: Builder = async (ctx, board) => {
  const { PIXI, reduced } = ctx
  const { world, urls, resize, paper, tex } = await workshop(ctx, 'machine/machine-bg.webp',
    ['/kids/papercut/machine/machine-atlas.webp',friendArt('hedgehog')])
  const kit = makeMachineKit(PIXI, tex(3))
  const { plank, pin, shadow, dock, canopy } = paperParts(ctx,paper)
  const keeper = friendRig(PIXI,'hedgehog',tex(4),188)
  canopy(world,0,1280,20)
  const housing = plank(world,316,306,602,273,0x274b51,54)
  housing.roundRect(15,16,572,242,41).fill({color:0x142d39})
    .roundRect(22,26,558,228,36).fill({texture:paper,color:0x446864})
  for (const x of [353,876]) for(const y of [344,542]) pin(world,x,y,11)
  const bracket=plank(world,1017,287,108,283,0x673c33,18)
  bracket.roundRect(12,10,84,258,13).fill({texture:paper,color:0xba733b})
  pin(world,1071,531,10)
  shadow(world,1184,580,85,15)
  keeper.view.position.set(1185,579)
  world.addChild(keeper.view)
  const hopper = kit.sprite('funnel')
  hopper.position.set(215,153)
  const support = plank(world,115,113,25,196,0xaf7448)
  pin(support,12,16,7)
  world.addChild(hopper)
  const gears = chain({gear:'gearL',x:534,y:455},[{gear:'gearM',deg:18},{gear:'gearS',deg:-23}])
  const frame = new PIXI.Graphics()
  for (const x of [199, 965]) {
    const top = 320 + (x - 214) * 0.18
    frame.roundRect(x,top,65,603-top,10).fill({texture:paper,color:0x734133})
      .rect(x,top,48,595-top).fill({texture:paper,color:0xb57340})
    for (const y of [top + 32, 565]) frame.circle(x+24,y,9).fill(0x61342b).circle(x+23,y-2,6).fill(0xe0bb77)
  }
  frame.rect(0,593,1280,210).fill({texture:paper,color:0x754736})
    .rect(0,588,1280,15).fill({texture:paper,color:0xbf864d})
  world.addChild(frame)
  dock(world,584)
  const train = gears.map(g => {
    const wheel = kit.sprite(g.gear)
    const ghost=kit.sprite(g.gear)
    ghost.tint=0x1a1f2f
    ghost.alpha=0.4
    ghost.position.set(g.x+5,g.y+10)
    world.addChild(ghost)
    wheel.position.set(g.x,g.y)
    world.addChild(wheel)
    return {wheel,ghost}
  })
  // The last axle pulls a rod up to the landing latch.
  const linkage = plank(world,770,496,285,14,0xd79858,6)
  pin(linkage,9,7)
  pin(linkage,275,7)
  const rail = new PIXI.Container()
  rail.position.set(144,291)
  rail.rotation = Math.atan(0.18)
  world.addChild(rail)
  for (let i=0; i<25; i++) {
    const slat = kit.sprite('slat')
    slat.position.set(26+37*i,14)
    rail.addChild(slat)
  }
  rail.addChild(new PIXI.Graphics().roundRect(0,0,944,12,5).fill(0xffd078)
    .roundRect(0,19,944,14,6).fill(0x754136).roundRect(912,-86,23,109,7).fill(0xb75239))
  const pedal = kit.sprite('leverArm',0.5,1)
  pedal.position.set(535,459)
  pedal.scale.set(kit.unit*0.76)
  world.addChild(pedal)
  const lamp = [kit.sprite('lampOff'),kit.sprite('lampOn')]
  for (const part of lamp) {
    part.position.set(1080,321)
    part.scale.set(kit.unit*1.65)
    world.addChild(part)
  }
  const glow = kit.sprite('glow')
  glow.position.set(1080,321)
  glow.scale.set(kit.unit*2.5)
  world.addChild(glow)
  const balls = Array.from({length:3}, () => {
    const group = new PIXI.Container()
    const shade = new PIXI.Graphics().ellipse(4,46,42,7).fill({color:0x352036,alpha:0.35})
    const skin = new PIXI.Graphics().circle(0,0,49).fill(0xa78b79)
      .circle(-2,-4,47).fill({texture:paper,color:0xffffff})
    const rim = new PIXI.Graphics()
    for(let k=0;k<5;k++) rim.arc(-2,-4,45-k*2,0,2.5).stroke({width:3,color:0x401936,alpha:0.13-k*0.018})
    rim.arc(-2,-4,43,3.7,5.6).stroke({width:4,color:0xfff4d1,alpha:0.35})
    const gloss = new PIXI.Graphics().ellipse(-16,-32,14,5).fill({color:0xfff5db,alpha:0.58})
    const mark = new PIXI.Graphics()
    group.addChild(shade,skin,rim,gloss,mark)
    world.addChild(group)
    return {group,skin,mark}
  })
  let n = 0, age = 0, notified = false
  return { urls, resize, tick(dt,now) {
    const { picked, result } = board.current()
    if (n !== picked.length) {
      n = picked.length
      age = 0
      notified = false
      if (n) {
        const { skin, mark } = balls[n-1], colour = picked[n-1]
        skin.tint = marbleColour(colour)
        mark.clear()
        if (colour === 'brown') mark.circle(0,0,20)
        else if (colour === 'white') mark.roundRect(-19,-19,38,38,4)
        else mark.poly([0,-24,23,17,-23,17])
        mark.fill(colour === 'white' ? 0x3a4d58 : 0xfff4cd)
      }
    }
    age += dt
    const active = marble(n-1,age,reduced)
    const angles = trainAngles(gears, n ? (n - 1 + active.drive) * Math.PI / 2 : 0)
    train.forEach(({wheel,ghost},i) => { wheel.rotation = ghost.rotation = angles[i] })
    linkage.position.set(764+12*Math.cos(angles[2]),489+12*Math.sin(angles[2]))
    linkage.rotation = -0.11 - Math.sin(angles[2])*0.044
    pedal.rotation = n ? active.hit * 0.73 : 0
    balls.forEach(({group,mark},i) => {
      group.visible = i < n
      if (!group.visible) return
      const pose = i === n-1 ? active : marble(i,1,true)
      group.position.set(pose.x,pose.y)
      mark.rotation = reduced ? 0 : pose.spin
      board.label(i,pose.x,pose.y-94)
    })
    const landed = reduced || age >= 0.94
    lamp[1].visible = !!result?.right && landed
    glow.visible=lamp[1].visible
    glow.alpha=0.48
    keeper.pose(now,{ still:reduced, look:reduced ? 0 : n ? (active.x-1170)/510 : 0,
      nod:reduced || !n ? 0 : active.hit + (landed && result && !result.right ? 0.6 : 0),
      joy:lamp[1].visible ? 0.86 : 0 })
    lamp[0].visible = !lamp[1].visible
    if (landed && n && !notified) { notified = true; board.settled() }
  } }
}

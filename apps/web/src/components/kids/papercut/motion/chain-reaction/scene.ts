// apps/web/src/components/kids/papercut/motion/chain-reaction/scene.ts
import { chain, trainAngles } from '../machine/gears'
import { makeMachineKit } from '../machine/parts'
import { workshop, type Builder } from '../sentence-train/scene'
import { marble, marbleColour } from './chain'

export const marbleRun: Builder = async (ctx, board) => {
  const { PIXI, reduced } = ctx
  const { world, urls, resize, paper, tex } = await workshop(ctx, 'machine/machine-bg.webp',
    ['/kids/papercut/machine/machine-atlas.webp'])
  const kit = makeMachineKit(PIXI, tex(3))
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
  const train = gears.map(g => {
    const wheel = kit.sprite(g.gear)
    wheel.position.set(g.x,g.y)
    world.addChild(wheel)
    return wheel
  })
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
  const balls = Array.from({length:3}, () => {
    const group = new PIXI.Container()
    const shade = new PIXI.Graphics().ellipse(4,46,42,7).fill({color:0x352036,alpha:0.35})
    const skin = new PIXI.Graphics().circle(0,0,49).fill(0xa78b79)
      .circle(-2,-4,47).fill({texture:paper,color:0xffffff})
    const gloss = new PIXI.Graphics().ellipse(-16,-32,14,5).fill({color:0xfff5db,alpha:0.58})
    const mark = new PIXI.Graphics()
    group.addChild(shade,skin,gloss,mark)
    world.addChild(group)
    return {group,skin,mark}
  })
  let n = 0, age = 0, notified = false
  return { urls, resize, tick(dt) {
    const { picked, result } = board.current()
    if (n !== picked.length) {
      n = picked.length
      age = 0
      notified = false
      if (n) {
        const { skin, mark } = balls[n-1], colour = picked[n-1]
        skin.tint = marbleColour(colour)
        mark.clear()
        if (colour === 'red') mark.circle(0,0,20)
        else if (colour === 'blue') mark.roundRect(-19,-19,38,38,4)
        else mark.poly([0,-24,23,17,-23,17])
        mark.fill(0xfff4cd)
      }
    }
    age += dt
    const active = marble(n-1,age,reduced)
    const angles = trainAngles(gears, n ? (n - 1 + active.drive) * Math.PI / 2 : 0)
    train.forEach((wheel,i) => { wheel.rotation = angles[i] })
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
    lamp[0].visible = !lamp[1].visible
    if (landed && n && !notified) { notified = true; board.settled() }
  } }
}

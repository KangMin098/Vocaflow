// apps/web/src/components/kids/papercut/motion/crane/face-parts.ts
import type { Container } from 'pixi.js'
import type { SceneContext } from '../PixiStage'
import type { BodyKit } from '../body/parts'
import type { Face } from './expression'
import type { Art } from './harbor-art'

// 원화 속 얼굴 각도와 종이 질감을 유지한다. 조개 항구의 점 눈과 활짝 웃는 입,
// 공용 핍의 감은 눈·미소·오므린 입을 같은 머리 관절에 걸어 둔다.
export function faceParts(PIXI: SceneContext['PIXI'], head: Container, art: Art, kit: BodyKit, scale: number) {
  const plane = new PIXI.Container()
  plane.zIndex = 3
  plane.scale.set(1 / scale)
  plane.pivot.set(423, 309)
  plane.position.set(-27, -138)
  head.addChild(plane)

  // 눈과 입 뒤에는 같은 머리 원화의 분홍 종이를 댄다.
  function backing(x: number, y: number, rx: number, ry: number, tint: number, rotation = 0) {
    const paper = art('paper')
    paper.position.set(x, y)
    paper.width = rx * 2 + 4
    paper.height = ry * 2 + 4
    paper.tint = tint
    const edge = new PIXI.Graphics().ellipse(0, 0, rx, ry).fill(0xffffff)
    edge.position.set(x, y)
    paper.rotation = edge.rotation = rotation
    plane.addChild(paper, edge)
    paper.mask = edge
  }
  backing(438, 431, 30, 30, 0xfff7f7)
  backing(629, 379, 24, 29, 0xffeeee, -.4)
  backing(555, 448, 61, 50, 0xffeded, -.26)

  const eyes = new PIXI.Container()
  plane.addChild(eyes)
  const angle = Math.atan2(-52, 191)
  const near = art('eyeNear'), far = art('eyeFar')
  near.position.set(438, 430)
  far.position.set(629, 378)
  const closed = kit.sprite('eyes-closed')
  closed.position.set(533, 407)
  closed.rotation = angle
  closed.width = 271
  closed.height = 24
  eyes.addChild(near, far, closed)

  const smile = kit.sprite('mouthSmile'), effort = kit.sprite('mouthChew'), happy = art('laugh')
  smile.position.set(555, 447)
  smile.width = 107
  smile.height = 100
  smile.rotation = angle
  effort.position.set(555, 452)
  effort.width = 114
  effort.height = 104
  effort.rotation = angle
  happy.position.set(555, 452)
  plane.addChild(smile, effort, happy)
  const mouths = { smile, effort, happy }
  const rest = { smile: smile.scale.y, effort: effort.scale.y, happy: happy.scale.y }
  return (f: Face) => {
    eyes.position.set(f.dx * scale, f.dy * scale)
    near.visible = far.visible = f.lid < .72
    closed.visible = !near.visible
    near.scale.y = far.scale.y = 1 - .89 * f.lid
    for (const name of ['smile', 'effort', 'happy'] as const) {
      mouths[name].visible = f.mouth === name
      mouths[name].scale.y = rest[name] * f.opening
    }
  }
}


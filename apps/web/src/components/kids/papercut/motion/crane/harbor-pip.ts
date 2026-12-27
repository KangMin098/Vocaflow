// apps/web/src/components/kids/papercut/motion/crane/harbor-pip.ts
import type { Container } from 'pixi.js'
import type { SceneContext } from '../PixiStage'
import { PIP_AT, pipRig, reachAngles, type RigData } from '../rig/pip-rig'
import type { BodyKit } from '../body/parts'
import { faceParts } from './face-parts'
import type { Face } from './expression'
import type { Art } from './harbor-art'

const feet = { x: 274, y: 777 }
const consolePin = { x: 363, y: 715 }
const shoulder = { x: 251, y: 550 }
const other = { x: 330, y: 546 }
type XY = { x: number; y: number }

function part(parent: string | null, pivot: XY, cx: number, cy: number, z: number) {
  const point = (x: number, y: number) => [x + PIP_AT.middle - feet.x, y]
  return { parent, joint: point(pivot.x, pivot.y), center: point(cx, cy), off: [0, 0], rot: 0, z }
}

// 조개 항구 원화의 어깨·팔꿈치·손 중심. 관절 계산은 공용 핍과 같다.
const elbow = (s: XY) => ({ x: s.x + 51, y: s.y + 76 })
const head = { x: 278, y: 503 }
const rigData: RigData = {
  scale: 1.88, ground: feet.y, height: 560,
  parts: {
    body: part(null, feet, 248, 632, 0),
    head: part('body', head, 251, 365, 6),
    'arm-upper-l': part('body', shoulder, shoulder.x + 23, shoulder.y + 39, 3),
    'arm-lower-l': part('arm-upper-l', elbow(shoulder), shoulder.x + 87, shoulder.y + 122, 4),
    'arm-upper-r': part('body', other, other.x + 23, other.y + 39, -2),
    'arm-lower-r': part('arm-upper-r', elbow(other), other.x + 87, other.y + 122, -1),
    'eyes-open': part('head', head, head.x, head.y, 7),
    'eyes-closed': part('head', head, head.x, head.y, 7),
  },
}

export function harborPip(PIXI: SceneContext['PIXI'], art: Art, parent: Container, kit: BodyKit) {
  const pip = pipRig(PIXI, rigData, name => {
    if (name === 'body' || name === 'head') return art(name)
    if (name.startsWith('arm-')) return art(name.includes('upper') ? 'upper' : 'lower')
    return new PIXI.Sprite(PIXI.Texture.EMPTY)
  }, rigData.height)
  pip.view.position.set(feet.x + 46, feet.y - 12)
  parent.addChild(pip.view)
  const expression = faceParts(PIXI, pip.joint('head'), art, kit, rigData.scale)
  const stick = art('lever', .5, .933)
  stick.scale.set(.61)
  stick.zIndex = 2
  pip.joint('body').addChild(stick)
  const base = art('console', .5, .94)
  base.position.set(consolePin.x + 46, 798)
  base.scale.set(.46)
  parent.addChild(base)

  // 원화에 함께 그려 둔 편 손. 레버를 놓은 팔의 손목만 바꾼다.
  const palm = art('palm', .48, .60)
  palm.scale.set(.46)
  palm.position.set(57, 84)
  palm.zIndex = 3
  pip.joint('arm-lower-r').addChild(palm)

  function aim(side: 'l' | 'r', s: XY, target: XY) {
    const e = elbow(s)
    const arm = reachAngles(s, e, { x: e.x + 57, y: e.y + 84 }, target, 1)
    pip.joint('arm-upper-' + side).rotation = arm.upper
    pip.joint('arm-lower-' + side).rotation = arm.lower
    return arm.upper + arm.lower
  }
  return (pull: number, face: Face, cheer = 0, wave = 0) => {
    // 두 발을 기준으로 몸이 기울어져도 손의 목표점은 레버의 실제 꼭지다.
    const lean = -.055 * pull
    const angle = .31 - .61 * pull
    const local = (x: number, y: number) => ({
      x: feet.x + (x - feet.x) * Math.cos(lean) + (y - feet.y) * Math.sin(lean),
      y: feet.y - (x - feet.x) * Math.sin(lean) + (y - feet.y) * Math.cos(lean),
    })
    const pivot = local(consolePin.x, consolePin.y)
    pip.joint('body').rotation = lean
    pip.joint('head').rotation = face.pitch - lean
    expression(face)
    stick.position.set(pivot.x - feet.x, pivot.y - feet.y)
    stick.rotation = angle - lean
    const x = consolePin.x + 158 * Math.sin(angle)
    const y = consolePin.y - 158 * Math.cos(angle)
    aim('l', shoulder, local(x - 17, y - 8))
    const arm = aim('r', other, local(x + 15 + cheer * 72 + wave * 15, y - 12 - cheer * 86 + wave * 7))
    palm.visible = cheer > .58
    palm.rotation = -.17 + wave * .46 - lean - arm
    palm.scale.set(.46 * Math.min(1, Math.max(0, (cheer - .58) / .42)))
  }
}

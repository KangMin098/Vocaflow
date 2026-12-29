// apps/web/src/components/kids/papercut/motion/state/face.ts
// 핍의 기분 얼굴 — 앱의 낱말 그림(웃는 해 · 우는 동그라미)과 같은 눈썹 · 눈 · 입 · 눈물을 핍의 머리에 그린다. 좌표는 조립 판 그대로다.
import type { Container } from 'pixi.js'
import type { SceneContext } from '../PixiStage'
import type { PipRig } from '../rig/pip-rig'
import type { FeelWord } from './parts'

const HEAD = [966, 1024] as const, EYES = [832, 1099] as const, EYE_Y = 732, INK = 0x3a2a24
/** 매 프레임 pip.reset() 뒤에 부른다. oh = 놀라 동그래진 입(웃는 입으로 보이지 않게). t = 초(눈물이 흐르는 때), 0 이면 눈물 한 방울이 멈춰 있다 */
export function feelFace(PIXI: SceneContext['PIXI'], pip: PipRig, word: FeelWord, /** 눈물이 흐르는 눈의 수 */ eyes: 1 | 2 = 2): (show: 'off' | 'oh' | 'on', t: number) => void {
  const head = pip.joint('head'), face: Container = new PIXI.Container(), g = new PIXI.Graphics(); face.position.set(-HEAD[0], -HEAD[1]); face.zIndex = 5; face.addChild(g); head.addChild(face)
  const line = { width: 20, color: INK, cap: 'round' as const }, tears: Container[] = []
  if (word === 'happy') for (const x of EYES) g.moveTo(x - 46, EYE_Y + 16).quadraticCurveTo(x, EYE_Y - 58, x + 46, EYE_Y + 16).stroke(line)
  else {
    for (const [x, d] of [[EYES[0], 1], [EYES[1], -1]] as const) g.moveTo(x - 56 * d, EYE_Y - 40).quadraticCurveTo(x - 6 * d, EYE_Y - 62, x + 44 * d, EYE_Y - 92).stroke(line)
    g.moveTo(894, 908).quadraticCurveTo(966, 806, 1038, 908).stroke({ ...line, width: 22 })
    for (const x of EYES.slice(0, eyes)) { const t = new PIXI.Graphics().moveTo(0, -46).bezierCurveTo(10, -14, 28, 0, 28, 20).bezierCurveTo(28, 40, 14, 50, 0, 50).bezierCurveTo(-14, 50, -28, 40, -28, 20).bezierCurveTo(-28, 0, -10, -14, 0, -46).fill(0x8fdcf5).stroke({ width: 5, color: 0x4fb4dc }); t.x = x; face.addChild(t); tears.push(t) }
  }
  // 표정이 여덟 넘는 무리는 제 얼굴로 한다. 그린 눈썹과 입은 쓰지 않고 눈물만 얹는다
  const own = () => pip.stage() > 1
  const oh = new PIXI.Graphics().ellipse(966, 870, 24, 32).fill(INK); oh.position.set(-HEAD[0], -HEAD[1]); oh.zIndex = 5; head.addChild(oh)
  return (show, t) => {
    face.visible = show === 'on'; g.visible = !own(); oh.visible = show === 'oh'
    if (show === 'oh') pip.mouth('none')
    if (show !== 'on') return
    if (own()) pip.face(word === 'happy' ? 'laugh' : 'sad')
    else if (word === 'happy') { pip.mouth('mouthOpen'); pip.joint('eyes-open').visible = false; pip.joint('eyes-closed').visible = false } else pip.mouth('none')
    // 두 눈에서 번갈아 흐른다
    tears.forEach((d, i) => { const k = t > 0 ? (t * (eyes === 1 ? 0.42 : 0.7) + i * 0.5) % 1 : 0.35; d.y = EYE_Y + 62 + 150 * k * k; d.alpha = t > 0 ? Math.min(1, k * 6, (1 - k) * 4) : 1; d.scale.set(0.6 + 0.4 * Math.min(1, k * 4)) })
  }
}

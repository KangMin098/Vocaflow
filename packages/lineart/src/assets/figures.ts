// packages/lineart/src/assets/figures.ts
// Victorian figures for the Sherlock sample, built on lib/ink + lib/gait.
// Figure space: ~95 units tall, feet on y = 120, facing +x, hip above x = 40.
// 원본: line-art-animation Sherlock 샘플(MIT © 2026 JDhruv14 — packages/lineart/NOTICE).
// Vocaflow 확장: 모자 helmet(군용 헬멧) · none, 자세 salute · hurt, 배우 watson_army · murray · officer · barman,
//   말 배우 createHorse(짐말 · 이륜 마차) — 사람과 같은 인터페이스(walkTo · snapTo · face · draw)라 무대가 구분하지 않는다.
import { el, pen, shape, blot, paint, limb, shoe, joint, f, PEN, PAPER, type Limb, type Pt } from '../lib/ink'
import { gait } from '../lib/gait'
import { spring, pendulum, ease, clamp } from '../lib/motion'
import { nightTint, type Palette } from '../lib/daynight'
import type { HorseId, ManId, PoseId } from '../registry'

export const FS = 1.06 // figure scale in the scene
const RAD = Math.PI / 180

type Look = { scale: number; hat: 'deer' | 'bowler' | 'cap' | 'helmet' | 'none'; coat: string; hem: number; back: number; cape?: string; tash?: boolean; scarf?: string; belt?: string }

export const LOOKS: Record<ManId, Look> = {
  holmes: { scale: 1.07, hat: 'deer', coat: '#8c7b5f', hem: 99, cape: '#6d5f4a', back: 31.2 },
  watson: { scale: 1.0, hat: 'bowler', coat: '#3e4a5d', hem: 92, back: 30.6, tash: true },
  stamford: { scale: 0.95, hat: 'cap', coat: '#7d5c3e', hem: 90, back: 29.2, scarf: '#b3412d' },
  // 군의관 왓슨 — 카키 상의 · 헬멧 · 가죽 띠
  watson_army: { scale: 1.0, hat: 'helmet', coat: '#9b8a62', hem: 90, back: 30.6, tash: true, belt: '#5a3f26' },
  // 당번병 머리 — 짙은 카키 · 모자
  murray: { scale: 0.97, hat: 'cap', coat: '#6f6a48', hem: 88, back: 29.6, belt: '#5a3f26' },
  // 장교 — 붉은 상의 · 헬멧
  officer: { scale: 1.02, hat: 'helmet', coat: '#9c3a30', hem: 90, back: 30.8, belt: '#ece6da' },
  // 바텐더 — 흰 앞치마(종이 색 소매) · 모자 없음
  barman: { scale: 0.98, hat: 'none', coat: '#ece6da', hem: 96, back: 30.4, tash: true },
}

// hand targets relative to the shoulder (figure units); n = near arm, f = far arm
const POSES: Record<PoseId, { n: number[]; f: number[] }> = {
  stand: { n: [3, 31], f: [-3, 31] },
  pocket: { n: [7, 23], f: [-5, 23] },
  wave: { n: [11, -23], f: [-3, 31] },
  shake: { n: [24, 15], f: [-3, 31] },
  point: { n: [29, 1], f: [-4, 30] },
  up: { n: [10, -28], f: [3, -29] },
  surprised: { n: [14, 7], f: [10, 9] },
  hold: { n: [16, -5], f: [-2, 30] },
  talk: { n: [19, 13], f: [-3, 31] },
  tip: { n: [5, -14], f: [-3, 31] },
  salute: { n: [6, -15], f: [-2, 31] },
  hurt: { n: [-3, 2], f: [-6, 27] },
}

/** 무대가 배우에게 기대하는 것 — 사람 · 말 공통 */
export interface Actor {
  g: SVGGElement
  id: string
  x: number
  dir: 1 | -1
  pose: PoseId
  target: number | null
  after: PoseId | null
  holding: boolean
  jumpT: number
  tipT: number
  walkTo(x: number, after?: PoseId): void
  snapTo(x: number, after?: PoseId): void
  jump(t: number): void
  face(d: 1 | -1): void
  draw(t: number, dt: number, P: Palette, wind: number): void
}

const lowElbow = (a: Pt, b: Pt, l1: number, l2: number) => {
  const e1 = joint(a, b, l1, l2, 1), e2 = joint(a, b, l1, l2, -1)
  return e1[1] > e2[1] ? e1 : e2 // elbows hang down
}

function solidLimb(l: Limb, colour: string): Limb {
  const n = l.g.querySelector('path')
  if (n) { n.classList.remove('pp'); n.setAttribute('fill', colour) }
  return l
}

export function createMan(parent: Element, id: ManId, opts: { x: number; dir?: 1 | -1; pose?: PoseId; y?: number; random?: () => number }): Actor {
  const L = LOOKS[id]
  const sc = FS * L.scale
  const g = el('g', {}, parent)
  g.dataset.actor = id
  const fig = el('g', {}, g)
  const paperSleeve = L.coat === '#ece6da'

  const farArm = paperSleeve ? limb(fig, 3.6) : solidLimb(limb(fig, 3.6), L.coat)
  const legs = [solidLimb(limb(fig, 4.2), '#2b2a2a'), solidLimb(limb(fig, 4.2), '#2b2a2a')]
  const shoes = [blot(fig), blot(fig)]
  const coat = paint(fig, L.coat)
  const seam = pen(fig, PEN * 0.6)
  const buttons = blot(fig)
  const belt = L.belt ? paint(fig, L.belt, PEN * 0.6) : null
  const neck = limb(fig, 3.0)
  const scarfTail = L.scarf ? paint(fig, L.scarf, PEN * 0.8) : null
  const head = el('ellipse', { rx: 3.7, ry: 4.7, fill: PAPER, stroke: 'currentColor', 'stroke-width': PEN }, fig)
  const hair = blot(fig)
  const tash = L.tash ? pen(fig, PEN * 0.9) : null
  const hatG = el('g', {}, fig)
  const hat = blot(hatG)
  const hatLine = pen(hatG, PEN * 0.5)
  const scarf = L.scarf ? paint(fig, L.scarf, PEN * 0.8) : null
  const cape = L.cape ? paint(fig, L.cape) : null
  const capeLine = L.cape ? pen(fig, PEN * 0.55) : null
  const nearArm = paperSleeve ? limb(fig, 3.6) : solidLimb(limb(fig, 3.6), L.coat)
  const handN = el('ellipse', { rx: 1.7, ry: 1.5, fill: PAPER, stroke: 'currentColor', 'stroke-width': PEN * 0.7 }, fig)
  const tubeG = el('g', {}, fig)
  const tube = shape(tubeG, PEN * 0.7)
  const liquid = el('path', { fill: '#b3412d', stroke: 'none' }, tubeG)

  const walk = gait({ kind: 'walk', period: 0.92 })
  const speed = walk.speed * sc
  const hand = { n: [spring(70, 12), spring(70, 12)], f: [spring(70, 12), spring(70, 12)] }
  const tail = spring(30, 4)
  let phase = (opts.random ?? Math.random)(), go = 0, started = false

  const st: Actor = {
    g, id, x: opts.x, dir: opts.dir ?? 1, pose: opts.pose ?? 'stand', target: null, after: null,
    jumpT: -9, tipT: -9, holding: false,
    walkTo(x, after) { if (Math.abs(x - st.x) < 1) { if (after) st.pose = after; return } st.target = x; st.after = after ?? null; st.dir = x > st.x ? 1 : -1; if (st.pose !== 'wave') st.pose = 'stand' },
    snapTo(x, after) { st.x = x; st.target = null; if (after) st.pose = after },
    jump(t) { st.jumpT = t },
    face(d) { st.dir = d },
    draw(t, dt, P, wind) {
      // locomotion: ease in, travel at exactly gait speed, ease out onto the mark
      let goT = 0
      if (st.target !== null) {
        const rem = Math.abs(st.target - st.x)
        goT = clamp(rem / (speed * 0.45), 0.25, 1)
        if (rem < 0.6) { st.x = st.target; st.target = null; goT = 0; if (st.after) st.pose = st.after }
      }
      go += (goT - go) * Math.min(1, dt * 6)
      if (go < 0.01 && st.target === null) go = 0
      phase += (dt / walk.period) * go
      if (st.target !== null) st.x += st.dir * speed * dt * go
      const ju = (t - st.jumpT) / 0.42
      const jy = ju >= 0 && ju < 1 ? -11 * Math.sin(Math.PI * ju) : 0
      g.setAttribute('transform', `translate(${f(st.x)} ${f(opts.y ?? 0)}) scale(${f(st.dir * sc)} ${f(sc)}) translate(-40 ${f(-120 + jy)})`)

      const p = walk.pose(phase, go)
      const b = p.bob
      p.feet.forEach((fo, i) => { legs[i].draw([p.hip, fo.knee, fo.ankle], [0.3, 0.8]); shoe(shoes[i], fo.ankle, fo.pitch) })
      fig.insertBefore(legs[p.front].g, coat); fig.insertBefore(shoes[p.front], coat)

      // coat drawn around the forward knee so the hem opens with the stride
      const kF = p.feet[p.front].knee, aF = p.feet[p.front].ankle
      const sh = [41, 41 + b], hemY = L.hem
      const fx = Math.max(kF[0] + 2.4, 46.6)
      coat.setAttribute('d', `M${f(sh[0] - 6)} ${f(sh[1] + 1)} Q${f(sh[0] - 1)} ${f(sh[1] - 2.4)} ${f(sh[0] + 5)} ${f(sh[1] + 1)} L${f(fx - 0.6)} ${f(70 + b)} Q${f(fx)} ${f(82 + b * 0.5)} ${f(Math.max(fx, aF[0] - 4))} ${hemY} L${f(L.back)} ${hemY + 1} L${f(33.2)} ${f(70 + b)}Z`)
      coat.setAttribute('fill', nightTint(L.coat, P))
      seam.setAttribute('d', `M${f(sh[0] + 2.6)} ${f(sh[1] + 4)} L${f(sh[0] + 3.8)} ${f(66 + b)} M${f(L.back + 3)} ${f(72 + b)} L${f(46.4)} ${f(72.6 + b)}`)
      buttons.setAttribute('d', [52, 58, 64].map((y) => `M${f(sh[0] + 5.4)} ${f(y + b)} a0.7 0.7 0 1 0 0.1 0`).join(' '))
      if (belt) {
        belt.setAttribute('d', `M${f(33.4)} ${f(67 + b)} L${f(fx - 0.4)} ${f(67 + b)} L${f(fx - 0.2)} ${f(70 + b)} L${f(33.2)} ${f(70 + b)}Z M${f(sh[0] - 5)} ${f(sh[1] + 2)} L${f(fx - 2)} ${f(67 + b)} L${f(fx - 3.4)} ${f(67 + b)} L${f(sh[0] - 6)} ${f(sh[1] + 3.4)}Z`)
        belt.setAttribute('fill', nightTint(L.belt as string, P))
      }
      neck.draw([[41.4, 41 + b], [41.8, 35.4 + b]], [0.2, 0.2])

      // head and hat
      const hc = [42.6, 31.2 + b]
      head.setAttribute('cx', f(hc[0])); head.setAttribute('cy', f(hc[1]))
      hair.setAttribute('d', `M${f(hc[0] - 3.8)} ${f(hc[1] - 1.5)} Q${f(hc[0] - 4.4)} ${f(hc[1] + 2.6)} ${f(hc[0] - 2)} ${f(hc[1] + 3.6)} L${f(hc[0] - 1.6)} ${f(hc[1] - 1)}Z`)
      if (tash) tash.setAttribute('d', `M${f(hc[0] + 1.6)} ${f(hc[1] + 2.2)} q1.6 0.9 3.2 0`)
      const tu = (t - st.tipT) / 1.6, tip = tu > 0 && tu < 1 ? (tu < 0.25 ? ease(tu / 0.25) : tu < 0.7 ? 1 : 1 - ease((tu - 0.7) / 0.3)) : 0
      hatG.setAttribute('transform', `translate(0 ${f(-tip * 5)}) rotate(${f(-tip * 10)} ${f(hc[0])} ${f(hc[1] - 4)})`)
      const [hx, hy] = hc
      if (L.hat === 'bowler') {
        hat.setAttribute('d', `M${f(hx - 6.4)} ${f(hy - 3.6)} L${f(hx + 6.6)} ${f(hy - 3.6)} Q${f(hx + 4.4)} ${f(hy - 5)} ${f(hx + 4)} ${f(hy - 8)} Q${f(hx)} ${f(hy - 11)} ${f(hx - 3.8)} ${f(hy - 8)} Q${f(hx - 4.2)} ${f(hy - 5)} ${f(hx - 6.4)} ${f(hy - 3.6)}Z`)
        hatLine.setAttribute('d', '')
      } else if (L.hat === 'deer') {
        hat.setAttribute('d', `M${f(hx - 8.6)} ${f(hy - 2.6)} Q${f(hx - 5.2)} ${f(hy - 4.4)} ${f(hx - 4.4)} ${f(hy - 6.4)} Q${f(hx - 3.4)} ${f(hy - 10.6)} ${f(hx + 0.6)} ${f(hy - 10.4)} Q${f(hx + 4.6)} ${f(hy - 10.2)} ${f(hx + 4.8)} ${f(hy - 5.8)} Q${f(hx + 6.8)} ${f(hy - 4.6)} ${f(hx + 9.2)} ${f(hy - 3.2)} Q${f(hx + 3)} ${f(hy - 2.4)} ${f(hx - 1)} ${f(hy - 3.2)} Q${f(hx - 5)} ${f(hy - 2.2)} ${f(hx - 8.6)} ${f(hy - 2.6)}Z`)
        hatLine.setAttribute('d', `M${f(hx - 2.4)} ${f(hy - 4.4)} L${f(hx - 2.8)} ${f(hy + 0.6)} M${f(hx + 0.6)} ${f(hy - 10.4)} l0 -1.4`)
        hatLine.setAttribute('stroke', '#efe6cf')
      } else if (L.hat === 'helmet') {
        // 둥근 군용 헬멧 — 앞뒤 챙 · 꼭지 · 띠
        hat.setAttribute('d', `M${f(hx - 8)} ${f(hy - 1.4)} Q${f(hx - 6)} ${f(hy - 3.6)} ${f(hx - 4.6)} ${f(hy - 4.4)} Q${f(hx - 4.4)} ${f(hy - 11)} ${f(hx + 0.6)} ${f(hy - 11.4)} Q${f(hx + 5.6)} ${f(hy - 11)} ${f(hx + 5.4)} ${f(hy - 4.4)} Q${f(hx + 7.4)} ${f(hy - 3.8)} ${f(hx + 8.6)} ${f(hy - 2.4)} Q${f(hx)} ${f(hy - 4.2)} ${f(hx - 8)} ${f(hy - 1.4)}Z M${f(hx - 0.6)} ${f(hy - 11.2)} l0.6 -1.8 l0.6 1.8Z`)
        hatLine.setAttribute('d', `M${f(hx - 4.4)} ${f(hy - 6)} Q${f(hx + 0.6)} ${f(hy - 7)} ${f(hx + 5.2)} ${f(hy - 6)}`)
        hatLine.setAttribute('stroke', '#efe6cf')
      } else if (L.hat === 'none') {
        hat.setAttribute('d', `M${f(hx - 3.6)} ${f(hy - 2.4)} Q${f(hx - 3)} ${f(hy - 5.6)} ${f(hx + 0.6)} ${f(hy - 5.4)} Q${f(hx + 3.8)} ${f(hy - 5)} ${f(hx + 3.6)} ${f(hy - 2.6)} Q${f(hx)} ${f(hy - 3.8)} ${f(hx - 3.6)} ${f(hy - 2.4)}Z`)
        hatLine.setAttribute('d', '')
      } else {
        hat.setAttribute('d', `M${f(hx - 4.6)} ${f(hy - 3.4)} Q${f(hx - 5)} ${f(hy - 9.6)} ${f(hx + 1.4)} ${f(hy - 9.4)} Q${f(hx + 5.4)} ${f(hy - 8.6)} ${f(hx + 5.6)} ${f(hy - 5.2)} L${f(hx + 9)} ${f(hy - 3.8)} Q${f(hx + 5)} ${f(hy - 2.8)} ${f(hx - 4.6)} ${f(hy - 3.4)}Z`)
        hatLine.setAttribute('d', '')
      }
      if (scarf && scarfTail && L.scarf) {
        scarf.setAttribute('d', `M${f(hx - 4.6)} ${f(hy + 4.6)} Q${f(hx)} ${f(hy + 8.4)} ${f(hx + 4)} ${f(hy + 4.8)} L${f(hx + 4.4)} ${f(hy + 7.6)} Q${f(hx)} ${f(hy + 11)} ${f(hx - 4.8)} ${f(hy + 7.4)}Z`)
        scarf.setAttribute('fill', nightTint(L.scarf, P))
        const flow = tail.step(-5 - speed * 0.06 * go - wind * 4 + Math.sin(t * 7) * 0.6, dt)
        scarfTail.setAttribute('d', `M${f(hx - 3.6)} ${f(hy + 6)} Q${f(hx - 6 + flow * 0.4)} ${f(hy + 9)} ${f(hx - 4 + flow)} ${f(hy + 16 + flow * 0.2)} L${f(hx - 1 + flow * 0.9)} ${f(hy + 16.6 + flow * 0.2)} Q${f(hx - 3 + flow * 0.3)} ${f(hy + 10)} ${f(hx - 0.8)} ${f(hy + 7.4)}Z`)
        scarfTail.setAttribute('fill', nightTint(L.scarf, P))
      }
      if (cape && capeLine && L.cape) {
        cape.setAttribute('d', `M${f(sh[0] - 7)} ${f(sh[1] + 0.6)} Q${f(sh[0] - 1)} ${f(sh[1] - 2.6)} ${f(sh[0] + 6)} ${f(sh[1] + 0.8)} Q${f(sh[0] + 10)} ${f(sh[1] + 9)} ${f(sh[0] + 10.4)} ${f(sh[1] + 19)} Q${f(sh[0])} ${f(sh[1] + 21.4)} ${f(sh[0] - 10.6)} ${f(sh[1] + 19.6)} Q${f(sh[0] - 10.2)} ${f(sh[1] + 8)} ${f(sh[0] - 7)} ${f(sh[1] + 0.6)}Z`)
        cape.setAttribute('fill', nightTint(L.cape, P))
        capeLine.setAttribute('d', `M${f(sh[0] + 2)} ${f(sh[1] + 3)} Q${f(sh[0] + 3)} ${f(sh[1] + 12)} ${f(sh[0] + 2.6)} ${f(sh[1] + 20)}`)
      }

      // arms: hands chase a target through springs (swing while walking, key poses otherwise)
      const shF = [sh[0] - 1, sh[1] + 2], shN = [sh[0] + 1.6, sh[1] + 2.4]
      const legSwing = (p.feet[0].ankle[0] - 40) / (walk.stride / 2)
      let tn: number[], tf: number[]
      const ps = POSES[st.pose] || POSES.stand
      if (st.pose === 'stand' || st.pose === 'pocket' || st.pose === 'hurt') {
        const aN = legSwing * 15 * go * RAD, aF = -legSwing * 17 * go * RAD
        tn = go > 0.05 && st.pose !== 'hurt' ? [Math.sin(aN) * 31 + 2, Math.cos(aN) * 31] : ps.n
        tf = go > 0.05 ? [Math.sin(aF) * 31 - 2, Math.cos(aF) * 31] : ps.f
      } else { tn = ps.n.slice(); tf = ps.f.slice() }
      if (st.pose === 'wave') tn = [tn[0] + 3 * Math.sin(t * 9), tn[1] + Math.abs(Math.cos(t * 9))]
      if (st.pose === 'talk') tn = [tn[0] + 1.5 * Math.sin(t * 4.3), tn[1] - 2 * Math.abs(Math.sin(t * 3.1))]
      if (tip > 0) tn = [hc[0] - shN[0] + 3, hc[1] - shN[1] - 6 - tip * 5]
      if (!started) { hand.n[0].x = tn[0]; hand.n[1].x = tn[1]; hand.f[0].x = tf[0]; hand.f[1].x = tf[1]; started = true }
      const HN = [shN[0] + hand.n[0].step(tn[0], dt), shN[1] + hand.n[1].step(tn[1], dt)]
      const HF = [shF[0] + hand.f[0].step(tf[0], dt), shF[1] + hand.f[1].step(tf[1], dt)]
      farArm.draw([shF, lowElbow(shF, HF, 17, 16), HF], [0.2, 0.5])
      nearArm.draw([shN, lowElbow(shN, HN, 17, 16), HN], [0.2, 0.4])
      handN.setAttribute('cx', f(HN[0])); handN.setAttribute('cy', f(HN[1]))
      tubeG.style.display = st.holding ? '' : 'none'
      if (st.holding) {
        tube.setAttribute('d', `M${f(HN[0] - 1.2)} ${f(HN[1] - 11)} L${f(HN[0] - 1.2)} ${f(HN[1] + 1)} Q${f(HN[0])} ${f(HN[1] + 2.6)} ${f(HN[0] + 1.2)} ${f(HN[1] + 1)} L${f(HN[0] + 1.2)} ${f(HN[1] - 11)}`)
        liquid.setAttribute('d', `M${f(HN[0] - 1)} ${f(HN[1] - 4)} L${f(HN[0] - 1)} ${f(HN[1] + 0.8)} Q${f(HN[0])} ${f(HN[1] + 2.2)} ${f(HN[0] + 1)} ${f(HN[1] + 0.8)} L${f(HN[0] + 1)} ${f(HN[1] - 4)}Z`)
      }
    },
  }
  return st
}

// ───────────────────────────────────────────────────────────── 말 · 마차 (Vocaflow 추가)
// 장면 좌표에서 직접 그린다: 발굽 y = 0, 오른쪽(+x)을 본다. 걸음은 대각 두 쌍이 번갈아 딛는 평보.
// 딛는 발굽은 땅에서 이동 속도만큼 뒤로 미끄러져 제자리에 서 있다(gait.ts 규칙 1과 같은 원리).

const HORSE_COAT = '#8a6a4a'
const CAB_BODY = '#2b2f3a'

export function createHorse(parent: Element, id: HorseId, opts: { x: number; dir?: 1 | -1; y?: number; holding?: boolean }): Actor {
  const cab = id === 'hansom'
  const g = el('g', {}, parent)
  g.dataset.actor = id
  const body = el('g', {}, g)
  // 마차는 말 뒤(−x)에 — 바퀴 · 상자 · 마부를 먼저 깐다
  const wheelG = cab ? el('g', {}, body) : null
  const wheelRim = wheelG ? el('circle', { r: 46, fill: 'none', stroke: 'currentColor', 'stroke-width': PEN * 2.2 }, wheelG) : null
  const wheelInner = wheelG ? el('circle', { r: 41, fill: 'none', stroke: 'currentColor', 'stroke-width': PEN * 0.6 }, wheelG) : null
  const spokes = wheelG ? pen(wheelG, PEN * 0.8) : null
  const hub = wheelG ? el('circle', { r: 4, fill: 'currentColor' }, wheelG) : null
  const box = cab ? paint(body, CAB_BODY) : null
  const boxWin = cab ? shape(body, PEN * 0.7) : null
  const passengers = cab ? blot(body) : null
  const driver = cab ? blot(body) : null
  const shafts = cab ? pen(body, PEN * 1.1) : null
  const farLegs = [limb(body, 5.4), limb(body, 5.4)]
  const farHooves = [blot(body), blot(body)]
  const tail = paint(body, '#3a2a1e', PEN * 0.8)
  const torso = paint(body, HORSE_COAT)
  const pack = !cab ? paint(body, '#9b8a62', PEN * 0.9) : null
  const rider = !cab ? paint(body, '#9b8a62', PEN * 0.9) : null
  const riderHead = !cab ? el('ellipse', { rx: 4.2, ry: 5.2, fill: PAPER, stroke: 'currentColor', 'stroke-width': PEN }, body) : null
  const neck = paint(body, HORSE_COAT)
  const mane = blot(body)
  const eye = blot(body)
  const harness = pen(body, PEN * 0.7)
  const nearLegs = [limb(body, 5.8), limb(body, 5.8)]
  const nearHooves = [blot(body), blot(body)]
  nearLegs.forEach((l) => solidLimb(l, HORSE_COAT)); farLegs.forEach((l) => solidLimb(l, '#6e523a'))

  const speed = cab ? 150 : 70 // 장면 단위/초
  const stride = cab ? 26 : 18
  const tailSwing = pendulum(6, 1.4)
  let phase = 0, go = 0, roll = 0

  const st: Actor = {
    g, id, x: opts.x, dir: opts.dir ?? 1, pose: 'stand', target: null, after: null,
    jumpT: -9, tipT: -9, holding: opts.holding === true,
    walkTo(x) { if (Math.abs(x - st.x) < 1) return; st.target = x; st.dir = x > st.x ? 1 : -1 },
    snapTo(x) { st.x = x; st.target = null },
    jump() { /* 말은 뛰지 않는다 */ },
    face(d) { st.dir = d },
    draw(t, dt, P, wind) {
      let goT = 0
      if (st.target !== null) {
        const rem = Math.abs(st.target - st.x)
        goT = clamp(rem / (speed * 0.5), 0.2, 1)
        if (rem < 0.8) { st.x = st.target; st.target = null; goT = 0 }
      }
      go += (goT - go) * Math.min(1, dt * 4)
      if (go < 0.01 && st.target === null) go = 0
      const v = speed * go
      if (st.target !== null) st.x += st.dir * v * dt
      phase += (v * dt) / (stride * 2)
      roll += (v * dt) / 46
      g.setAttribute('transform', `translate(${f(st.x)} ${f(opts.y ?? 0)}) scale(${f(st.dir)} 1)`)

      const bob = -Math.abs(Math.sin(phase * Math.PI * 2)) * 2.2 * go
      // 다리: 대각 쌍(앞 가까운 + 뒤 먼) · (앞 먼 + 뒤 가까운)이 반 주기씩 엇갈린다
      const leg = (hipX: number, hipY: number, ph: number, front: boolean) => {
        const u = ((ph % 1) + 1) % 1
        const stance = u < 0.55
        const s = stance ? u / 0.55 : (u - 0.55) / 0.45
        const footX = stance ? hipX + stride / 2 - stride * s : hipX - stride / 2 + stride * (s * s * (3 - 2 * s))
        const lift = stance ? 0 : 9 * Math.sin(Math.PI * s)
        const fx = hipX + (footX - hipX) * go, fy = -lift * go
        const kneeX = (hipX + fx) / 2 + (front ? 2.4 : -3.6), kneeY = (hipY + fy) / 2 + 2
        return { pts: [[hipX, hipY], [kneeX, kneeY], [fx, fy - 4]] as Pt[], hoof: [fx, fy] as Pt }
      }
      const hipB = -64 + bob, hipF = -66 + bob
      const legsAt = [
        leg(-30, hipB, phase, false), leg(30, hipF, phase + 0.5, true), // 가까운 쌍
        leg(-36, hipB, phase + 0.5, false), leg(24, hipF, phase, true), // 먼 쌍
      ]
      const hoof = (n: SVGPathElement, p: Pt) => n.setAttribute('d', `M${f(p[0] - 3.4)} ${f(p[1] - 4.6)} L${f(p[0] + 3.4)} ${f(p[1] - 4.6)} L${f(p[0] + 4)} ${f(p[1])} L${f(p[0] - 4)} ${f(p[1])}Z`)
      farLegs[0].draw(legsAt[2].pts, [0.2, 0.2]); hoof(farHooves[0], legsAt[2].hoof)
      farLegs[1].draw(legsAt[3].pts, [0.2, 0.2]); hoof(farHooves[1], legsAt[3].hoof)
      nearLegs[0].draw(legsAt[0].pts, [0.2, 0.2]); hoof(nearHooves[0], legsAt[0].hoof)
      nearLegs[1].draw(legsAt[1].pts, [0.2, 0.2]); hoof(nearHooves[1], legsAt[1].hoof)

      const b = bob
      torso.setAttribute('d', `M${f(-44)} ${f(-70 + b)} Q${f(-48)} ${f(-90 + b)} ${f(-30)} ${f(-92 + b)} Q${f(0)} ${f(-88 + b)} ${f(30)} ${f(-94 + b)} Q${f(44)} ${f(-92 + b)} ${f(42)} ${f(-74 + b)} Q${f(40)} ${f(-60 + b)} ${f(28)} ${f(-60 + b)} Q${f(0)} ${f(-56 + b)} ${f(-30)} ${f(-60 + b)} Q${f(-42)} ${f(-60 + b)} ${f(-44)} ${f(-70 + b)}Z`)
      torso.setAttribute('fill', nightTint(HORSE_COAT, P))
      neck.setAttribute('d', `M${f(26)} ${f(-92 + b)} Q${f(40)} ${f(-112 + b)} ${f(52)} ${f(-126 + b)} Q${f(58)} ${f(-130 + b)} ${f(62)} ${f(-126 + b)} L${f(76)} ${f(-108 + b)} Q${f(78)} ${f(-102 + b)} ${f(72)} ${f(-102 + b)} L${f(60)} ${f(-108 + b)} Q${f(50)} ${f(-98 + b)} ${f(44)} ${f(-78 + b)}Z`)
      neck.setAttribute('fill', nightTint(HORSE_COAT, P))
      mane.setAttribute('d', `M${f(28)} ${f(-94 + b)} Q${f(40)} ${f(-114 + b)} ${f(52)} ${f(-128 + b)} L${f(50)} ${f(-122 + b)} Q${f(38)} ${f(-108 + b)} ${f(32)} ${f(-92 + b)}Z M${f(54)} ${f(-128 + b)} l2 -6 l3 5Z`)
      eye.setAttribute('d', `M${f(62)} ${f(-120 + b)} a1.2 1.2 0 1 0 0.1 0`)
      const sw = tailSwing.step(-go * 0.6 + Math.sin(t * 1.7) * 0.25 - wind * 0.2, dt)
      tail.setAttribute('d', `M${f(-44)} ${f(-84 + b)} Q${f(-56 + sw * 6)} ${f(-76 + b)} ${f(-54 + sw * 10)} ${f(-50 + b)} L${f(-49 + sw * 10)} ${f(-50 + b)} Q${f(-50 + sw * 5)} ${f(-74 + b)} ${f(-42)} ${f(-78 + b)}Z`)
      tail.setAttribute('fill', nightTint('#3a2a1e', P))
      harness.setAttribute('d', cab
        ? `M${f(24)} ${f(-90 + b)} Q${f(20)} ${f(-74 + b)} ${f(28)} ${f(-62 + b)} M${f(-34)} ${f(-90 + b)} L${f(-30)} ${f(-60 + b)} M${f(58)} ${f(-124 + b)} Q${f(44)} ${f(-100 + b)} ${f(-40)} ${f(-110 + b)}`
        : `M${f(24)} ${f(-90 + b)} Q${f(20)} ${f(-74 + b)} ${f(28)} ${f(-62 + b)} M${f(70)} ${f(-106 + b)} Q${f(88)} ${f(-90 + b)} ${f(96)} ${f(-74)}`)

      if (cab && wheelG && spokes && box && boxWin && passengers && driver && shafts && wheelRim && wheelInner && hub) {
        const wx = -118, wy = -46
        wheelG.setAttribute('transform', `translate(${wx} ${wy}) rotate(${f(roll * 57.3)})`)
        spokes.setAttribute('d', Array.from({ length: 12 }, (_, i) => { const a = (i / 12) * Math.PI * 2; return `M0 0L${f(Math.cos(a) * 41)} ${f(Math.sin(a) * 41)}` }).join(' '))
        void wheelRim; void wheelInner; void hub
        box.setAttribute('d', `M${f(-150)} ${f(-56 + b * 0.3)} L${f(-94)} ${f(-56 + b * 0.3)} Q${f(-84)} ${f(-90 + b * 0.3)} ${f(-92)} ${f(-130 + b * 0.3)} L${f(-150)} ${f(-138 + b * 0.3)} Q${f(-158)} ${f(-96 + b * 0.3)} ${f(-150)} ${f(-56 + b * 0.3)}Z`)
        box.setAttribute('fill', nightTint(CAB_BODY, P))
        boxWin.setAttribute('d', `M${f(-140)} ${f(-124 + b * 0.3)} L${f(-100)} ${f(-120 + b * 0.3)} Q${f(-96)} ${f(-104 + b * 0.3)} ${f(-98)} ${f(-96 + b * 0.3)} L${f(-140)} ${f(-96 + b * 0.3)}Z`)
        // 승객 — 창 안의 모자 둘(hold = 참일 때만)
        passengers.setAttribute('d', st.holding ? `M${f(-134)} ${f(-98 + b * 0.3)} q0 -10 6 -12 l0 -6 l9 0 l0 6 q6 2 6 12Z M${f(-116)} ${f(-98 + b * 0.3)} q0 -9 5 -11 q2 -6 8 -5 q4 1 4 5 q4 3 4 11Z` : '')
        // 마부 — 지붕 뒤 높은 자리
        driver.setAttribute('d', `M${f(-160)} ${f(-138 + b * 0.3)} q-2 -16 6 -20 q-4 -6 1 -10 q2 -6 8 -4 l-1 -8 l10 0 l-1 8 q4 3 1 9 q8 6 4 25Z M${f(-150)} ${f(-136 + b * 0.3)} L${f(-122)} ${f(-112 + b * 0.3)}`)
        shafts.setAttribute('d', `M${f(-94)} ${f(-60 + b * 0.3)} L${f(34)} ${f(-74 + b)} M${f(-96)} ${f(-66 + b * 0.3)} L${f(-118)} ${f(-46)}`)
      }
      if (!cab && pack && rider && riderHead) {
        pack.setAttribute('d', st.holding ? '' : `M${f(-26)} ${f(-90 + b)} Q${f(-20)} ${f(-108 + b)} ${f(0)} ${f(-108 + b)} Q${f(16)} ${f(-106 + b)} ${f(18)} ${f(-92 + b)} L${f(12)} ${f(-74 + b)} L${f(-20)} ${f(-74 + b)}Z`)
        pack.setAttribute('fill', nightTint('#9b8a62', P))
        // 태운 사람 — 등 위에 엎어진 몸(카키 상의) · 늘어진 머리
        rider.setAttribute('d', st.holding ? `M${f(-30)} ${f(-92 + b)} Q${f(-6)} ${f(-112 + b)} ${f(20)} ${f(-96 + b)} L${f(26)} ${f(-78 + b)} Q${f(4)} ${f(-90 + b)} ${f(-22)} ${f(-76 + b)}Z` : '')
        rider.setAttribute('fill', nightTint('#9b8a62', P))
        riderHead.setAttribute('cx', f(30)); riderHead.setAttribute('cy', f(-74 + b))
        riderHead.style.display = st.holding ? '' : 'none'
      }
    },
  }
  return st
}

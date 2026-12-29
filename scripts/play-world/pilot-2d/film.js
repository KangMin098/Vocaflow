// 섬 4 에 닿다 — 휘는 2D 판. window.seek(장) 으로 한 장씩 넘긴다
import { Application, Container, Sprite, Texture, Mesh, MeshGeometry, Shader, BlurFilter, GlProgram } from 'pixi.js'
import { build } from './bix-art.js'
import { buildWorld, rnd } from './world-art.js'
import { Bix, REST, Skin, clamp, mix, stats } from './rig.js'
const { sin, cos, PI, exp, abs, max, min, sqrt } = Math
export const T = 9.6, FPS = 30
// ── 열쇠 움직임: [때, 값, 들어오는 결] ──
const E = { io: (u) => u * u * u * (u * (6 * u - 15) + 10), s: (u) => u * u * (3 - 2 * u), o: (u) => 1 - (1 - u) ** 3, i: (u) => u * u * u, i2: (u) => u * u, o2: (u) => 1 - (1 - u) ** 2, lin: (u) => u, back: (u) => 1 + 2.4 * (u - 1) ** 3 + 1.4 * (u - 1) ** 2, hold: (u) => u < 1 ? 0 : 1 }
const K = (t, ...k) => { if (t <= k[0][0]) return k[0][1]; for (let i = 1; i < k.length; i++) if (t < k[i][0]) { const a = k[i - 1], b = k[i], u = E[b[2] || 'io']((t - a[0]) / (b[0] - a[0])); return a[1] + (b[1] - a[1]) * u } return k[k.length - 1][1] }
const K2 = (t, ...k) => [K(t, ...k.map(([a, b, , e]) => [a, b, e])), K(t, ...k.map(([a, , c, e]) => [a, c, e]))]
const ring = (t, t0, f, c, a = 1) => t < t0 ? 0 : a * exp(-c * (t - t0)) * sin(f * (t - t0)) // 넘쳤다 잦아든다
const pop = (t, t0, f = 13, c = 5.4) => t <= t0 ? 0 : 1 - exp(-c * (t - t0)) * cos(f * (t - t0)) * clamp(1 - (t - t0) * .3)
const bell = (t, a, w) => exp(-(((t - a) / w) ** 2))

// 뛰는 동안만 조금 빠르게: 떠 있는 때를 0.74 → 0.6초로
const warp = (t) => t < 3.8 ? t : t < 4.46 ? 3.8 + (t - 3.8) * .52 / .66 : t < 5.06 ? 4.32 + (t - 4.46) * .74 / .6 : t
const HOP = 4.32, LAND = 5.06, GY = 42
const boatX = (t) => K(t, [0, -800, 'lin'], [1.72, -214, 'o2'], [6, -222]) + ring(t, 1.7, 9, 3.2, 26)
const boatY = (t) => 7 * sin(3.1 * t) + 3 * sin(5.3 * t + 1) - 22 * bell(t, 4.24, .12) + ring(t, HOP + .02, 9, 2.6, 26)
const boatR = (t) => .032 * sin(2.6 * t + .6) + ring(t, 1.7, 8, 2.8, .1) + ring(t, HOP, 8, 2.4, -.085) - .03 * bell(t, 4.2, .18)

function pose(t) {
  const p = { ...REST, s: .58 }, sail = 1 - clamp((t - 1.5) / .5)
  // 자리: 배 위 → 곡선 뛰기 → 땅
  const bx = boatX(t), by = boatY(t), br = boatR(t), ox = 62, oy = 14, dx = bx + ox * cos(br) + oy * sin(br), dy = by + oy * cos(br) - ox * sin(br)
  const u = clamp((t - HOP) / (LAND - HOP)), jx = boatX(HOP) + ox, jy = boatY(HOP) + oy, inAir = t >= HOP && t < LAND
  if (t < HOP) { p.x = dx; p.y = -dy; p.rot = br * .7 } else { p.x = mix(jx, 352, u); p.y = -(mix(jy, GY, u) + 4 * 196 * u * (1 - u)); p.rot = inAir ? K(t, [HOP, .2], [4.44, .26, 'o'], [4.72, .02, 's'], [LAND, -.12, 's']) : 0 }
  const L = t - LAND
  // 누르고 늘이고
  p.sy = 1 + K(t, [1.98, 0], [2.1, -.09, 'o'], [2.27, .075, 'o'], [2.62, 0, 's'], [3.86, 0], [4.18, -.1, 's'], [HOP, .02, 'i'], [4.42, .2, 'o'], [4.7, -.07, 's'], [4.96, .13, 's'], [LAND, .1, 'lin'], [5.13, -.26, 'o'], [5.2, -.23, 's'], [5.44, .1, 's'], [5.62, -.055, 's'], [5.8, .018, 's'], [5.95, 0, 's'], [7.44, 0], [7.6, -.045, 's'], [7.8, .03, 'o'], [8.02, 0, 's'])
  p.sy += ring(t, 1.72, 15, 6, -.05); p.sx = 1 / sqrt(p.sy) ** 1.15
  p.hipY = K(t, [1.98, 0], [2.1, 22, 'o'], [2.28, -4, 'o'], [2.6, 0, 's'], [3.86, 0], [4.2, 66, 's'], [HOP, 40, 'i'], [4.42, -8, 'o'], [4.7, 4, 's'], [LAND, 0, 's'], [5.13, 66, 'o'], [5.21, 60, 's'], [5.45, -7, 's'], [5.64, 11, 's'], [5.86, 0, 's'], [7.42, 0], [7.6, 13, 's'], [7.8, -4, 'o'], [8.05, 0, 's']) + 6 * abs(sin(4 * t)) * sail
  // 기쁨에 몸이 튄다
  const glee = K(t, [2.95, 0], [3.1, 1, 's'], [3.62, 1], [3.84, 0, 's']); p.hipY += glee * (9 + 9 * cos(21 * (t - 3.05))); p.sy *= 1 - glee * .03 * cos(21 * (t - 3.05))
  p.hipX = K(t, [0, 6], [1.7, 6], [1.86, 20, 'o'], [2.1, -8, 's'], [2.5, 0, 's'], [3.9, 0], [4.2, -12, 's'], [HOP, 8, 'i'], [4.6, 0, 's'], [5.7, 0], [6.0, 12, 's'], [6.35, 12], [6.72, -13, 's'], [7.1, -13], [7.45, 0, 's'], [7.62, 9, 's'], [7.84, -9, 'o'], [8.1, -8, 's'], [9.6, -7]) + 5 * sin(2.6 * t) * sail
  p.lean = K(t, [0, .13], [1.68, .1], [1.84, .3, 'o'], [2.06, -.08, 's'], [2.3, -.09, 's'], [2.8, 0, 's'], [3.86, 0], [4.2, .34, 's'], [HOP, .26, 'i'], [4.42, -.04, 'o'], [4.75, .16, 's'], [LAND, -.02, 's'], [5.14, .24, 'o'], [5.38, -.06, 's'], [5.62, .02, 's'], [6.4, .0], [6.8, -.05, 's'], [7.4, 0, 's'], [7.6, .07, 's'], [7.82, -.07, 'o'], [8.1, -.05, 's']) + .02 * sin(2.6 * t) * sail
  p.bend = K(t, [0, .06], [1.7, .06], [1.88, .22, 'o'], [2.1, -.12, 's'], [2.28, -.16, 's'], [2.9, 0, 's'], [3.88, 0], [4.22, .26, 's'], [4.42, -.26, 'o'], [4.7, .26, 's'], [4.98, -.06, 's'], [5.16, .3, 'o'], [5.42, -.1, 's'], [5.7, 0, 's'], [6.0, .07, 's'], [6.4, .07], [6.8, -.08, 's'], [7.12, -.08], [7.5, .05, 's'], [7.62, .08, 's'], [7.86, -.1, 'o'], [8.15, -.06, 's'])
  p.byaw = K(t, [0, .45], [1.9, .45], [2.3, .3, 's'], [3.9, .4], [4.8, .4], [5.3, .12, 's'], [5.75, .1], [6.15, .34, 's'], [6.5, .34], [6.95, -.3, 's'], [7.15, -.3], [7.6, .06, 's'])
  // 숨
  p.breath = sin(2.5 * t) * .8 + K(t, [7, 0], [7.42, 1, 's'], [7.9, 0, 's'])
  // 고개: 눈이 먼저, 고개가 나중. 돌 때 아래로 휘어 지나간다
  p.yaw = K(t, [0, .46], [1.95, .46], [2.12, .5, 'o'], [2.35, .34, 's'], [3.8, .38, 's'], [4.2, .44], [4.8, .4], [5.12, .2, 's'], [5.62, .12, 's'], [5.7, .12], [6.0, .5, 'io'], [6.42, .47, 's'], [6.84, -.5, 'io'], [7.08, -.46, 's'], [7.44, .03, 'io'], [7.7, .06], [8.0, -.05, 's'], [9.6, -.02, 's'])
  p.pitch = K(t, [0, -.05], [1.76, .0], [1.88, .3, 'o'], [2.08, .16, 's'], [2.26, -.26, 'o'], [2.8, -.34, 's'], [3.05, -.2, 's'], [3.86, -.05, 's'], [4.18, .22, 's'], [HOP, .1], [4.45, -.3, 'o'], [4.86, .24, 's'], [5.0, .1, 's'], [5.16, .42, 'o'], [5.4, -.14, 's'], [5.66, .04, 's'], [5.85, .12, 's'], [6.06, -.24, 's'], [6.42, -.2], [6.62, .16, 's'], [6.86, -.03, 's'], [7.08, -.03], [7.25, .2, 's'], [7.5, -.05, 's'], [7.64, .14, 's'], [7.86, -.1, 'o'], [8.2, -.02, 's']) - glee * .1 * cos(21 * (t - 3.1))
  p.roll = K(t, [0, -.06], [1.7, -.04], [1.9, .1, 'o'], [2.2, -.06, 's'], [2.6, -.02], [3.1, .06, 's'], [3.6, -.05, 's'], [4.2, -.1, 's'], [4.45, .06, 's'], [5.14, .05, 's'], [5.7, 0, 's'], [6.0, .09, 's'], [6.42, .1], [6.84, -.1, 's'], [7.08, -.1], [7.46, .02, 's'], [7.62, .1, 's'], [7.9, -.15, 'o'], [8.3, -.11, 's'], [9.0, -.13, 's'], [9.6, -.11]) + .025 * sin(2.6 * t - .7) * sail
  p.hs = 1 + K(t, [1.98, 0], [2.12, -.07, 'o'], [2.3, .08, 'o'], [2.7, 0, 's'], [4.36, 0], [4.48, .06, 's'], [4.8, 0, 's'], [5.1, 0], [5.2, -.12, 'o'], [5.42, .07, 's'], [5.66, -.02, 's'], [5.85, 0, 's'], [7.5, 0], [7.66, -.035, 's'], [7.88, .035, 'o'], [8.2, 0, 's'])
  p.headY = K(t, [5.1, 0], [5.2, 12, 'o'], [5.42, -8, 's'], [5.7, 0, 's'])
  // 팔: 활 모양으로 휘어 간다
  p.aN = K2(t, [0, -70, 82], [1.7, -70, 82], [1.86, -120, 20, 'o'], [2.08, -44, 106, 's'], [2.3, -112, -8, 'o'], [2.62, -96, 26, 's'], [2.98, -52, 58, 's'], [3.7, -52, 58], [3.9, -40, 100, 's'], [4.22, -132, 44, 's'], [HOP, -104, 84, 'i'], [4.44, -96, 60, 'o'], [4.62, -128, -30, 's'], [4.8, -92, -104, 's'], [LAND, -128, -62, 's'], [5.16, -112, 78, 'o'], [5.38, -112, 32, 's'], [5.74, -46, 138, 's'], [6.2, -40, 142], [6.9, -52, 134, 's'], [7.4, -44, 138, 's'], [7.62, -36, 142, 's'], [7.9, -76, 104, 'o'], [8.2, -70, 92, 's'], [9.6, -70, 94])
  p.aF = K2(t, [0, 96, 58], [1.7, 100, 56], [1.86, 128, 12, 'o'], [2.08, 46, 106, 's'], [2.32, 116, -14, 'o'], [2.64, 98, 24, 's'], [2.98, 54, 56, 's'], [3.7, 54, 56], [3.9, 40, 100, 's'], [4.22, -28, 112, 's'], [HOP, 10, 110, 'i'], [4.46, 116, -92, 'o'], [4.68, 118, -78, 's'], [4.86, 138, -10, 's'], [LAND, 140, -36, 's'], [5.18, 118, 74, 'o'], [5.4, 116, 30, 's'], [5.76, 46, 138, 's'], [6.2, 46, 138], [6.9, 38, 142, 's'], [7.4, 42, 138, 's'], [7.62, 30, 146, 's'], [7.74, 112, 60, 'i2'], [7.9, 122, -108, 'o'], [8.06, 114, -96, 's'], [9.6, 114, -96])
  if (glee) { const q = glee * sin(21 * (t - 3)) * 9; p.aN[1] += q; p.aF[1] += q }
  const W0 = 7.86, wv = K(t, [7.84, 0], [8.0, 1, 's'], [8.8, .9], [9.25, .12, 's'], [9.6, .06]), w = sin(11.5 * (t - 7.86)); { const q = K(t, [7.74, 0], [7.92, 1, 's']), g = .52 + .5 * wv * sin(11.5 * (t - W0)), ex = 88 - 5 * w * wv, ey = -26 - 7 * abs(w) * wv; p.aF = [mix(p.aF[0], ex + 76 * sin(g), q), mix(p.aF[1], ey - 76 * cos(g), q)]; p.wq = q; p.hipX += 7 * wv * sin(11.5 * (t - W0) - .5); p.hipY += 5 * wv * (1 - cos(23 * (t - W0))) * .5; p.roll += .045 * wv * sin(11.5 * (t - W0) - 1.1); p.bend += .04 * wv * sin(11.5 * (t - W0) - .7); p.aN[0] -= 12 * wv * w; p.aN[1] -= 10 * wv * abs(w) } p.haF = K(t, [7.6, 0], [7.9, .1, 's']) + .34 * wv * sin(11.5 * (t - 7.86) - .85)
  for (const a of p.wq > .1 ? [p.aN] : [p.aN, p.aF]) { const d = Math.hypot(a[0], a[1]), m = glee > .5 ? 96 : 134; if (d < m) { const k = 1 + (m / d - 1) * .85; a[0] *= k; a[1] *= k } }
  p.bN = -1; p.bF = 1; if (t > 2.9 && t < 3.86) { p.bN = -1; p.bF = 1 }
  if (t > 7.7) p.bF = K(t, [7.7, 1], [7.88, -1, 's'])
  p.hN = t > 2.94 && t < 3.86 ? 'Fist' : (t > 1.76 && t < 2.94) || (t > 4.4 && t < 5.6) ? 'Open' : 'Rest'; p.hF = p.hN; if (t > 7.74) { p.hF = 'Open'; p.hN = 'Rest' }
  if (t < 1.76) p.hF = 'Rest'
  // 다리
  if (inAir) { const k = K(t, [HOP, 0], [4.42, .12, 'o'], [4.68, 1, 's'], [4.98, .06, 's']), re = K(t, [4.7, 0], [5.02, 1, 's']); const st = K(t, [HOP, 0], [4.4, 1, 'o'], [4.62, 0, 's']); p.fN = [-44 - 34 * k - 26 * st, 22 * st - 34 * k, .75 * st + .62 * k - .28 * re, mix(.9, -.8, clamp((t - 4.5) / .3))]; p.fF = [44 + 46 * k - 34 * st + 6 * re, 14 * st - 84 * k, .8 * st - .1 * k - .3 * re, .86]; if (abs(p.fN[3]) < .3) p.fN[3] = .3 * (p.fN[3] < 0 ? -1 : 1) } else if (t < HOP) { p.fN = [-40, 0, 0, .9]; p.fF = [40, 0, 0, .86] } else { p.fN = [-50, 0, 0, -.8]; p.fF = [48, 0, 0, .86]; p.fN[2] = K(t, [LAND, .22], [5.12, 0, 'o'], [7.6, 0], [7.86, -.0]); p.fF[2] = K(t, [LAND, -.24], [5.12, 0, 'o']); const tp = K(t, [7.62, 0], [7.9, 1, 'o'], [9.6, .9]); p.fF[0] += 14 * tp; p.fF[1] = -3 * tp; p.fF[2] += .15 * tp + .05 * tp * sin(5.75 * (t - 7.86)) }
  p.kN = -1; p.kF = 1
  // 얼굴
  const bl = (a, w = .055) => 1 - bell(t, a, w) * 1.05
  p.open = K(t, [0, 1], [1.8, 1], [1.9, .25, 's'], [2.04, .05, 's'], [2.12, .05], [2.24, 1.22, 'o'], [2.7, 1.12], [3.0, 1, 's'], [3.95, 1], [4.2, .72, 's'], [4.44, 1.15, 'o'], [4.98, 1.1], [5.1, .04, 'o'], [5.24, .04], [5.42, 1.1, 'o'], [5.8, 1, 's'], [7.4, 1], [8.3, 1], [8.4, .05, 's'], [8.68, .05], [8.8, 1.04, 'o'], [9.6, 1]) * bl(.82) * bl(3.72) * bl(5.86) * bl(6.6, .07) * bl(7.26, .06)
  p.open = max(0, p.open)
  p.smile = K(t, [0, .25], [1.9, .2], [2.1, 0], [2.7, 0], [3.0, .5, 's'], [3.8, .5], [4.1, .15], [4.5, .35], [5.0, .1], [5.4, .2], [6.2, .3], [7.2, .2], [7.5, .55, 's'], [8.24, .6], [8.38, 1, 's'], [8.7, 1], [8.84, .45, 's'])
  p.iris = K(t, [0, 1], [2.1, 1], [2.24, .8, 'o'], [2.7, .86], [3.0, 1.08, 's'], [5.3, 1], [6.0, 1.06], [7.5, 1.1, 's'])
  p.lookX = K(t, [0, .55], [1.9, .5], [2.24, .8], [3.6, .7], [4.2, .8], [5.0, .3], [5.5, 0, 's'], [5.62, .95, 'o'], [6.3, .6], [6.4, -1, 'o'], [7.0, -.7], [7.12, .2, 'o'], [7.4, 0, 's'])
  p.lookY = K(t, [0, 0], [2.2, -.2], [2.7, -.75, 's'], [3.4, -.5], [4.2, .3], [4.5, -.2], [4.8, .7], [5.4, .2], [5.62, -.65, 'o'], [6.3, -.4], [6.5, .1], [7.2, .1], [7.5, 0])
  p.brow = K(t, [0, .1], [1.9, 0], [2.1, -.5, 'o'], [2.26, 1.1, 'o'], [2.9, .7], [3.8, .5], [4.18, -.4, 's'], [4.45, .8, 'o'], [5.1, -.5, 'o'], [5.44, .7, 'o'], [6.0, .75], [6.5, .3], [7.5, .55, 's'])
  p.browTilt = K(t, [3.8, 0], [4.18, .9, 's'], [4.4, 0, 'o'])
  p.mouth = K(t, [0, .42], [.7, .5], [1.3, .3], [1.8, .4], [1.92, .1, 'o'], [2.12, 0], [2.28, .8, 'o'], [2.86, .62], [3.04, .95, 's'], [3.7, .85], [4.0, .02, 's'], [4.34, .02], [4.48, 1, 'o'], [4.9, .7], [5.12, .04, 'o'], [5.3, .04], [5.48, .55, 'o'], [5.9, .5], [6.1, .72, 's'], [6.45, .4], [7.0, .35], [7.3, .15, 's'], [7.6, .3], [7.86, .95, 'o'], [8.6, .85], [9.2, .6, 's'], [9.6, .6])
  p.round = t > 2.14 && t < 2.92 ? 1 : 0; p.wide = K(t, [0, .3], [3, .3], [3.1, .8], [4, .2], [7.5, .3], [7.9, .85, 'o']); p.grin = 1 + .35 * p.smile
  p.ear = K(t, [0, -.3], [1.7, -.2], [2.06, -.5, 's'], [2.24, .9, 'o'], [2.8, .55, 's'], [4.1, -.35, 's'], [4.4, -.2], [5.3, .1], [5.62, .6, 'o'], [6.4, .35], [7.3, .2], [7.9, .5, 'o'], [8.4, .3], [8.95, .3], [9.02, .75, 'o'], [9.12, .3, 's'])
  p.flap = bell(t, 6.05, .1) + bell(t, 6.2, .08) * .8 + bell(t, 9.15, .08)
  return p
}
const cam = (t) => { const L = t - LAND, sh = L > 0 ? exp(-9 * L) * sin(46 * L) : 0; return { x: K(t, [0, -640], [1.75, -90, 's'], [2.6, 120, 's'], [4.1, 96, 's'], [4.75, 230, 's'], [5.4, 392, 's'], [6.6, 420, 's'], [8.2, 402, 's'], [9.6, 398, 's']) + 5 * sin(.9 * t), y: K(t, [0, 216], [1.7, 226, 's'], [2.6, 268, 's'], [4.2, 246, 's'], [4.7, 300, 's'], [5.2, 236, 's'], [6.4, 250, 's'], [8.3, 236, 's']) + 4 * sin(1.3 * t) + 9 * sh, z: K(t, [0, 250], [1.6, 150, 's'], [2.6, -120, 's'], [4.1, -40, 's'], [4.7, -20, 's'], [5.4, 130, 's'], [6.6, 170, 's'], [8.2, 300, 'io'], [9.6, 312, 's']), h: K(t, [0, 372], [2.6, 402, 's'], [5.2, 414, 's'], [8.2, 430, 's']), r: .008 * sin(1.1 * t) * (t < 5 ? 1 : .3) + .01 * sh } }

const WATER = `#version 300 es
precision highp float; in vec2 vP; out vec4 o; uniform vec4 uC; uniform vec4 uB; uniform float uT;
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
void main(){ float d=vP.y-uC.w; float z=1000.*uC.y/max(d,.8); float X=uC.x+(vP.x-640.)*z/1000.; float Z=z+uC.z; float fade=clamp(1.-z/9000.,0.,1.);
 vec2 q=vec2(X*.0062,Z*.0105); float w=n(q*1.+vec2(uT*.35,-uT*.5))*.55+n(q*2.3+vec2(-uT*.5,-uT*.7))*.3+n(q*5.1+vec2(uT*.8,uT*.3))*.15;
 float g=clamp(d/430.,0.,1.); vec3 c=mix(vec3(.62,.91,.90),vec3(.16,.72,.80),smoothstep(0.,.16,g)); c=mix(c,vec3(.07,.50,.72),smoothstep(.12,.6,g)); c=mix(c,vec3(.05,.35,.60),smoothstep(.55,1.,g));
 float a=smoothstep(.50,.515,w)*fade, b=smoothstep(.62,.63,w)*fade; c=mix(c,c*vec3(1.05,1.16,1.14)+vec3(.03,.07,.07),a*.8); c=mix(c,vec3(.66,.96,.95),b*.62);
 float dk=smoothstep(.36,.35,w)*fade; c=mix(c,c*vec3(.72,.82,.90),dk*.7);
 float sx=(vP.x-uB.z)/(150.+d*1.1); float sun=exp(-sx*sx); float sp=n(vec2(X*.045,Z*.03)+vec2(uT*1.9,-uT*1.1))*n(vec2(X*.021,Z*.05)-vec2(uT*1.3,uT*.6)); c=mix(c,vec3(1.,.98,.86),smoothstep(.43,.46,sp)*(.25+.75*sun)*clamp(d/14.,0.,1.)); c+=vec3(.20,.15,.05)*sun*(1.-g*.6);
 vec2 e=vec2((X-uB.x+(w-.5)*110.)/290.,(Z-930.+(w-.5)*160.)/190.); float r=smoothstep(1.05,.85,length(e)); c=mix(c,vec3(.05,.30,.46),r*.55);
 float isl=smoothstep(-60.,140.,X-uB.w+(w-.5)*150.)*smoothstep(2500.,1300.,Z)*step(1.,d); c=mix(c,vec3(.13,.55,.52),isl*uB.y*.55);
 c=mix(vec3(1.,.95,.82),c,smoothstep(0.,16.,d)*.6+.4); o=vec4(c,1.)*step(0.,d); }`
const VERT = `#version 300 es
in vec2 aPosition; out vec2 vP; uniform mat3 uProjectionMatrix; uniform mat3 uWorldTransformMatrix; uniform mat3 uTransformMatrix; void main(){ vP=aPosition; gl_Position=vec4((uProjectionMatrix*uWorldTransformMatrix*uTransformMatrix*vec3(aPosition,1.)).xy,0.,1.); }`

export async function start(opt = {}) {
  const app = new Application(); await app.init({ width: 1280, height: 800, background: '#6fc4f2', antialias: true, preserveDrawingBuffer: true, autoStart: false, preference: 'webgl' }); document.body.appendChild(app.canvas)
  const t0 = performance.now(), A = buildWorld(), BA = build(), bix = new Bix(BA), artMs = performance.now() - t0
  const TX = {}; for (const k in A) TX[k] = Texture.from({ resource: A[k].c, autoGenerateMipmaps: true, scaleMode: 'linear' }, true)
  const spr = (n, x = 0, y = 0, s = 1) => { const a = A[n], o = new Sprite(TX[n]); o.anchor.set(-a.x0 / (a.x1 - a.x0), -a.y0 / (a.y1 - a.y0)); const q = (a.x1 - a.x0) / a.c.width; o.base = q; o.scale.set(q * s); o.position.set(x, y); o.sz = (sx, sy = sx) => o.scale.set(q * sx, q * sy); return o }
  const root = new Container(), stage = app.stage; stage.addChild(root)
  const LY = (z) => { const c = new Container(); c.z = z; root.addChild(c); lays.push(c); return c }, lays = []
  const sky = spr('sky'); root.addChild(sky)
  const rays = spr('rays'); rays.blendMode = 'add'
  const clouds = [['cloudD', -900, .25, 1.1, .05], ['cloudC', 380, .3, 1, .06], ['cloudC', 1150, .27, .8, .06], ['cloudB', 760, .1, 1.05, .1], ['cloudA', -120, .06, .95, .13], ['cloudB', 1650, .05, 1.1, .13]].map(([n, x, y, s, k]) => { const o = spr(n); Object.assign(o, { X: x, Y: y, S: s, k }); root.addChild(o); return o }); root.addChild(rays)
  const isles = spr('isles'); root.addChild(isles)
  // 물
  const wsh = Shader.from({ gl: { vertex: VERT, fragment: WATER }, resources: { u: { uC: { value: new Float32Array(4), type: 'vec4<f32>' }, uB: { value: new Float32Array(4), type: 'vec4<f32>' }, uT: { value: 0, type: 'f32' } } } })
  const water = new Mesh({ geometry: new MeshGeometry({ positions: new Float32Array([-60, 200, 1340, 200, 1340, 860, -60, 860]), uvs: new Float32Array(8), indices: new Uint32Array([0, 1, 2, 0, 2, 3]) }), shader: wsh }); root.addChild(water)
  // 섬
  const far = new Container(); root.addChild(far); const blur = new BlurFilter({ strength: 0, quality: 3 }); 
  const FL = (z) => { const c = new Container(); c.z = z; far.addChild(c); lays.push(c); return c }
  const hB = FL(2150), hillB = spr('hillB', 1050, 0); hB.addChild(hillB)
  const mL = FL(1600), tower = new Container(); tower.position.set(1010, -262); const TW = new Skin(A.tower, 26); tower.addChild(TW.mesh); const bl = new Container(); bl.position.set(0, -352); tower.addChild(bl); const blades = [0, 1, 2, 3].map((i) => { const b = spr('blade'); b.rotation = i * PI / 2; bl.addChild(b); return b }); bl.addChild(spr('hub'))
  const hM = FL(1420), hillM = spr('hillM', 640, 0)
  const trees = [['treeB', 330, -208, .8, 2.3], ['treeA', 1010, -100, 1, 2.42], ['treeA', 1330, -190, 1.05, 2.5], ['treeC', 1150, -130, .8, 2.56], ['treeB', 220, -110, .95, 2.36], ['treeC', 430, -150, .62, 2.62]].map(([n, x, y, s, t]) => ({ sk: new Skin(A[n], 24), x, y, s, t }))
  mL.addChild(tower); hM.addChild(hillM); trees.forEach((q) => hM.addChild(q.sk.mesh));
  // 가까운 자리: 배 · 땅 · Bix
  const near = LY(1000), boatB = new Container(), boatF = new Container(), G = new Container()
  const foamG = [spr('foam', 60, 128, .7), spr('foam', 118, 250, .8)]
  const ground = spr('ground', 60, 0); G.addChild(ground)
  const r = rnd(77), tufts = []; for (let i = 0; i < 74; i++) { const y = i < 30 ? -44 + r() * 8 : -30 + r() * 230, x = 190 + r() * 1300; if (i >= 30 && y < 112 && y > -28 && x < 900) continue; tufts.push({ x, y, m: r() > .5 ? 1 : -1, s: (.34 + .42 * r()) * (1 + (y + 44) / 300), n: i % 4 === 3 ? 'fl' + (1 + i % 3) : 'tuft', ph: r() * 6 }) }
  tufts.push({ x: 236, y: 6, s: .7, n: 'fl1', ph: 1 }, { x: 212, y: 14, s: .62, n: 'tuft', ph: 2 }, { x: 560, y: 128, s: .95, n: 'fl3', ph: 3 }, { x: 604, y: 140, s: 1, n: 'tuft', ph: 4 }, { x: 160, y: 132, s: .9, n: 'fl2', ph: 5 }, { x: 128, y: 146, s: .9, n: 'tuft', ph: 0 }, { x: 760, y: 116, s: .85, n: 'fl1', ph: 2 }); tufts.sort((a, b) => a.y - b.y)
  tufts.forEach((q) => { q.sk = new Skin(A[q.n], 20); q.b = 0; q.v = 0 })
  near.addChild(boatB); const sail = new Skin(A.sail, 22), jib = new Skin(A.jib, 22), flag = new Skin(A.flag, 10)
  const hullIn = spr('hullIn'), mast = spr('mast', -84, -40); jib.mesh.position.set(-90, -44); sail.mesh.position.set(-78, -44); flag.mesh.position.set(-78, -492); boatB.addChild(hullIn, jib.mesh, sail.mesh, mast, flag.mesh)
  const hull = spr('hull'); boatF.addChild(hull); const foamB = [spr('foam', -30, 66, 1), spr('foam', 60, 72, .9)]; 
  const shade = spr('shade'); const back = tufts.filter((q) => q.y < 40), front = tufts.filter((q) => q.y >= 40)
  foamG.forEach((f) => near.addChild(f)); near.addChild(G); back.forEach((q) => G.addChild(q.sk.mesh)); G.addChild(shade)
  near.addChild(boatF); foamB.forEach((f) => near.addChild(f)); near.addChild(bix.view); const partL = new Container(); near.addChild(partL); const GF = new Container(); front.forEach((q) => GF.addChild(q.sk.mesh)); near.addChild(GF)
  // 앞을 스치는 흐린 풀
  const F1 = LY(560); for (const [x, s, m] of [[-820, .8, 1], [1010, .95, 1]]) { const o = spr('fore', x, 128, s); o.sz(s * m, s); o.X0 = x; F1.addChild(o) }
  // 빛 알갱이 · 꽃잎
  const air = new Container(); stage.addChild(air); const motes = []; for (let i = 0; i < 40; i++) { const p = i < 12, o = spr(p ? 'petal' : i % 3 ? 'glow' : 'bokeh'); if (!p) o.blendMode = 'add'; air.addChild(o); motes.push({ o, p, x: r() * 1500, y: r() * 900, z: .5 + 1.2 * r(), ph: r() * 6.28, s: r() }) }
  const leak = spr('leak'), vig = spr('vig'); leak.scale.set(2); vig.scale.set(2); leak.blendMode = 'screen'; vig.blendMode = 'multiply'; stage.addChild(leak, vig)
  const puffs = []; const puff = (n, x, y, vx, vy, s, life, g = 0) => { const o = spr(n, x, y, .01); partL.addChild(o); puffs.push({ o, x, y, vx, vy, s, life, t: 0, g, r: (r() - .5) * 4 }) }
  let frame = -1, cpu = 0, cpuN = 0
  function step(i, draw = true) {
    const t = warp(i / FPS), dt = 1 / FPS, C = cam(t), wind = 30 + 26 * sin(1.7 * t) + 80 * bell(t, 5.95, .35) + 60 * bell(t, 8.6, .5)
    root.pivot.set(640, 400); root.position.set(640, 400); root.rotation = C.r
    const hy = C.h
    sky.position.set(-200 - C.x * .03, hy - 640); sky.scale.set(1)
    const sunX = -200 - C.x * .03 + 300, sunY = hy - 640 + 130; rays.position.set(sunX, sunY); rays.rotation = t * .035; rays.alpha = .62 + .1 * sin(1.3 * t); rays.sz(1.25)
    clouds.forEach((o) => { o.position.set(o.X - C.x * o.k + 9 * t * o.k * 10, hy - o.Y * 640 - 6); o.sz(o.S * (1 + (C.z + 100) * o.k * .0004)) })
    isles.position.set(500 - C.x * .16, hy + 3); isles.sz(.8)
    lays.forEach((l) => { const s = 1000 / (l.z - C.z); l.scale.set(s); l.position.set(640 - C.x * s, hy + C.y * s) })
    const isl = clamp(pop(t, 1.98, 11, 5), 0, 1.3)
    const u = wsh.resources.u.uniforms; u.uC[0] = C.x; u.uC[1] = C.y; u.uC[2] = C.z; u.uC[3] = hy; u.uB[0] = boatX(t); u.uB[1] = clamp(isl); u.uB[2] = sunX; u.uB[3] = 200; u.uT = t; wsh.resources.u.update()
    // 섬이 솟는다: 뒤 → 가운데 → 나무 → 풍차, 하나씩 넘쳤다 돌아온다
    const a = pop(t, 1.96, 10, 4.6), b = pop(t, 2.1, 11.5, 5); hillB.visible = a > 0; hillB.sz(1 + .1 * (1 - a), max(.001, a)); hillM.visible = b > 0; hillM.sz(1 + .12 * (1 - b), max(.001, b)); 
    const hAt = (y) => y * b
    trees.forEach((q, i) => { const k = pop(t, q.t, 15, 5.4), sw = .035 * sin(1.6 * t + i) + wind * .00035 + ring(t, q.t + .1, 14, 4, .2); q.sk.mesh.visible = k > 0; const s = q.s, X = q.x, Y = hAt(q.y) + 6; q.sk.bend((x, y, o) => { const h = max(0, -y) / 200; o[0] = X + s * (x * (1 + .4 * (1 - k)) + sw * 200 * h * h + 3 * sin(2.6 * t + x * .04 + y * .03) * h); o[1] = Y + s * y * k }) })
    const tk = pop(t, 2.5, 13, 4.4); tower.visible = tk > 0; tower.position.y = -262 * mix(1, b, .8) + 8; const sq = 1 / sqrt(max(.25, tk)), tb = ring(t, 2.62, 12, 3.6, .16); TW.bend((x, y, o) => { const h = max(0, -y) / 400; o[0] = x * mix(sq, 1, h * .2) + tb * 120 * h * h; o[1] = y * tk }); bl.position.set(tb * 90, -352 * tk)
    const bk = pop(t, 2.54, 11, 4.2); bl.scale.set(max(.001, bk)); tower.scale.set(.86); const st = max(0, t - 2.9); bl.rotation = .4 + 1.5 * (st < .8 ? st * st / 1.6 : st - .4) + ring(t, 2.8, 8, 3, -.35)
    const focus = K(t, [0, 0], [4.9, 0], [6.9, .25], [8.2, 1, 's']); blur.strength = 3.2 * focus; far.filters = focus > .01 ? [blur] : null
    // 배
    const bx = boatX(t), by = -boatY(t), br = -boatR(t) * -1; for (const c of [boatB, boatF]) { c.position.set(bx, by); c.rotation = br }
    const bil = K(t, [0, 1.1], [1.6, .9], [2.1, .2, 's'], [9, .32]); sail.bend((x, y, o) => { const e = clamp((x) / 230), v = clamp((y + 440) / 350), m = sin(PI * clamp(e * .9 + .06)) * sin(PI * clamp(v * .9 + .08)); o[0] = x + m * 46 * bil + 5 * sin(5 * t - x * .03 + y * .01) * e; o[1] = y - m * 16 * bil + 5 * sin(5.6 * t - x * .035) * e * v })
    jib.bend((x, y, o) => { const e = clamp(-x / 160), v = clamp((y + 424) / 330), m = sin(PI * clamp(e * .9 + .06)) * sin(PI * clamp(v * .9 + .08)); o[0] = x + m * 30 * bil + 4 * sin(5 * t + x * .03) * e; o[1] = y - m * 10 * bil + 4 * sin(5.2 * t + x * .04) * e * v })
    const fw = clamp(sail0(t) + wind / 160, .3, 1), fd = t < 1.7 ? -1 : 1; flag.bend((x, y, o) => { const e = x / 96; o[0] = -x * (.92) + 0; o[1] = y * (1 - .1 * e) + 13 * e * sin(9.5 * t - x * .062) * fw + 10 * e * (1 - fw) })
    foamB[0].position.set(bx - 60 + 8 * sin(4 * t), 66 + 3 * sin(5 * t)); foamB[1].position.set(bx + 70 - 8 * sin(3.3 * t), 72 + 3 * cos(4 * t)); foamB.forEach((f, i) => { f.sz(1 - i * .16, 1 + .25 * sin(4 * t + i)); f.alpha = .92 })
    foamG.forEach((f, i) => { f.position.x = [30, 96][i] + 7 * sin(1.8 * t + i); f.sz(.52 + .03 * sin(1.8 * t + i), 1.1) })
    // Bix
    const p = pose(t); const c0 = performance.now()
    const inBoat = t < HOP + .16; if (inBoat !== bix.inB) { bix.inB = inBoat; near.setChildIndex(bix.view, 0); near.setChildIndex(bix.view, inBoat ? near.getChildIndex(boatB) + 1 : near.getChildIndex(partL) - 1) }
    const rel = (boatX(t + .01) - boatX(t - .01)) / .02; bix.update(p, dt, [-(rel * .9) * 1.6 + (t < 1.7 ? 160 * sin(17 * t) : 0) + wind * 4.5 + 60 * sin(9 * t), -60 + 90 * sin(11 * t) * (t < 1.8 ? 1 : .25)])
    cpu += performance.now() - c0; cpuN++
    const h = clamp((-p.y - GY) / 230); shade.visible = t > HOP + .2; shade.position.set(p.x + 16 - h * 30, -GY + 10); shade.sz((1.02 - .45 * h) * (1 + .15 * bell(t, 5.14, .08)), 1.1 - .4 * h); shade.alpha = .95 - .6 * h
    // 풀: 바람과 착지의 물결
    tufts.forEach((q, i) => { const d = q.x - 352, D = abs(d) + abs(q.y + 42) * 1.5, tt = t - LAND - D / 1500; if (tt >= 0 && tt < dt) q.v += Math.sign(d || 1) * 13 * exp(-D / 380); const tg = .1 * sin(2.1 * t + q.x * .008 + q.ph * .3) + wind * .0016; for (let k = 0; k < 4; k++) { q.v += ((tg - q.b) * 190 - q.v * 7) * dt / 4; q.b += q.v * dt / 4 } const s = q.s * K(t, [0, 1]); q.sk.bend((x, y, o) => { const h = max(0, -y) / 80, a = q.b * h * 1.3; o[0] = q.x + s * (x * (q.m || 1) + sin(a) * 80 * h); o[1] = q.y + s * (y * cos(a * .8)) }) })
    F1.children.forEach((o, i) => { o.skew.x = -.05 * sin(1.8 * t + i) - wind * .0008 })
    F1.alpha = 1
    // 알갱이
    if (t < 1.9 || (t > HOP && t < HOP + .25)) for (let k = 0; k < (t < 1.8 ? 2 : 3); k++) { const v = rel; puff('puff', bx + (k ? -250 : 246) + r() * 20, 40 + r() * 18, (k ? -60 : 70) + v * .35 + 60 * r(), -90 - 170 * r(), .24 + .3 * r(), .5 + .3 * r(), 620) }
    if (abs(t - 1.734) < .5 / FPS) for (let k = 0; k < 20; k++) puff('puff', bx + 262 + r() * 40, 30 + r() * 20, -160 + 420 * r(), -190 - 330 * r(), .35 + .5 * r(), .55 + .4 * r(), 900)
    if (t >= LAND && t < LAND + dt) for (let k = 0; k < 18; k++) { const s = k % 2 ? 1 : -1; puff('dust', 352 + s * (40 + 26 * r()), -GY + 12 + 10 * r(), s * (140 + 330 * r()), -40 - 110 * r(), .4 + .55 * r(), .42 + .36 * r(), 60) }
    if (t >= LAND && t < LAND + dt) for (let k = 0; k < 14; k++) { const s = r() * 2 - 1; puff('petal', 352 + s * 90, -GY + 6, s * 300, -260 - 260 * r(), .8 + .6 * r(), 1.2 + .8 * r(), 420) }
    for (let k = puffs.length - 1; k >= 0; k--) { const q = puffs[k]; q.t += dt; const u = q.t / q.life; if (u >= 1) { q.o.destroy(); puffs.splice(k, 1); continue } const dr = exp(-3.2 * dt); q.vx *= dr; q.vy = q.vy * (q.g > 500 ? 1 : dr) + q.g * dt; q.x += q.vx * dt; q.y += q.vy * dt; const s = q.s * (u < .22 ? E.o(u / .22) : 1 - E.i2((u - .22) / .78)); q.o.position.set(q.x, q.y); q.o.sz(max(.01, s)); q.o.rotation += q.r * dt }
    motes.forEach((m) => { const s = m.z, X = ((m.x + t * (46 + wind * .5) * s - C.x * .55 * s) % 1500 + 1500) % 1500 - 110, Y = ((m.y + t * (m.p ? 38 : -14) * s + 22 * sin(1.6 * t + m.ph)) % 920 + 920) % 920 - 60; m.o.position.set(X, Y); if (m.p) { m.o.sz(.5 + .55 * s, (.5 + .55 * s) * (.35 + .65 * abs(sin(3 * t + m.ph)))); m.o.rotation = 1.4 * sin(1.8 * t + m.ph); m.o.alpha = clamp((t - 2.1) * 1.5) } else { m.o.sz((m.s * .5 + .16) * (m.o.texture === TX.bokeh ? .9 : .5)); m.o.alpha = (.25 + .3 * m.s) * (.6 + .4 * sin(2.4 * t + m.ph)) } })
    if (draw) app.render()
  }
  const sail0 = (t) => 1 - clamp((t - 1.5) / .6)
  // 앞서 흐르던 바람을 만들어 두고 0장부터
  for (let i = -12; i < 0; i++) step(i, false)
  window.seek = (n, draw = true) => { while (frame < n) { frame++; step(frame, draw && frame === n) } return true }
  const mb = (o) => Math.round(Object.values(o).reduce((s, l) => s + l.c.width * l.c.height * 4 * 1.33, 0) / 1e5) / 10
  window.info = () => ({ worldMB: mb(A), bixMB: mb(BA), verts: stats.verts, artMs, cpu: cpu / cpuN })
  window.perf = (n) => { const a = performance.now(); for (let i = 0; i < n; i++) step(200 + i % 60, false); return (performance.now() - a) / n }
  window.ready = 1
}
start().catch((e) => { window.err = String(e.stack); console.error(window.err) })

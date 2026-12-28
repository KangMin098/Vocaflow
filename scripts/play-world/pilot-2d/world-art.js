// 배경 그림: 여름 바다, 뭉게구름, 풀 언덕, 풍차, 배. 전부 코드로 그린다
import { cv, sp, ell, cap, lg, rg, part, F, L, brush, LINE } from './draw.js'
export const rnd = (s) => () => { s |= 0; s = s + 0x6d2b79f5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 }
const { sin, cos, PI, max, min } = Math
export const W = {}
const add = (n, x0, y0, x1, y1, draw, s = 1, blur = 0) => { let c = cv((x1 - x0) * s, (y1 - y0) * s), g = c.getContext('2d', { willReadFrequently: true }); g.scale(s, s); g.translate(-x0, -y0); draw(g); if (blur) { const d = cv(c.width, c.height), h = d.getContext('2d', { willReadFrequently: true }); h.filter = `blur(${blur * s}px)`; h.drawImage(c, 0, 0); c = d } W[n] = { c, x0, y0, x1, y1 } }
// 뭉게구름: 같은 동그라미를 해 쪽으로 밀며 세 단계
function cloud(c, w, h, seed, col) {
  const r = rnd(seed), cs = []; for (let i = 0; i < 46; i++) { const u = r() * 2 - 1, top = h * (.95 - .75 * Math.abs(u) ** 1.7), v = r() ** .8; cs.push([u * w * .42, -v * top, h * (.13 + .15 * r()) * (1.15 - .5 * Math.abs(u))]) } for (let i = 0; i < 14; i++) cs.push([(i / 13 * 2 - 1) * w * .43, -h * .05, h * .12])
  cs.sort((a, b) => a[1] - b[1]); const U = new Path2D(); cs.forEach(([x, y, q]) => U.addPath(ell(x, y, q, q)))
  c.fillStyle = col[0]; c.fill(U); c.save(); c.clip(U)
  for (const [k, sh, a] of [[1, .16, .94], [2, .34, .78], [3, .5, .56]]) { { c.filter = k > 1 ? `blur(${h * (k === 2 ? .012 : .03)}px)` : 'none' } cs.forEach(([x, y, q], i) => { const lift = k === 3 && y > -h * .3; if (lift) return; c.fillStyle = col[k]; c.fill(ell(x - q * sh * .8, y - q * sh, q * a, q * a)) }) }
  c.filter = 'none'; c.restore(); c.globalCompositeOperation = 'destination-out'; c.fillStyle = lg(c, 0, -h * .3, 0, h * .1, 'rgba(0,0,0,0)', [.55, 'rgba(0,0,0,.35)'], 'rgba(0,0,0,1)'); c.fillRect(-w, -h * .3, 2 * w, h); c.globalCompositeOperation = 'source-over'
}
// 잎 덩어리: 어두운 바탕 위에 밝은 덩이를 얹는다
export function leaves(c, x, y, R, H, cols, seed, line = 0) {
  const r = rnd(seed), P = []; for (let i = 0; i < 60; i++) { const a = r() * 6.28, d = Math.sqrt(r()); P.push([x + cos(a) * d * R * .82, y + sin(a) * d * H * .82, R * (.17 + .1 * r())]) }
  if (line) { c.fillStyle = line; P.forEach(([X, Y, q]) => c.fill(ell(X + 1.5, Y + 2, q + 3.4, q + 3.4))) }
  c.fillStyle = cols[0]; P.forEach(([X, Y, q]) => c.fill(ell(X, Y, q, q)))
  const step = (col, dx, lo, k, n) => { c.fillStyle = col; for (let i = 0; i < n; i++) { const a = r() * 6.28, d = Math.sqrt(r()) * lo, X = x + dx * R + cos(a) * d * R, Y = y + dx * H * 1.25 + sin(a) * d * H, q = R * k * (.7 + .6 * r()); c.fill(ell(X, Y, q, q * .8, r())) } }
  step(cols[1], -.12, .66, .16, 70); step(cols[2], -.26, .5, .11, 60); step(cols[3], -.4, .34, .065, 34)
  c.fillStyle = cols[1]; for (let i = 0; i < 26; i++) { const a = -.3 + r() * 2.2, d = .72 + .2 * r(); c.fill(ell(x + cos(a) * R * d, y + sin(a) * H * d, R * .05, R * .035, a)) }
}
const GREEN = ['#2f7d5a', '#4fa552', '#8ccf55', '#d8ee7c']
function blades(c, n, area, cols, seed, h = 16) { const r = rnd(seed); const A = []; for (let i = 0; i < n; i++) A.push(area(r)); A.filter(Boolean).sort((a, b) => a[1] - b[1]).forEach(([x, y, k = 1]) => { const q = h * k * (.6 + .8 * r()), d = (r() - .35) * q * .8; c.fillStyle = cols[(r() * cols.length) | 0]; c.beginPath(); c.moveTo(x - 2.2 * k, y); c.quadraticCurveTo(x - 1 * k + d * .2, y - q * .6, x + d, y - q); c.quadraticCurveTo(x + 2 * k + d * .3, y - q * .5, x + 2.4 * k, y); c.fill() }) }
export const flower = (c, x, y, r, col, dk, line = 1) => { const ps = [0, 1, 2, 3, 4].map((i) => ell(x + cos(i * 1.257 - 1.5) * r * .62, y + sin(i * 1.257 - 1.5) * r * .56, r * .46, r * .4, i * 1.257 - 1.5)); if (line) { c.fillStyle = LINE; ps.forEach((p) => { c.lineWidth = r * .16; c.strokeStyle = LINE; c.stroke(p) }) } ps.forEach((p, i) => { c.fillStyle = i > 0 && i < 3 ? dk : col; c.fill(p) }); c.fillStyle = '#ffc93c'; c.fill(ell(x, y, r * .27, r * .25)); c.fillStyle = '#fff2a8'; c.fill(ell(x - r * .07, y - r * .07, r * .11, r * .1)) }

export function buildWorld() {
  add('sky', 0, 0, 1700, 640, (c) => { c.fillStyle = lg(c, 0, 0, 0, 640, '#2f8fe0', [.42, '#6fc4f2'], [.74, '#bfeaf2'], [.9, '#ffeec9'], [1, '#ffdfb0']); c.fillRect(0, 0, 1700, 640); c.fillStyle = rg(c, 300, 130, 760, [0, 'rgba(255,250,214,.98)'], [.09, 'rgba(255,246,196,.92)'], [.25, 'rgba(255,240,190,.42)'], [1, 'rgba(255,235,190,0)']); c.fillRect(0, 0, 1700, 640) })
  const cl = ['#93b3e6', '#c3d6f6', '#f1f3fb', '#fffdf1'], cf = ['#a9caec', '#cfe2f5', '#eef5f8', '#fffbe9']
  add('cloudA', -420, -330, 420, 60, (c) => cloud(c, 800, 290, 11, cl)); add('cloudB', -330, -230, 330, 50, (c) => cloud(c, 620, 200, 29, cl)); add('cloudC', -260, -130, 260, 40, (c) => cloud(c, 480, 105, 5, cf), 1, 1); add('cloudD', -300, -110, 300, 40, (c) => cloud(c, 560, 84, 71, cf), 1, 1)
  add('rays', -900, -900, 900, 900, (c) => { const r = rnd(4); for (let i = 0; i < 15; i++) { const a = i / 15 * 6.28 + r() * .3, w = .035 + .09 * r(); c.fillStyle = rg(c, 0, 0, 900, [0, 'rgba(255,240,190,.55)'], [.5, 'rgba(255,236,180,.22)'], [1, 'rgba(255,230,170,0)']); c.beginPath(); c.moveTo(0, 0); c.lineTo(cos(a - w) * 1000, sin(a - w) * 1000); c.lineTo(cos(a + w) * 1000, sin(a + w) * 1000); c.fill() } }, .6, 7)
  add('isles', -900, -130, 900, 20, (c) => { for (const [x, w, h, s] of [[-620, 260, 70, 1], [-380, 150, 40, 2], [560, 330, 92, 3], [820, 170, 50, 4]]) { const p = sp([[x - w, 12], [x - w * .6, -h * .5], [x - w * .15, -h], [x + w * .3, -h * .72], [x + w * .7, -h * .35], [x + w, 12]]); c.fillStyle = lg(c, 0, -h, 0, 10, '#7fb9d3', '#a9dbe2'); c.fill(p); c.save(); c.clip(p); c.fillStyle = 'rgba(200,238,226,.75)'; c.fill(sp([[x - w, 0], [x - w * .55, -h * .56], [x - w * .15, -h * 1.05], [x - w * .1, -h * .6], [x - w * .35, -h * .3], [x - w * .5, 10]])); c.restore() } }, 1, 1.2)
  // 뒤 언덕
  const hill = (top, x0, x1, bot) => { const p = new Path2D(); p.moveTo(x0, bot); for (let x = x0; x <= x1; x += 12) p.lineTo(x, top(x)); p.lineTo(x1, bot); p.closePath(); return p }
  const tb = (x) => -250 - 120 * sin((x + 500) / 420) - 40 * sin(x / 170) + max(0, -x - 620) ** 1.35 * .09
  add('hillB', -1000, -520, 1500, 40, (c) => { const p = hill(tb, -1000, 1500, 40); F(c, p, lg(c, 0, -420, 0, 0, '#9ad88a', '#5db98c', '#3f9d92')); c.save(); c.clip(p); const r = rnd(9); for (let i = 0; i < 34; i++) { const x = -900 + r() * 2300, y = tb(x) + 14 + r() * 150; F(c, ell(x, y, 90 + 90 * r(), 14 + 20 * r(), -.1), r() > .45 ? '#c3ec95' : '#4aa788', .5) } c.restore(); for (let i = 0; i < 44; i++) { const x = -720 + r() * 2150, y = tb(x) + 6 + r() * 120, q = 14 + 16 * r(); leaves(c, x, y - q * .6, q, q * .9, ['#35877a', '#4ba679', '#86cc79', '#c8ea96'], i + 50) } }, .9, 1.4)
  // 가운데 언덕과 길
  const tm = (x) => -150 - 90 * sin((x + 260) / 330) - 26 * sin(x / 120 + 1) + max(0, -x - 330) ** 1.4 * .12
  add('hillM', -720, -340, 1500, 90, (c) => {
    const p = hill(tm, -720, 1500, 90); L(c, p, '#2f6b52', 6); F(c, p, lg(c, 0, -260, 0, 60, '#b9e667', '#79c753', '#45a052')); c.save(); c.clip(p); const r = rnd(3)
    for (let i = 0; i < 40; i++) { const x = -600 + r() * 2000, y = tm(x) + 12 + r() * 170; F(c, ell(x, y, 60 + 90 * r(), 9 + 15 * r(), -.08), r() > .42 ? '#dcf58a' : '#4ba554', .6) }
    blades(c, 2600, (r) => { const x = -700 + r() * 2150, y = tm(x) + 10 + r() * 230; return [x, y, .7] }, ['#a7dc5e', '#63b550', '#3f9750', '#d3f183'], 8, 13)
    // 굽은 길: 풍차로 오른다
    const road = [[120, 110], [250, 40], [190, -20], [330, -66], [470, -84], [560, -120], [640, -150]], wd = [120, 92, 70, 52, 38, 26, 16]
    const lft = road.map(([x, y], i) => [x - wd[i], y]), rgt = road.map(([x, y], i) => [x + wd[i], y + 4]).reverse(); const q = sp([...lft, ...rgt]); L(c, q, '#c48a55', 9); F(c, q, '#ffe3ab'); c.save(); c.clip(q); F(c, sp([...rgt, ...road.map(([x, y], i) => [x + wd[i] * .3, y])]), '#eebf82'); for (let i = 0; i < 60; i++) F(c, ell(100 + r() * 500, -150 + r() * 250, 6 * r() + 3, 3), '#dba566', .7); c.restore(); c.restore()
    blades(c, 520, (r) => { const x = -480 + r() * 1960; return [x, tm(x) + 5, 1] }, ['#c5ec6b', '#6cbd51', '#48a150'], 18, 15)
    for (let i = 0; i < 60; i++) { const x = -400 + r() * 1850, y = tm(x) + 24 + r() * 130; if (x > 90 && x < 700 && y > -160 && Math.abs(x - 150 - (90 - y) * 1.6) < 130) continue; flower(c, x, y, 7 + 4 * r(), ['#ff8fa8', '#fff6e2', '#ffd24a'][i % 3], ['#e8577d', '#e6d2d4', '#f0a02c'][i % 3], 0) }
  }, 1, .5)
  const tree = (n, h, cols, seed) => add(n, -110, -h - 40, 110, 14, (c) => { part(c, sp([[-15, 8], [-9, -h * .3], [-10, -h * .55], [10, -h * .55], [9, -h * .3], [17, 8]]), '#a56b46', { lw: 3, inside: (c) => F(c, sp([[3, 10], [2, -h * .6], [40, -h * .6], [40, 10]]), '#70422f') }); leaves(c, 0, -h * .6, 82, h * .42, cols, seed, '#25543f') })
  tree('treeA', 210, GREEN, 31); tree('treeB', 170, ['#3b8b4a', '#70b944', '#b7dd4e', '#f0f58e'], 77); tree('treeC', 190, ['#b8476a', '#f0708c', '#ffa3ab', '#ffe0d2'], 12)
  // 풍차
  add('tower', -120, -430, 120, 24, (c) => {
    F(c, ell(8, 6, 112, 14), '#2c6b46', .5)
    part(c, sp([[-84, 4], [-66, -150], [-50, -330], [50, -330], [66, -150], [84, 4], [0, 14]], true, .2), '#fff6e2', { lw: 4.4, inside: (c) => {
      for (const [y, h] of [[-300, 34], [-210, 40], [-112, 46]]) F(c, sp([[-120, y], [0, y + 9], [120, y], [120, y + h], [0, y + h + 9], [-120, y + h]], true, .2), '#79c9b0')
      F(c, sp([[18, -340], [30, -150], [34, 20], [140, 20], [140, -340]]), 'rgba(98,70,140,.34)'); F(c, sp([[54, -340], [60, -150], [68, 20], [140, 20], [140, -340]]), 'rgba(78,46,120,.34)'); F(c, sp([[-90, -346], [90, -346], [90, -306], [0, -296], [-90, -306]]), 'rgba(98,70,140,.4)')
      const r = rnd(2); for (let i = 0; i < 16; i++) L(c, sp([[-60 + 110 * r(), -20 - 280 * r()], [0, 0]].map((p, i, a) => i ? [a[0][0] + 14, a[0][1] + 1] : p), false), '#d8b9a4', 3, .7)
    } })
    part(c, sp([[-24, 6], [-24, -44], [0, -66], [24, -44], [24, 6]]), '#c8553a', { lw: 3.4, inside: (c) => { F(c, sp([[3, -80], [3, 10], [40, 10], [40, -80]]), '#8f3132'); F(c, ell(12, -24, 3.6, 3.6), '#ffc34a') } })
    for (const [x, y] of [[-4, -168], [0, -254]]) part(c, sp([[x - 16, y + 18], [x - 16, y - 8], [x, y - 22], [x + 16, y - 8], [x + 16, y + 18]], true, .2), '#4fb7cf', { lw: 3.6, inside: (c) => { F(c, sp([[x - 18, y + 4], [x + 2, y - 26], [x + 10, y - 26], [x - 10, y + 20]]), '#d8fbff'); L(c, sp([[x, y - 24], [x, y + 20]], false), '#fff6e2', 4); L(c, sp([[x - 18, y], [x + 18, y]], false), '#fff6e2', 4) } })
    part(c, sp([[-68, -318], [-52, -372], [0, -418], [52, -372], [68, -318], [0, -304]], true, .3), '#f0593f', { lw: 4.4, inside: (c) => { F(c, sp([[10, -430], [22, -360], [24, -290], [100, -290], [100, -430]]), '#a93144'); F(c, sp([[-50, -330], [-40, -368], [-14, -396], [-22, -360], [-26, -326]]), '#ff9a72') } })
  }, 1.3)
  add('blade', -34, -230, 62, 16, (c) => {
    part(c, sp([[8, -52], [56, -46], [52, -218], [8, -222]], true, .06), '#fff3d3', { lw: 3.6, inside: (c) => { for (const y of [-190, -128, -66]) F(c, sp([[0, y - 24], [70, y - 24], [70, y], [0, y]], true, .02), '#ff8b63'); F(c, sp([[34, -230], [34, -40], [70, -40], [70, -230]]), 'rgba(98,60,130,.22)'); for (const y of [-180, -138, -96]) L(c, sp([[8, y], [56, y + 1]], false), '#b27a4d', 2.6); L(c, sp([[32, -224], [32, -46]], false), '#b27a4d', 2.6) } })
    part(c, sp([[-7, 10], [-5, -226], [7, -226], [8, 10]], true, .06), '#a4673f', { lw: 3.4, inside: (c) => F(c, sp([[1, -240], [2, 20], [20, 20], [20, -240]]), '#6f3f30') })
  }, 1.3)
  add('hub', -26, -26, 26, 26, (c) => { part(c, ell(0, 0, 19, 19), '#ffc34a', { lw: 3.6, inside: (c) => F(c, ell(8, 9, 18, 17), '#dd8a2c') }); part(c, ell(0, 0, 7, 7), '#fff0b0', { lw: 2.6 }) }, 1.5)
  // 내리는 땅
  const tg = (x) => -58 - 7 * sin(x / 150) - 4 * sin(x / 47) + max(0, 130 - x) ** 1.5 * .032
  add('ground', -60, -110, 1750, 420, (c) => {
    const edge = [[-10, 40], [24, 10], [70, -16], [130, -40]]
    const p = new Path2D(); p.moveTo(130, tg(130)); for (let x = 130; x <= 1750; x += 10) p.lineTo(x, tg(x)); p.lineTo(1750, 420); p.lineTo(150, 420); p.bezierCurveTo(120, 330, 60, 250, 44, 160); p.bezierCurveTo(30, 90, -14, 60, 10, 26); p.bezierCurveTo(30, 0, 90, -30, 130, tg(130)); p.closePath()
    // 흙 벼랑
    c.save(); c.translate(-14, 26); L(c, p, LINE, 8); F(c, p, lg(c, 0, 0, 160, 380, '#d98a55', '#9c5247')); c.save(); c.clip(p); const r = rnd(6); for (let i = 0; i < 26; i++) F(c, ell(20 + r() * 150, 50 + r() * 340, 16 + 14 * r(), 7 + 6 * r(), .5), i % 2 ? '#f0ae72' : '#83403f', .8); c.restore(); c.restore()
    L(c, p, '#2f6b52', 7); F(c, p, lg(c, 0, -70, 0, 400, '#c6ee6c', [.25, '#86cf52'], [.6, '#4fa94e'], '#2b7d55')); c.save(); c.clip(p)
    for (let i = 0; i < 46; i++) { const x = r() * 1700, y = -40 + r() * 380; F(c, ell(x, y, 80 + 130 * r(), 10 + 20 * r(), -.04), r() > .45 ? '#dcf787' : '#3f974e', .42) }
    const road = [[170, 80], [330, 66], [520, 60], [700, 24], [800, -22], [860, -62]], w = [70, 78, 66, 44, 26, 14]; const q = sp([[90, 60], [180, 24], [330, 12], [520, 16], [660, -4], [760, -36], [826, -70], [880, -70], [840, -10], [760, 50], [600, 104], [430, 134], [250, 138], [120, 110]]); L(c, q, '#7a8f3c', 12); L(c, q, '#c98d55', 6); F(c, q, '#ffe7b2'); c.save(); c.clip(q); F(c, sp([[60, 120], [260, 112], [430, 108], [600, 78], [740, 24], [850, -60], [900, 0], [700, 180], [60, 180]]), '#f0c388'); for (let i = 0; i < 90; i++) F(c, ell(100 + r() * 740, -40 + r() * 180, 4 + 8 * r(), 2 + 3 * r()), r() > .5 ? '#dba566' : '#fff6d6', .8); c.restore()
    blades(c, 7600, (r) => { const x = 20 + r() * 1700, y = -46 + r() * 440; if (x < 110 && y < 20) return null; c.isPointInPath(q, 0, 0); const f = 1 + (y + 40) / 260; return inRoad(x, y) ? null : [x, y, f] }, ['#b4e561', '#74c24f', '#4aa24d', '#dcf787', '#357f4c'], 44, 17)
    c.restore()
    function inRoad(x, y) { return pip(ROAD, x, y) }
    for (let i = 0; i < 46; i++) { const a = r() * 6.28, i2 = (i * 7) % ROAD.length, [x, y] = ROAD[i2], s = 7 + 7 * r(); part(c, ell(x + r() * 26 - 13, y + r() * 10 - 5, s * 1.3, s * .8), '#d9d3dc', { lw: 2.4, inside: (c) => F(c, ell(x + 6, y + 8, s * 1.6, s), '#9a8fb0') }) }
    for (let i = 0; i < 70; i++) { const x = 90 + r() * 1600, y = -20 + r() * 380; if (inRoad(x, y)) continue; const f = 1 + (y + 40) / 260; flower(c, x, y, (8 + 4 * r()) * f, ['#ff8fa8', '#fff6e2', '#ffd24a', '#c79bff'][i % 4], ['#e8577d', '#e6d2d4', '#f0a02c', '#9466dd'][i % 4], f > 1.3 ? 1 : 0) }
  }, 1.25)
  // 살랑이는 풀 포기
  add('tuft', -46, -78, 46, 8, (c) => { for (const [x, h, d, k] of [[-22, 44, -20, 0], [22, 46, 20, 0], [-12, 62, -12, 1], [13, 60, 14, 1], [0, 72, 3, 2]]) part(c, sp([[x - 7, 4], [x - 4 + d * .3, -h * .55], [x + d, -h, 1], [x + 5 + d * .4, -h * .5], [x + 7, 4]]), ['#3c9350', '#5fb550', '#a6de5d'][k], { lw: 2.6, line: '#24594a', inside: (c) => F(c, sp([[x + 1, 6], [x + 1 + d * .4, -h * .5], [x + d + 1, -h], [x + 40, -h], [x + 40, 6]]), ['#2f7d4c', '#439a4d', '#6cc052'][k]) }) }, 1.5)
  for (const [n, col, dk] of [['fl1', '#ff86a4', '#e04e78'], ['fl2', '#fff4dc', '#e5c9cf'], ['fl3', '#ffcf45', '#ee972c']]) add(n, -40, -112, 40, 8, (c) => { L(c, sp([[0, 4], [-3, -40], [2, -78]], false), '#24594a', 9); L(c, sp([[0, 4], [-3, -40], [2, -78]], false), '#5fb550', 4.4); part(c, sp([[-2, -30], [-20, -46], [-30, -40, 1], [-18, -28]]), '#6cc052', { lw: 2.6, line: '#24594a' }); flower(c, 2, -82, 25, col, dk) }, 1.5)
  // 앞을 스치는 흐린 풀과 꽃
  add('fore', -420, -330, 420, 160, (c) => { const r = rnd(21); for (let i = 0; i < 44; i++) { const x = -400 + 800 * (i / 43), h = 110 + 150 * r() * (.5 + Math.abs(x) / 420), d = (r() - .5) * 90; F(c, sp([[x - 16, 170], [x - 9 + d * .3, -h * .3], [x + d, -h, 1], [x + 10 + d * .4, -h * .3], [x + 18, 170]]), ['#1f6b52', '#2f8a55', '#4aa957'][i % 3]) } for (const [x, y, q, k] of [[-330, -190, 58, 0], [-190, -90, 46, 1], [250, -130, 52, 2], [360, -220, 62, 0]]) flower(c, x, y, q, ['#ff7f9f', '#ffd24a', '#fff1dc'][k], ['#dd4a76', '#f0982c', '#e6c4cc'][k], 0) }, .8, 9)
  // ── 배 ──
  add('hull', -310, -110, 330, 100, (c) => {
    const p = sp([[-268, -66], [-120, -50], [60, -52], [200, -70], [292, -104, 1], [262, -10], [196, 58], [60, 74], [-120, 72], [-222, 50], [-258, -6]])
    part(c, p, lg(c, 0, -80, 0, 80, '#2fa9c4', '#1d7ea9', '#164f86'), { lw: 5, inside: (c) => {
      F(c, sp([[-300, 26], [-100, 40], [80, 38], [240, 8], [300, -20], [300, 120], [-300, 120]]), '#13407a', .8)
      for (const [k, o] of [[-22, 0], [8, 6], [36, 10]]) L(c, sp([[-270, k - 14], [-110, k + o], [80, k + o - 2], [230, k - 24], [290, k - 60]], false), '#0f3a68', 3, .75)
      for (const [k, o] of [[-18, 0], [12, 6]]) L(c, sp([[-250, k - 12], [-110, k + o], [40, k + o - 1]], false), '#7fe0e6', 2.6, .7)
      F(c, sp([[-262, -50], [-200, -40], [-214, 10], [-250, 4]]), '#8ff0ea', .45)
      F(c, sp([[-300, 58], [0, 78], [300, 40], [300, 120], [-300, 120]]), '#ffffff', .25)
    } })
    part(c, sp([[-276, -76], [-120, -60], [60, -62], [200, -80], [296, -116, 1], [292, -96], [204, -58], [60, -40], [-120, -38], [-272, -54]]), '#ffc34a', { lw: 4, inside: (c) => { F(c, sp([[-290, -58], [-120, -44], [60, -46], [204, -64], [300, -102], [300, -20], [-290, -20]]), '#dd8a2c'); F(c, sp([[-270, -72], [-120, -56], [-10, -57], [-10, -52], [-120, -51], [-270, -66]]), '#fff0b0') } })
    for (const x of [-170, 128]) { part(c, ell(x, -2, 25, 25), '#fff6e2', { lw: 3.8, inside: (c) => { for (let i = 0; i < 4; i++) { c.fillStyle = '#f0593f'; c.beginPath(); c.moveTo(x, -2); c.arc(x, -2, 40, i * PI / 2 + .3, i * PI / 2 + .95); c.fill() } F(c, ell(x + 8, 10, 24, 20), 'rgba(98,60,130,.28)') } }); part(c, ell(x, -2, 12, 12), '#155a8a', { lw: 3.4 }) }
  }, 1.4)
  add('hullIn', -300, -116, 320, 10, (c) => part(c, sp([[-262, -74], [-120, -84], [80, -88], [220, -98], [290, -112, 1], [200, -50], [60, -34], [-120, -32], [-250, -46]]), '#8f5138', { lw: 4.4, inside: (c) => { F(c, sp([[-280, -60], [0, -66], [300, -96], [300, 0], [-280, 0]]), '#5e3131'); } }), 1.4)
  add('mast', -16, -480, 16, 0, (c) => part(c, sp([[-8, 0], [-6, -472], [6, -472], [9, 0]], true, .05), '#b5754a', { lw: 4, inside: (c) => F(c, sp([[1, -500], [2, 10], [30, 10], [30, -500]]), '#7a4534') }), 1.4)
  // 돛: 뿌리(돛대)가 x=0
  add('sail', -8, -444, 250, -60, (c) => part(c, sp([[2, -438, 1], [96, -330], [184, -210], [238, -92, 1], [130, -72], [2, -84, 1]], true, .3), '#fff6e2', { lw: 4.4, inside: (c) => { F(c, sp([[-10, -320], [100, -300], [170, -230], [184, -176], [90, -214], [-10, -232]]), '#ff8b4d'); F(c, sp([[-10, -190], [90, -174], [200, -150], [220, -120], [100, -128], [-10, -136]]), '#ff8b4d'); F(c, sp([[-10, -450], [30, -330], [34, -200], [22, -60], [-20, -60]]), 'rgba(98,60,130,.3)'); F(c, sp([[250, -60], [200, -140], [120, -110], [60, -60]]), 'rgba(98,60,130,.22)'); L(c, sp([[60, -360], [80, -240], [76, -90]], false), 'rgba(98,60,130,.25)', 7) } }), 1.4)
  add('jib', -170, -430, 8, -70, (c) => part(c, sp([[-2, -424, 1], [-70, -330], [-130, -200], [-160, -96, 1], [-80, -84], [-2, -92, 1]], true, .3), '#ff6f45', { lw: 4.4, inside: (c) => { F(c, sp([[8, -440], [-26, -300], [-34, -180], [-20, -60], [20, -60]]), '#c23c3c'); F(c, sp([[-60, -320], [-110, -200], [-130, -120], [-108, -120], [-88, -210], [-46, -310]]), '#ffab74') } }), 1.4)
  add('flag', 0, -26, 96, 26, (c) => part(c, sp([[2, -20, 1], [48, -22], [92, -18, 1], [70, 0, 1], [92, 20, 1], [48, 20], [2, 20, 1]], true, .2), '#ffc34a', { lw: 3.6, inside: (c) => F(c, sp([[0, 4], [50, 6], [100, 4], [100, 40], [0, 40]]), '#ee972c') }), 1.5)
  // 물거품 · 먼지 · 꽃잎 · 빛
  add('puff', -34, -34, 34, 34, (c) => { part(c, [ell(-9, 6, 16, 15), ell(9, 8, 15, 13), ell(2, -7, 17, 16)], '#fffdf6', { lw: 0, inside: (c) => F(c, ell(12, 18, 30, 16), '#bfe3ee') }) }, 1.5)
  add('dust', -34, -34, 34, 34, (c) => { part(c, [ell(-9, 6, 16, 15), ell(9, 8, 15, 13), ell(2, -7, 17, 16)], '#fff4d2', { lw: 2.6, line: '#c98d55', inside: (c) => F(c, ell(12, 18, 30, 16), '#f0c388') }) }, 1.5)
  add('petal', -16, -12, 16, 12, (c) => { F(c, sp([[-13, 0], [-2, -8], [13, -4], [9, 5], [-3, 8]]), '#ffb3c4'); F(c, sp([[-13, 0], [2, 1], [13, -4], [9, 5], [-3, 8]]), '#f57f9f') }, 2)
  add('glow', -64, -64, 64, 64, (c) => { c.fillStyle = rg(c, 0, 0, 64, [0, 'rgba(255,252,226,1)'], [.22, 'rgba(255,244,190,.62)'], [1, 'rgba(255,236,170,0)']); c.fillRect(-64, -64, 128, 128) })
  add('bokeh', -40, -40, 40, 40, (c) => { F(c, ell(0, 0, 34, 34), 'rgba(255,248,214,.55)'); L(c, ell(0, 0, 33, 33), 'rgba(255,252,235,.7)', 3) }, 1, 2)
  add('foam', -260, -14, 260, 16, (c) => { const r = rnd(8); for (let i = 0; i < 40; i++) F(c, ell(-250 + i * 12.8, 2 + 3 * sin(i), 9 + 7 * r(), 4 + 3 * r()), '#ffffff', .92); for (let i = 0; i < 26; i++) F(c, ell(-240 + i * 19, 6, 7 * r() + 3, 2.6), '#8fdfe6', .8) }, 1.2)
  add('shade', -100, -20, 100, 20, (c) => F(c, ell(0, 0, 96, 17), '#1f5a4a', .62))
  add('vig', 0, 0, 640, 400, (c) => { c.fillStyle = rg(c, 320, 190, 420, [0, 'rgba(30,20,80,0)'], [.62, 'rgba(30,20,80,0)'], [1, 'rgba(30,20,80,.34)']); c.fillRect(0, 0, 640, 400) })
  add('leak', 0, 0, 640, 400, (c) => { c.fillStyle = rg(c, 110, 20, 460, [0, 'rgba(255,226,160,.5)'], [.5, 'rgba(255,214,150,.14)'], [1, 'rgba(255,200,140,0)']); c.fillRect(0, 0, 640, 400) })
  return W
}
const ROAD = (() => { const P = [[90, 60], [180, 24], [330, 12], [520, 16], [660, -4], [760, -36], [826, -70], [880, -70], [840, -10], [760, 50], [600, 104], [430, 134], [250, 138], [120, 110]], q = []; P.forEach((p, i) => { const b = P[(i + 1) % P.length], a = P[(i - 1 + P.length) % P.length], d = P[(i + 2) % P.length]; for (let k = 0; k < 5; k++) { const u = k / 5, f = (j) => .5 * (2 * p[j] + (b[j] - a[j]) * u + (2 * a[j] - 5 * p[j] + 4 * b[j] - d[j]) * u * u + (3 * p[j] - a[j] - 3 * b[j] + d[j]) * u * u * u); q.push([f(0), f(1)]) } }); return q })()
function pip(P, x, y) { let s = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const a = P[i], b = P[j]; if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) s = !s } return s }

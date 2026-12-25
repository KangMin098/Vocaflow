// art-src/game/cutout/assemble-symbol.mjs
// 17회차 — 섬 상징물 조각 30(레벨 5 × 유닛 6)을 한 완성 캔버스(2048²) 위 제자리 겹 그림으로 만든다(PLAN.md §2).
// 조각마다 같은 크기 캔버스 한 장(u<레벨>-<유닛>.png) — 마친 유닛 수 n 이면 차례(rig.json order)의 앞 n 장을 겹치면 된다.
// 배치: 가상 좌표에서 조각을 쌓은 뒤 전체 상자를 캔버스의 90% 안에 맞춘다(크기·자리 모두 같은 배율).
// 사용(art-src/game 에서): node cutout/assemble-symbol.mjs <symbol> <pieces dir> <out dir>
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { createRequire } from 'node:module'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const sharp = createRequire(path.resolve(HERE, '../../../apps/web/package.json'))('sharp')
const C = 2048

// 조각 내용 크기(10% 여백 제외)
const content = async (f) => { const m = await sharp(f).metadata(); return { W: m.width, H: m.height, cw: m.width / 1.2, ch: m.height / 1.2 } }

/** 각 레이아웃은 [{ name, level, unit, x, y (내용 중심), w (내용 폭), rot }] 를 가상 좌표로 돌려준다 */
const LAYOUTS = {
  async conch(dir) {
    const P = []
    const get = (n) => content(path.join(dir, `${n}.png`))
    // 레벨 1 받침: 원판 여섯, 아래가 가장 크다. 다음 원판의 아랫변 = 앞 원판 아랫변 − 앞 원판 높이의 38%
    const baseW = [900, 800, 712, 634, 564, 502]
    let bottom = 0, topY = 0
    for (let i = 0; i < 6; i++) {
      const c = await get(`l1-${i + 1}`); const h = baseW[i] * c.ch / c.cw
      const cy = bottom - h / 2
      P.push({ name: `l1-${i + 1}`, level: 1, unit: i + 1, x: 0, y: cy, w: baseW[i], rot: 0 })
      topY = bottom - h; bottom -= h * 0.38
    }
    // 레벨 2 소라 몸: 몸통 + 고리 넷 + 꼭지 — 받침 윗면 안쪽에 앉고, 고리는 앞 조각 높이의 74% 위에 놓는다
    const shellW = [540, 470, 410, 350, 292, 230]
    bottom = topY + (await get('l1-6')).ch * (baseW[5] / (await get('l1-6')).cw) * 0.45
    let shellTop = 0, bodyMid = 0, bodyH = 0
    for (let i = 0; i < 6; i++) {
      const c = await get(`l2-${i + 1}`); const h = shellW[i] * c.ch / c.cw
      P.push({ name: `l2-${i + 1}`, level: 2, unit: i + 1, x: 0, y: bottom - h / 2, w: shellW[i], rot: 0 })
      if (i === 0) { bodyMid = bottom - h / 2; bodyH = h }
      shellTop = bottom - h
      bottom -= h * (i === 0 ? 0.82 : 0.7)
    }
    // 레벨 3 바람길: 소라 몸 오른쪽에서 짧은 띠부터 긴 띠까지 아래→위로 부채처럼
    const windW = [230, 290, 350, 400, 450, 500]
    for (let i = 0; i < 6; i++) P.push({ name: `l3-${i + 1}`, level: 3, unit: i + 1, x: shellW[0] / 2 - 50 + windW[i] / 2, y: bodyMid + bodyH * 0.42 - i * bodyH * 0.24, w: windW[i], rot: -6 })
    // 레벨 4 나팔: 입대 → 벌어진 끝 한 줄, 조각 끝을 8% 겹친다
    const hornLen = [150, 200, 200, 210, 220, 260]
    // 입대를 소라 입구 가운데에 꽂고 왼쪽 위로 뻗는다(소리가 나팔로 나간다)
    const ang = (205 * Math.PI) / 180
    let sx = -shellW[0] * 0.05, sy = bodyMid + bodyH * 0.12
    for (let i = 0; i < 6; i++) {
      const L = hornLen[i]
      const cx = sx + Math.cos(ang) * L / 2, cy = sy + Math.sin(ang) * L / 2
      P.push({ name: `l4-${i + 1}`, level: 4, unit: i + 1, x: cx, y: cy, w: L, rot: 205 })
      sx += Math.cos(ang) * L * 0.92; sy += Math.sin(ang) * L * 0.92
    }
    // 레벨 5 깃발: 꼭지 위 깃대, 깃대 오른쪽에 삼각 깃 넷을 위에서 아래로, 꼭대기 구슬
    const pole = await get('l5-1'); const poleH = 420, poleW = poleH * pole.cw / pole.ch
    const poleBottom = shellTop + 40
    P.push({ name: 'l5-1', level: 5, unit: 1, x: 0, y: poleBottom - poleH / 2, w: poleW, rot: 0 })
    for (let i = 0; i < 4; i++) P.push({ name: `l5-${i + 2}`, level: 5, unit: i + 2, x: poleW / 2 + 70, y: poleBottom - poleH + 70 + i * 74, w: 150, rot: 0 })
    P.push({ name: 'l5-6', level: 5, unit: 6, x: 0, y: poleBottom - poleH - 20, w: 70, rot: 0 })
    return P
  },
  // 섬 2 「글자 블록 탑」: 층(레벨)마다 블록 2줄 × 3 — 위층일수록 블록이 12% 작다. 5층은 블록 3 + 지붕·깃대·깃발.
  async tower(dir) {
    const P = []
    const get = (n) => content(path.join(dir, `${n}.png`))
    let s = 300, base = 0
    for (let L = 1; L <= 5; L++) {
      const rows = L < 5 ? 2 : 1
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < 3; c++) {
          const u = r * 3 + c + 1
          const g = await get(`l${L}-${u}`)
          const h = s * g.ch / g.cw
          const jog = ((L + r) % 2 ? 1 : -1) * s * 0.06 // 줄마다 살짝 엇갈려 손으로 쌓은 느낌
          P.push({ name: `l${L}-${u}`, level: L, unit: u, x: (c - 1) * s * 0.98 + jog, y: base - h / 2, w: s, rot: (u % 2 ? -2 : 2) })
        }
        base -= s * 0.94
      }
      if (L < 5) s *= 0.88
    }
    // 지붕은 가운데 블록 위, 깃대는 지붕 꼭대기에서, 깃발은 깃대 오른쪽 위
    const roof = await get('l5-4'); const roofW = s * 1.3, roofH = roofW * roof.ch / roof.cw
    P.push({ name: 'l5-4', level: 5, unit: 4, x: 0, y: base + s * 0.06 - roofH / 2, w: roofW, rot: 0 })
    const pole = await get('l5-5'); const poleH = s * 1.2, poleW = poleH * pole.cw / pole.ch
    const roofTop = base + s * 0.06 - roofH
    P.push({ name: 'l5-5', level: 5, unit: 5, x: 0, y: roofTop + roofH * 0.25 - poleH / 2, w: poleW, rot: 0 })
    P.push({ name: 'l5-6', level: 5, unit: 6, x: poleW / 2 + s * 0.3, y: roofTop + roofH * 0.25 - poleH + s * 0.28, w: s * 0.65, rot: 0 })
    return P
  },
  // 섬 3 「실로폰 다리」: 칸(레벨)마다 기둥 + 상판 + 건반 넷 — 칸이 오른쪽으로 갈수록 한 계단씩 높아진다. 5칸은 채 둘·소리 띠 둘.
  async xylo(dir) {
    const P = []
    const get = (n) => content(path.join(dir, `${n}.png`))
    const spanW = 520
    for (let L = 1; L <= 5; L++) {
      const cx = (L - 1) * spanW * 0.8
      const pillarH = 240 + (L - 1) * 120
      const pg = await get(`l${L}-1`)
      P.push({ name: `l${L}-1`, level: L, unit: 1, x: cx, y: -pillarH / 2, w: pillarH * pg.cw / pg.ch, rot: 0 })
      const dg = await get(`l${L}-2`); const deckH = spanW * dg.ch / dg.cw
      const deckTop = -pillarH - deckH * 0.6
      P.push({ name: `l${L}-2`, level: L, unit: 2, x: cx, y: -pillarH - deckH * 0.1, w: spanW, rot: 0 })
      if (L < 5) {
        for (let k = 0; k < 4; k++) {
          const kg = await get(`l${L}-${k + 3}`); const kh = 230 - k * 22
          P.push({ name: `l${L}-${k + 3}`, level: L, unit: k + 3, x: cx - spanW * 0.1 + (k - 1.5) * spanW * 0.17, y: deckTop - kh / 2 + 12, w: kh * kg.cw / kg.ch, rot: 0 })
        }
      } else {
        const mg = await get('l5-3'); const mh = 210
        P.push({ name: 'l5-3', level: 5, unit: 3, x: cx - spanW * 0.22, y: deckTop - mh * 0.42, w: mh * mg.cw / mg.ch, rot: 0 })
        const mg2 = await get('l5-4')
        P.push({ name: 'l5-4', level: 5, unit: 4, x: cx + spanW * 0.18, y: deckTop - mh * 0.42, w: mh * mg2.cw / mg2.ch, rot: 0 })
        // 소리 띠는 채 머리에서 나온다(허공에 뜨지 않게 머리와 겹친다)
        P.push({ name: 'l5-5', level: 5, unit: 5, x: cx - spanW * 0.22 + 110, y: deckTop - mh * 0.95, w: 220, rot: 0 })
        P.push({ name: 'l5-6', level: 5, unit: 6, x: cx + spanW * 0.18 + 150, y: deckTop - mh * 1.0, w: 300, rot: 0 })
      }
    }
    return P
  },
  // 섬 4 「낱말 풍차」: 밑돌 6(넓은 것부터 쌓기) · 몸 띠 6(좁아지며 쌓기) · 머리(지붕 · 축 · 날개 넷 X자) · 톱니 6(몸 오른쪽을 타고 오른다) · 방앗간(왼쪽 땅)
  async mill(dir) {
    const P = []
    const get = (n) => content(path.join(dir, `${n}.png`))
    const hOf = async (n, w) => { const c = await get(n); return w * c.ch / c.cw }
    const stoneW = [760, 680, 610, 550, 490, 440]
    let bottom = 0
    for (let i = 0; i < 6; i++) { const h = await hOf(`l1-${i + 1}`, stoneW[i]); P.push({ name: `l1-${i + 1}`, level: 1, unit: i + 1, x: (i % 2 ? 12 : -12), y: bottom - h / 2, w: stoneW[i], rot: 0 }); bottom -= h * 0.62 }
    const bandW = [470, 432, 396, 362, 330, 300]
    bottom -= 10
    const bandY = []
    for (let i = 0; i < 6; i++) { const h = await hOf(`l2-${i + 1}`, bandW[i]); P.push({ name: `l2-${i + 1}`, level: 2, unit: i + 1, x: 0, y: bottom - h / 2, w: bandW[i], rot: 0 }); bandY.push([bottom - h, bottom]); bottom -= h * 0.86 }
    const towerTop = bandY[5][0]
    // 머리: 지붕은 몸 꼭대기에, 축은 맨 위 띠 앞, 날개는 축에서 X자로 뻗는다
    const roofW = bandW[5] * 1.25, roofH = await hOf('l3-1', roofW)
    P.push({ name: 'l3-1', level: 3, unit: 1, x: 0, y: towerTop - roofH / 2 + roofH * 0.12, w: roofW, rot: 0 })
    const hubY = (bandY[5][0] + bandY[5][1]) / 2, hubW = 130
    P.push({ name: 'l3-2', level: 3, unit: 2, x: 0, y: hubY, w: hubW, rot: 0 })
    const sailL = 560
    for (let k = 0; k < 4; k++) {
      const th = 45 + k * 90, r = (th * Math.PI) / 180, c = await get(`l3-${k + 3}`)
      const d = sailL / 2 + hubW * 0.3
      P.push({ name: `l3-${k + 3}`, level: 3, unit: k + 3, x: Math.sin(r) * d, y: hubY - Math.cos(r) * d, w: sailL * c.cw / c.ch, rot: th })
    }
    // 톱니: 밑돌 오른쪽 땅에서부터 서로 물리며 지그재그로 몸 아래까지 오른다
    const gearW = [300, 265, 234, 205, 182, 161]
    let gy = 0
    for (let i = 0; i < 6; i++) {
      const x = stoneW[0] / 2 - 40 + (i % 2 ? -gearW[i] * 0.25 : gearW[i] * 0.2)
      P.push({ name: `l4-${i + 1}`, level: 4, unit: i + 1, x, y: gy - gearW[i] / 2, w: gearW[i], rot: 0 })
      gy -= gearW[i] * 0.62
    }
    // 방앗간: 밑돌 왼쪽 땅 위
    const hx = -stoneW[0] / 2 - 120, wallW = 340, wallH = await hOf('l5-1', wallW)
    P.push({ name: 'l5-1', level: 5, unit: 1, x: hx, y: -wallH / 2, w: wallW, rot: 0 })
    const rW = wallW * 1.25, rH = await hOf('l5-2', rW)
    P.push({ name: 'l5-2', level: 5, unit: 2, x: hx, y: -wallH - rH / 2 + rH * 0.15, w: rW, rot: 0 })
    const dW = wallW * 0.34, dH = await hOf('l5-3', dW)
    P.push({ name: 'l5-3', level: 5, unit: 3, x: hx + wallW * 0.15, y: -dH / 2 - 4, w: dW, rot: 0 })
    P.push({ name: 'l5-4', level: 5, unit: 4, x: hx - wallW * 0.2, y: -wallH * 0.62, w: wallW * 0.3, rot: 0 })
    const s1 = 170, s1H = await hOf('l5-5', s1), s2 = 130, s2H = await hOf('l5-6', s2)
    P.push({ name: 'l5-5', level: 5, unit: 5, x: hx - wallW / 2 - s1 * 0.25, y: -s1H / 2, w: s1, rot: 0 })
    P.push({ name: 'l5-6', level: 5, unit: 6, x: hx - wallW / 2 - s1 * 0.25 - 130, y: -s2H / 2, w: s2, rot: 0 })
    return P
  },
  // 섬 5 「종이 기차역」: 선로 6(한 줄) · 신호기(왼끝) · 기차(선로 위 왼쪽) · 역(플랫폼 위 가운데 오른쪽) · 터널(오른끝 언덕 + 아치돌 다섯)
  async station(dir) {
    const P = []
    const get = (n) => content(path.join(dir, `${n}.png`))
    const hOf = async (n, w) => { const c = await get(n); return w * c.ch / c.cw }
    const tW = 300, tH = await hOf('l1-1', tW), step = tW * 0.96, x0 = -2.5 * step + 40
    for (let i = 0; i < 6; i++) P.push({ name: `l1-${i + 1}`, level: 1, unit: i + 1, x: x0 + i * step, y: -tH / 2, w: tW, rot: 0 })
    const top = -tH * 0.7
    // 신호기: 왼끝 선로 바로 위
    const sx = x0 - tW * 0.2
    const bW = 110, bH = await hOf('l2-1', bW)
    P.push({ name: 'l2-1', level: 2, unit: 1, x: sx, y: top - bH / 2, w: bW, rot: 0 })
    const poleH = 600, pc = await get('l2-2')
    P.push({ name: 'l2-2', level: 2, unit: 2, x: sx, y: top - bH * 0.8 - poleH / 2, w: poleH * pc.cw / pc.ch, rot: 0 })
    const boxW = 120, boxH = await hOf('l2-3', boxW), boxY = top - bH * 0.8 - poleH - boxH * 0.35
    P.push({ name: 'l2-3', level: 2, unit: 3, x: sx, y: boxY, w: boxW, rot: 0 })
    for (let k = 0; k < 3; k++) P.push({ name: `l2-${k + 4}`, level: 2, unit: k + 4, x: sx, y: boxY - boxH * 0.3 + k * boxH * 0.3, w: boxW * 0.62, rot: 0 })
    // 기차: 바퀴가 선로에 닿는다
    const trX = -480, wheelW = 110
    const bodyW = 340, bodyH = await hOf('l3-1', bodyW), bodyY = top - wheelW * 0.55 - bodyH / 2
    P.push({ name: 'l3-1', level: 3, unit: 1, x: trX, y: bodyY, w: bodyW, rot: 0 })
    const cabW = 180, cabH = await hOf('l3-2', cabW)
    P.push({ name: 'l3-2', level: 3, unit: 2, x: trX + bodyW / 2 + cabW * 0.3, y: bodyY + bodyH / 2 - cabH / 2, w: cabW, rot: 0 })
    const chW = 100, chH = await hOf('l3-3', chW)
    P.push({ name: 'l3-3', level: 3, unit: 3, x: trX - bodyW * 0.3, y: bodyY - bodyH / 2 - chH / 2 + chH * 0.15, w: chW, rot: 0 })
    for (let k = 0; k < 3; k++) P.push({ name: `l3-${k + 4}`, level: 3, unit: k + 4, x: trX - bodyW * 0.32 + k * (bodyW * 0.42), y: top - wheelW / 2 + 6, w: wheelW, rot: 0 })
    // 역: 선로 뒤쪽 플랫폼 위
    const stX = 220, plW = 560, plH = await hOf('l4-1', plW)
    P.push({ name: 'l4-1', level: 4, unit: 1, x: stX, y: top - plH / 2 - 10, w: plW, rot: 0 })
    const plTop = top - plH * 0.8 - 10
    const wW = 440, wH = await hOf('l4-2', wW)
    P.push({ name: 'l4-2', level: 4, unit: 2, x: stX - 60, y: plTop - wH / 2, w: wW, rot: 0 })
    const rfW = wW * 1.3, rfH = await hOf('l4-3', rfW)
    P.push({ name: 'l4-3', level: 4, unit: 3, x: stX - 60, y: plTop - wH - rfH / 2 + rfH * 0.15, w: rfW, rot: 0 })
    const dW = wW * 0.3, dH = await hOf('l4-4', dW)
    P.push({ name: 'l4-4', level: 4, unit: 4, x: stX - 60 - wW * 0.18, y: plTop - dH / 2 - 2, w: dW, rot: 0 })
    P.push({ name: 'l4-5', level: 4, unit: 5, x: stX - 60 + wW * 0.2, y: plTop - wH * 0.55, w: wW * 0.26, rot: 0 })
    const bnW = 170, bnH = await hOf('l4-6', bnW)
    P.push({ name: 'l4-6', level: 4, unit: 6, x: stX - 60 + wW * 0.3, y: plTop - bnH / 2 + 6, w: bnW, rot: 0 })
    // 터널: 오른끝 선로를 덮는 언덕 + 반원 아치돌 다섯
    const hillW = 620, hillH = await hOf('l5-1', hillW), tx = x0 + 5 * step + tW / 2 - hillW * 0.3
    const hillBottom = top + 30
    P.push({ name: 'l5-1', level: 5, unit: 1, x: tx, y: hillBottom - hillH / 2, w: hillW, rot: 0 })
    // 입구: 폭 ≈ 언덕의 0.36 · 높이 ≈ 0.49 — 반원 중심은 입구 꼭대기에서 반지름만큼 아래
    const openR = hillW * 0.18, arcY = hillBottom - hillH * 0.49 + openR
    const R = openR + hillW * 0.07
    for (let k = 0; k < 5; k++) {
      const ph = 180 - k * 45, r = (ph * Math.PI) / 180
      P.push({ name: `l5-${k + 2}`, level: 5, unit: k + 2, x: tx + R * Math.cos(r), y: arcY - R * Math.sin(r), w: hillW * 0.26, rot: 90 - ph })
    }
    return P
  },
}

const DESIGN = {
  mill: '섬 4 가게 「낱말 풍차」: 레벨 1 밑돌 6(넓은 것부터) · 레벨 2 몸 띠 6(좁아지며 · 창 하나) · 레벨 3 머리(빨간 지붕 · 축 · 날개 넷 X자) · 레벨 4 톱니 6(몸 오른쪽을 타고 오른다) · 레벨 5 방앗간(벽 · 지붕 · 문 · 창 · 밀가루 자루 둘)',
  station: '섬 5 탈것 「종이 기차역」: 레벨 1 선로 6 · 레벨 2 신호기(받침 · 기둥 · 등 상자 · 빨강/노랑/초록 등) · 레벨 3 기차(보일러 · 운전실 · 굴뚝 · 바퀴 셋) · 레벨 4 역(플랫폼 · 벽 · 지붕 · 문 · 창 · 벤치) · 레벨 5 터널(언덕 · 아치돌 다섯)',
  tower: '섬 2 글자 「블록 탑」: 레벨 1~4 층마다 글자 없는 종이 블록 2줄 × 3(위층일수록 12% 작다 · 줄마다 살짝 엇갈림) · 레벨 5 꼭대기(블록 셋 · 빨간 지붕 · 깃대 · 깃발)',
  xylo: '섬 3 소리 기계 「실로폰 다리」: 레벨 1~4 칸마다 기둥 · 상판 · 건반 넷(칸이 오른쪽으로 한 계단씩 높아진다) · 레벨 5 꼭대기 칸(기둥 · 상판 · 채 둘 · 소리 띠 둘)',
  conch:"섬 1 소리 「큰 소라」: 레벨 1 받침(골판지 원판 6층) · 레벨 2 소라 몸(몸통·고리 넷·꼭지) · 레벨 3 바람길(소라 오른쪽에서 나오는 종이 바람 띠 6) · 레벨 4 종 없는 나팔(소라 입구에 꽂힌 마디 6) · 레벨 5 꼭대기 깃발(깃대·삼각 깃 넷·구슬)" }

// 겹 순서: 레벨·유닛 차례 그대로(나중 조각이 위). 단 받침(1)은 나팔(4)보다 아래, 깃발 천(5)은 깃대 위.
export async function assemble(symbol, dir, outDir) {
  const P = await LAYOUTS[symbol](dir)
  // 회전 뒤 크기로 전체 상자
  const items = []
  for (const p of P) {
    const c = await content(path.join(dir, `${p.name}.png`))
    const s = p.w / c.cw
    const W = c.W * s, H = c.H * s
    const r = (p.rot * Math.PI) / 180
    const bw = Math.abs(W * Math.cos(r)) + Math.abs(H * Math.sin(r)), bh = Math.abs(W * Math.sin(r)) + Math.abs(H * Math.cos(r))
    items.push({ ...p, W, H, bw, bh })
  }
  const x0 = Math.min(...items.map((i) => i.x - i.bw / 2)), x1 = Math.max(...items.map((i) => i.x + i.bw / 2))
  const y0 = Math.min(...items.map((i) => i.y - i.bh / 2)), y1 = Math.max(...items.map((i) => i.y + i.bh / 2))
  const f = (0.9 * C) / Math.max(x1 - x0, y1 - y0)
  const ox = C / 2 - ((x0 + x1) / 2) * f, oy = C / 2 - ((y0 + y1) / 2) * f
  fs.mkdirSync(outDir, { recursive: true })
  const rig = { symbol, design: DESIGN[symbol] || '', canvas: [C, C], how: '마친 유닛 수 n → order 의 앞 n 장을 같은 자리(0,0)에 겹친다', order: [], pieces: {} }
  const layers = []
  for (const it of items) {
    const W = Math.max(1, Math.round(it.W * f)), H = Math.max(1, Math.round(it.H * f))
    let buf = await sharp(path.join(dir, `${it.name}.png`)).resize(W, H).png().toBuffer()
    if (it.rot) buf = await sharp(buf).rotate(it.rot, { background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer()
    const m = await sharp(buf).metadata()
    const left = Math.round(ox + it.x * f - m.width / 2), top = Math.round(oy + it.y * f - m.height / 2)
    const file = `u${it.level}-${it.unit}.png`
    // 청록 번짐 정리(cut.mjs 와 같은 규칙) 후 완성 캔버스 한 장으로
    const { data: px, info } = await sharp(buf).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
    for (let i = 0; i < px.length; i += 4) { const t = px[i] + 30 + Math.max(0, Math.abs(px[i + 1] - px[i + 2]) - 40); if (Math.min(px[i + 1], px[i + 2]) > t) { px[i + 1] = Math.min(px[i + 1], t); px[i + 2] = Math.min(px[i + 2], t) } if (px[i + 3] === 0) px[i] = px[i + 1] = px[i + 2] = 0 }
    const clean = await sharp(px, { raw: { width: info.width, height: info.height, channels: 4 } }).png().toBuffer()
    await sharp({ create: { width: C, height: C, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } }).composite([{ input: clean, left, top }]).png().toFile(path.join(outDir, file))
    rig.order.push(file)
    rig.pieces[file] = { level: it.level, unit: it.unit, box: [left, top, m.width, m.height] }
    layers.push(file)
  }
  // 레벨 4(나팔)는 받침 뒤에서 나오도록 받침보다 먼저 그리면 좋지만, 유닛 차례(1→30)를 지키는 것이 계약이다 — 겹 순서 = order.
  fs.writeFileSync(path.join(outDir, 'rig.json'), JSON.stringify(rig, null, 2) + '\n')
  const stack = async (n, file) => sharp({ create: { width: C, height: C, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } }).composite(layers.slice(0, n).map((l) => ({ input: path.join(outDir, l) }))).png().toFile(file)
  await stack(30, path.join(outDir, '_assembled.png'))
  // 진행 띠: 6 · 12 · 18 · 24 · 30 조각
  const strip = []
  for (const [i, n] of [6, 12, 18, 24, 30].entries()) {
    const b = await sharp(await stack(n, path.join(outDir, `_n${n}.tmp.png`)).then(() => path.join(outDir, `_n${n}.tmp.png`))).flatten({ background: '#e8e4dc' }).resize(560).png().toBuffer()
    fs.rmSync(path.join(outDir, `_n${n}.tmp.png`))
    strip.push({ input: b, left: i * 560, top: 0 })
  }
  await sharp({ create: { width: 560 * 5, height: 560, channels: 3, background: '#e8e4dc' } }).composite(strip).png().toFile(path.join(outDir, '_progress.png'))
  return rig
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [sym, dir, out] = process.argv.slice(2)
  const r = await assemble(sym, dir, out)
  console.log(JSON.stringify({ symbol: r.symbol, pieces: r.order.length }))
}

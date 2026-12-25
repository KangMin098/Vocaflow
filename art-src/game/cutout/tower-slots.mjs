// art-src/game/cutout/tower-slots.mjs
// 18회차 — 섬 2 「글자 블록 탑」: 블록 앞면의 빈 크림 종이 칸(글자 자리)을 조립 캔버스에서 재서 rig.json 에 letter_slot 으로 적는다.
//   글자는 그림에 굽지 않는다 — 움직임 공장이 letter_slot {center, size} 위에 글꼴로 글자를 얹는다(도장 기계 놀이).
//   잼: 조각 캔버스(u<레벨>-<유닛>.png)에서 크림색(밝고 채도 낮음) 화소의 가장 큰 덩어리 상자. 블록이 아닌 조각(지붕·깃대·깃발)은 칸이 없다.
// 사용(art-src/game 에서): node cutout/tower-slots.mjs [cutout/tower]
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const sharp = createRequire(path.resolve(HERE, '../../../apps/web/package.json'))('sharp')
const dir = path.resolve(process.argv[2] || path.join(HERE, 'tower'))
const rigFile = path.join(dir, 'rig.json')
const rig = JSON.parse(fs.readFileSync(rigFile, 'utf8'))
const cream = (r, g, b) => r > 215 && g > 205 && b > 180 && Math.max(r, g, b) - Math.min(r, g, b) < 45

for (const name of Object.keys(rig.pieces)) {
  const { data, info } = await sharp(path.join(dir, name)).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  const { width: W, height: H } = info
  const [bx, by, bw, bh] = rig.pieces[name].box
  // 블록 상자 안에서만 본다(가운데 70%) — 가장자리 빛 반사를 칸으로 잡지 않게
  const m = new Uint8Array(W * H)
  for (let y = Math.round(by + bh * 0.1); y < by + bh * 0.95; y++) for (let x = Math.round(bx + bw * 0.05); x < bx + bw * 0.9; x++) {
    const i = (y * W + x) * 4
    if (data[i + 3] > 200 && cream(data[i], data[i + 1], data[i + 2])) m[y * W + x] = 1
  }
  // 가장 큰 연결 덩어리
  const seen = new Uint8Array(W * H); let best = null
  for (let p = 0; p < W * H; p++) {
    if (!m[p] || seen[p]) continue
    const st = [p]; seen[p] = 1; let n = 0, x0 = W, x1 = 0, y0 = H, y1 = 0
    while (st.length) { const q = st.pop(); n++; const x = q % W, y = (q / W) | 0; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y
      for (const r of [q - 1, q + 1, q - W, q + W]) if (r >= 0 && r < W * H && m[r] && !seen[r]) { seen[r] = 1; st.push(r) } }
    if (!best || n > best.n) best = { n, x0, x1, y0, y1 }
  }
  const area = best ? (best.x1 - best.x0 + 1) * (best.y1 - best.y0 + 1) : 0
  // 칸은 블록 앞면의 큰 네모 — 블록 상자의 15% 이상을 차지하고 대체로 찬 덩어리여야 한다(안쪽 그림자 모서리로 70~90%)
  if (best && area > bw * bh * 0.15 && best.n / area > 0.7) {
    rig.pieces[name].letter_slot = { center: [Math.round((best.x0 + best.x1) / 2), Math.round((best.y0 + best.y1) / 2)], size: [best.x1 - best.x0 + 1, best.y1 - best.y0 + 1], note: '빈 크림 종이 칸 — 글자는 글꼴로 얹는다(그림에 굽지 않음)' }
  } else delete rig.pieces[name].letter_slot
  console.log(name, rig.pieces[name].letter_slot ? JSON.stringify(rig.pieces[name].letter_slot.size) : '칸 없음')
}
rig.design = '섬 2 「글자 블록 탑」: 레벨 1~4 층마다 종이 블록 2줄 × 3(앞면마다 빈 크림 글자 자리 · 위층일수록 12% 작다 · 줄마다 살짝 엇갈림) · 레벨 5 꼭대기(글자 자리 블록 셋 · 빨간 지붕 · 깃대 · 깃발)'
rig.letter_slots = '블록 조각마다 letter_slot {center, size}(조립 캔버스 px) — 마친 유닛의 블록에 그 유닛 글자를 글꼴로 얹는다'
fs.writeFileSync(rigFile, JSON.stringify(rig, null, 2) + '\n')

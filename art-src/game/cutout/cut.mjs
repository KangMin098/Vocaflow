// art-src/game/cutout/cut.mjs
// 17회차 — 「조각 판」(codex-sheet.mjs)을 조각 PNG 로 자른다(PLAN.md §0).
// 바탕: 원본 알파가 있으면 그대로, 없으면 청록(#00FFFF) 키(색 거리 → 알파 + 가장자리 청록 번짐 제거).
// 조각: 알파 > 128 연결 성분 중 큰 것부터 · 위→아래 줄, 줄 안 왼→오른 순서로 이름을 붙인다. 개수가 다르면 저장하지 않고 실패.
// 저장: 조각마다 꽉 맞게 자른 뒤 네 변 10% 여백(투명) · 크기는 scale 로 맞춘다(조립 2배 기준).
// 사용(art-src/game 에서): node cutout/cut.mjs <sheet png> <out dir> <name,name,...> [--scale 1] [--tight]
// --tight(18회차 새): 몸 색이 하늘색인 판(새) — 청록 정도 c 대신 순수 #00FFFF 까지의 색 거리로 알파를 정한다(거리 < 40 투명 · > 100 불투명).
//   번짐 제거는 거리 < 100 화소에만. 하늘색 몸(136,209,234 · 거리 ≈ 145)이 반투명·회색이 되던 것.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { createRequire } from 'node:module'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const sharp = createRequire(path.resolve(HERE, '../../../apps/web/package.json'))('sharp')

export async function keyed(file, tight = process.argv.includes('--tight')) {
  const meta = await sharp(file).metadata()
  const { data, info } = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  const { width: w, height: h } = info
  let clear = 0
  for (let i = 3; i < data.length; i += 4) if (data[i] < 16) clear++
  const hasAlpha = meta.hasAlpha && clear / (w * h) > 0.2
  if (!hasAlpha) {
    for (let i = 0; i < data.length; i += 4) {
      const r = data[i], g = data[i + 1], b = data[i + 2]
      // 청록 정도: g·b 가 r 보다 얼마나 큰가(종이 분홍·초록·노랑·남색은 작다)
      // g·b 차이가 크면(파랑·초록) 청록이 아니다 — 파랑 블록·건반이 투명·검게 되던 것(17회차 섬 2·3)
      if (tight) {
        const d = Math.hypot(r, 255 - g, 255 - b)
        const a = d < 40 ? 0 : d > 100 ? 255 : Math.round(255 * (d - 40) / 60)
        data[i + 3] = a
        if (a < 255) { const t = r + 30; data[i + 1] = Math.min(g, t); data[i + 2] = Math.min(b, t) }
        if (a === 0) { data[i] = 0; data[i + 1] = 0; data[i + 2] = 0 }
        continue
      }
      const c = Math.min(g, b) - r - Math.max(0, Math.abs(g - b) - 40)
      const a = c > 150 ? 0 : c > 60 ? Math.round(255 * (150 - c) / 90) : 255
      data[i + 3] = a
      // 청록 번짐 제거: 알파와 상관없이 청록 쪽으로 기운 색은 g·b 를 r 쪽으로 내린다(투명 화소도 — 크기 바꿈 때 번지지 않게)
      if (c > 30) { const t = r + 30; data[i + 1] = Math.min(g, t); data[i + 2] = Math.min(b, t) }
      if (a === 0) { data[i] = 0; data[i + 1] = 0; data[i + 2] = 0 }
    }
  }
  return { data, w, h, keyedFrom: hasAlpha ? 'alpha' : 'cyan' }
}

function components(data, w, h) {
  const lab = new Int32Array(w * h).fill(-1)
  const comps = []
  const st = []
  for (let p = 0; p < w * h; p++) {
    if (lab[p] !== -1 || data[p * 4 + 3] <= 128) continue
    const id = comps.length
    let n = 0, x0 = w, y0 = h, x1 = 0, y1 = 0, sx = 0, sy = 0
    st.push(p); lab[p] = id
    while (st.length) {
      const q = st.pop(); const x = q % w, y = (q / w) | 0
      n++; sx += x; sy += y; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y
      for (const r of [q - 1, q + 1, q - w, q + w]) {
        if (r < 0 || r >= w * h || lab[r] !== -1) continue
        if ((r === q - 1 && x === 0) || (r === q + 1 && x === w - 1)) continue
        if (data[r * 4 + 3] > 128) { lab[r] = id; st.push(r) }
      }
    }
    comps.push({ id, n, x0, y0, x1, y1, cx: sx / n, cy: sy / n })
  }
  return { lab, comps }
}

export async function cut(sheet, outDir, names, scale = 1) {
  const { data, w, h, keyedFrom } = await keyed(sheet)
  const { lab, comps } = components(data, w, h)
  const big = comps.filter((c) => c.n > 0.004 * w * h)
  if (big.length !== names.length) return { ok: false, sheet, keyedFrom, want: names.length, got: big.length, sizes: big.map((c) => c.n) }
  // 줄 나누기: 중심 y 로 정렬 → 앞 조각 높이의 절반보다 크게 벌어지면 새 줄
  const byY = [...big].sort((a, b) => a.cy - b.cy)
  const rows = []
  for (const c of byY) { const row = rows.at(-1); if (row && c.cy - row.at(-1).cy < 0.5 * (row.at(-1).y1 - row.at(-1).y0)) row.push(c); else rows.push([c]) }
  const order = rows.flatMap((r) => r.sort((a, b) => a.cx - b.cx))
  fs.mkdirSync(outDir, { recursive: true })
  const out = []
  for (const [i, c] of order.entries()) {
    const bw = c.x1 - c.x0 + 1, bh = c.y1 - c.y0 + 1
    // 성분 근처 반투명 가장자리까지 포함: 1px 팽창 범위 안의 같은 성분 또는 알파>0 이웃
    const buf = Buffer.alloc(bw * bh * 4)
    for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) {
      const p = (c.y0 + y) * w + (c.x0 + x)
      let mine = lab[p] === c.id
      if (!mine && data[p * 4 + 3] > 0) for (const r of [p - 1, p + 1, p - w, p + w]) if (r >= 0 && r < w * h && lab[r] === c.id) { mine = true; break }
      if (mine) data.copy(buf, (y * bw + x) * 4, p * 4, p * 4 + 4)
    }
    const sw = Math.round(bw * scale), sh = Math.round(bh * scale)
    const mx = Math.round(sw * 0.1), my = Math.round(sh * 0.1)
    const file = path.join(outDir, `${names[i]}.png`)
    await sharp(buf, { raw: { width: bw, height: bh, channels: 4 } }).resize(sw, sh).extend({ top: my, bottom: my, left: mx, right: mx, background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toFile(file)
    out.push({ name: names[i], w: sw + 2 * mx, h: sh + 2 * my, src_box: [c.x0, c.y0, bw, bh] })
  }
  return { ok: true, sheet, keyedFrom, pieces: out }
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [sheet, outDir, names] = process.argv.slice(2)
  const i = process.argv.indexOf('--scale')
  console.log(JSON.stringify(await cut(sheet, outDir, names.split(','), i > 0 ? Number(process.argv[i + 1]) : 1)))
}

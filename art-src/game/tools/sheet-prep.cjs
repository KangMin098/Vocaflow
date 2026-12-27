// art-src/game/tools/sheet-prep.cjs
// 핍 걷기·뛰기 시트(4×4, 흰 바탕) → 투명 바탕 + 칸마다 같은 기준점(발밑 가운데)으로 맞춘 시트(모션 지시 (가) 단계).
//  1) 칸마다 네 귀퉁이에서 흰 바탕을 채워 지운다(색 거리 문턱 + 가장자리 1화소 부드럽게) — 몸 안쪽 흰 부분(모자 줄)은 닿지 않으면 남는다.
//  2) 칸 안 그림 상자의 아래 가운데를 칸의 (가운데, 바닥 6%) 에 옮긴다 — 프레임이 바뀔 때 발이 미끄러지지 않게.
//     뛰기 줄(아래 두 줄)은 발이 뜬 높이가 곧 움직임이라 세로는 옮기지 않고 걷기 줄의 평균 세로 이동만 준다.
//  3) 칸 정보(크기·원래 상자·옮긴 양)를 .json 으로 함께 남긴다(장면이 칸을 잘라 쓴다).
// 실행: node tools/sheet-prep.cjs <입력.png> <출력.png> [열 4] [행 4]
const fs = require('node:fs')
const path = require('node:path')
const sharp = require(require.resolve('sharp', { paths: [path.resolve(__dirname, '../../../apps/web')] }))

;(async () => {
  const [src, out, colsA = '4', rowsA = '4'] = process.argv.slice(2)
  const cols = Number(colsA), rows = Number(rowsA)
  const { data, info } = await sharp(src).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  const W = info.width, H = info.height
  const cw = Math.floor(W / cols), ch = Math.floor(H / rows)
  // 칸 위에 머리 여백을 더한다(정렬로 위로 옮긴 모자 끝이 칸 밖으로 잘리지 않게 — 9차 판정)
  const HEAD = 28, och = ch + HEAD
  const outBuf = Buffer.alloc(cw * cols * och * rows * 4)
  const OW = cw * cols
  const cells = []
  const white = i => { const r = data[i], g = data[i + 1], b = data[i + 2]; return r > 232 && g > 232 && b > 228 && Math.max(r, g, b) - Math.min(r, g, b) < 18 }
  let walkDy = []
  for (let cy = 0; cy < rows; cy++) for (let cx = 0; cx < cols; cx++) {
    const x0 = cx * cw, y0 = cy * ch
    const bg = new Uint8Array(cw * ch)
    const st = []
    const push = (x, y) => { const k = y * cw + x; if (bg[k]) return; if (!white(((y0 + y) * W + x0 + x) * 4)) return; bg[k] = 1; st.push(k) }
    for (let x = 0; x < cw; x++) { push(x, 0); push(x, ch - 1) }
    for (let y = 0; y < ch; y++) { push(0, y); push(cw - 1, y) }
    while (st.length) { const k = st.pop(); const x = k % cw, y = (k / cw) | 0; if (x > 0) push(x - 1, y); if (x < cw - 1) push(x + 1, y); if (y > 0) push(x, y - 1); if (y < ch - 1) push(x, y + 1) }
    let bx0 = cw, by0 = ch, bx1 = -1, by1 = -1
    for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) if (!bg[y * cw + x]) { bx0 = Math.min(bx0, x); bx1 = Math.max(bx1, x); by0 = Math.min(by0, y); by1 = Math.max(by1, y) }
    const jump = cy >= rows / 2
    const dx = Math.round(cw / 2 - (bx0 + bx1) / 2)
    const dy = jump ? Math.round(walkDy.reduce((a, b) => a + b, 0) / Math.max(1, walkDy.length)) : Math.round(och * 0.94 - by1)
    if (!jump) walkDy.push(dy)
    for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) {
      const k = y * cw + x
      if (bg[k]) continue
      // 바탕에 닿은 가장자리 화소는 반투명(흰 테 줄이기)
      const edge = (x > 0 && bg[k - 1]) || (x < cw - 1 && bg[k + 1]) || (y > 0 && bg[k - cw]) || (y < ch - 1 && bg[k + cw])
      const tx = x + dx, ty = y + dy
      if (tx < 0 || ty < 0 || tx >= cw || ty >= och) continue
      const si = ((y0 + y) * W + x0 + x) * 4, ti = ((cy * och + ty) * OW + cx * cw + tx) * 4
      outBuf[ti] = data[si]; outBuf[ti + 1] = data[si + 1]; outBuf[ti + 2] = data[si + 2]; outBuf[ti + 3] = edge ? 140 : 255
    }
    cells.push({ i: cy * cols + cx, box: [bx0, by0, bx1, by1], shift: [dx, dy] })
  }
  await sharp(outBuf, { raw: { width: OW, height: och * rows, channels: 4 } }).png().toFile(out)
  const meta = { source: path.basename(src), cols, rows, cell: [cw, och], anchor: [0.5, 0.94], frames: { walk: [0, 1, 2, 3, 4, 5, 6, 7], jump: [8, 9, 10, 11, 12, 13, 14, 15] }, cells }
  fs.writeFileSync(out.replace(/\.png$/, '.json'), JSON.stringify(meta, null, 1))
  console.log(JSON.stringify({ out, cell: [cw, och], shifts: cells.map(c => c.shift) }))
})()

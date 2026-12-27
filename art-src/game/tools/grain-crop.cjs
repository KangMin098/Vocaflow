// art-src/game/tools/grain-crop.cjs
// 3차 지시 §2 — 오린 종이 면(CutPaper)에 얹을 종이 결: 판정 통과한 생성 종이(R3/prop-tag.png — 넓은 카드 면. 리본은 조각이 134px 뿐이라 늘린 반복 무늬가 보였다)의 안쪽(불투명)에서 정사각 조각을 오려
// 무채색으로 바꾸고(곱하기용 · 밝기 225~255) 반 칸 밀린 사본과 섞어 이음매 없는 타일로 만든다 → R3/paper-grain.png(512×512).
// 실행: node tools/grain-crop.cjs [원본=R3/prop-tag.png]
const path = require('node:path')
const sharp = require(require.resolve('sharp', { paths: [path.resolve(__dirname, '../../../apps/web')] }))
const GAME = path.resolve(__dirname, '..')
;(async () => {
  const src = path.join(GAME, process.argv[2] ?? 'R3/prop-tag.png')
  const { data, info } = await sharp(src).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  const W = info.width, H = info.height
  // 가장 큰 불투명 정사각(가운데 줄을 따라 찾는다)
  const opaque = (x, y) => data[(y * W + x) * 4 + 3] > 250
  let best = null
  for (let side = Math.min(W, H); side >= 96 && !best; side -= 16) {
    for (let y = 0; y + side <= H && !best; y += 8) for (let x = Math.round(W * 0.2); x + side <= W * 0.8 && !best; x += 8) {
      let ok = true
      for (let k = 0; k <= 8 && ok; k++) for (let j = 0; j <= 8 && ok; j++) if (!opaque(x + Math.round((side - 1) * k / 8), y + Math.round((side - 1) * j / 8))) ok = false
      if (ok) best = { x, y, side }
    }
  }
  if (!best) throw new Error('no opaque square')
  // 이음매 없는 타일: 반 칸 밀어 놓은 사본과 가장자리 쪽으로 갈수록 섞는다(거울 붙이기는 십자 무늬가 보여 판정 탈락 — batch11-r1).
  // 곱하기용 밝기 225~255(대비가 너무 낮으면 결이 안 보인다 — 같은 판정).
  // 이음매 없는 타일(반복 없음): 조각을 N+M 으로 키우고, 앞쪽 M 줄을 「N 칸 뒤의 여백 M 줄」과 섞는다.
  // T(0)=A(N) 이고 T(N-1)=A(N-1) 이라 감싸도 이어진다. 반 칸 밀린 자기 사본과 섞으면 반 칸 주기가 생긴다(r2 판정 탈락).
  const M = Math.round(best.side * 0.2), N = best.side - M, S = N + M
  const A = await sharp(src).extract({ left: best.x, top: best.y, width: S, height: S }).greyscale().removeAlpha().raw().toBuffer()
  const X = new Float64Array(N * S) // 가로 먼저: N×S
  for (let y = 0; y < S; y++) for (let x = 0; x < N; x++) {
    const w = x < M ? x / M : 1
    X[y * N + x] = A[y * S + x] * w + (x < M ? A[y * S + x + N] * (1 - w) : 0)
  }
  const t0 = new Float64Array(N * N) // 세로: N×N
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const w = y < M ? y / M : 1
    t0[y * N + x] = X[y * N + x] * w + (y < M ? X[(y + N) * N + x] * (1 - w) : 0)
  }
  // 512 로 키운다(감싸 이어짐은 크기를 바꿔도 유지 — 가장자리 보간만 감싼 값으로)
  const t = new Float64Array(512 * 512)
  for (let y = 0; y < 512; y++) for (let x = 0; x < 512; x++) {
    const fx = (x * N) / 512, fy = (y * N) / 512, x0 = Math.floor(fx), y0 = Math.floor(fy), ax = fx - x0, ay = fy - y0
    const g = (i, j) => t0[((j % N) * N) + (i % N)]
    t[y * 512 + x] = g(x0, y0) * (1 - ax) * (1 - ay) + g(x0 + 1, y0) * ax * (1 - ay) + g(x0, y0 + 1) * (1 - ax) * ay + g(x0 + 1, y0 + 1) * ax * ay
  }
  const N2 = 512
  let mean = 0; for (const v of t) mean += v; mean /= t.length
  let sd = 0; for (const v of t) sd += (v - mean) ** 2; sd = Math.sqrt(sd / t.length) || 1
  const out = Buffer.alloc(512 * 512)
  for (let y = 0; y < 512; y++) for (let x = 0; x < 512; x++) {
    const z = (t[y * N2 + x] - mean) / sd // 평균 240 · ±3σ 가 225~255
    out[y * 512 + x] = Math.max(222, Math.min(255, Math.round(240 + z * 5)))
  }
  await sharp(out, { raw: { width: 512, height: 512, channels: 1 } }).png().toFile(path.join(GAME, 'R3/paper-grain.png'))
  console.log('grain from', best)
})()

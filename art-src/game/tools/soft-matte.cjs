// art-src/game/tools/soft-matte.cjs
// 3차 — 생성 그림의 가장자리를 부드럽게 다시 자른다(defringe 의 문턱 자르기가 계단진 가장자리와 밝은 그림자 얼룩을 남길 때).
//  1) 종이 본체 가림(mask): 원래 알파 ≥ solid · 밝기 V ≥ 85 이고 「채도(HSV) ≥ sMin 또는 V ≥ vMin」인 화소.
//     생성기가 구운 그림자·빛 번짐(올리브·황갈색, 채도 낮고 밝기 중간)과 반투명 띠는 본체가 아니다.
//  2) 가림을 sigma px 로 흐려 0~1 덮임 c 를 만든다(2~3px 부드러운 띠 — 계단 없음).
//  3) 본체 아닌 화소(원래 알파 ≥ 24)는 거의 검은 반투명 접지 그림자(12,14,10 · 알파 = 원래 × 0.38 × 본체 가까움). 먼 번짐은 0 으로 옅어진다.
//  4) 합성: 알파 = c·255 + (1−c)·그림자 알파, 색 = 본체 색과 그림자 색을 덮임 비율로 섞는다. 본체 색이 없는 띠는 가까운 본체 색 대신 원래 색.
// 실행: node tools/soft-matte.cjs <원본.png> <출력.png> [sigma=0.9]
const path = require('node:path')
const sharp = require(require.resolve('sharp', { paths: [path.resolve(__dirname, '../../../apps/web')] }))
const [src, out, sgA] = process.argv.slice(2)
const sigma = Number(sgA ?? 0.9)
const solid = 200, sMin = 0.5, vMin = 185, vDark = 0 // vDark 85 는 진한 초록 잎에 구멍을 냈다 — 끔(그림자는 반투명 띠에서만)
const SH = [12, 14, 10], SH_A = 0.38, NEAR = 6, MIN_A = 24 // 그림자 = 거의 검은 중성색(세기는 알파로 — 어두운 바탕을 밝히지 않는다)
;(async () => {
  const { data, info } = await sharp(src).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  const W = info.width, H = info.height, N = W * H
  const mask = new Uint8Array(N)
  let body = 0, shadow = 0
  for (let i = 0; i < N; i++) {
    const r = data[i * 4], g = data[i * 4 + 1], b = data[i * 4 + 2], a = data[i * 4 + 3]
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b), s = mx ? (mx - mn) / mx : 0
    // 아주 어두운 화소(V < vDark)는 채도가 높아도 구운 그림자다(잎 아래 진한 올리브 띠 — 판정 r3)
    if (a >= solid && mx >= vDark && (s >= sMin || mx >= vMin)) { mask[i] = 255; body++ } else if (a > 0) shadow++
  }
  // 한 채널을 흐리면 sharp 가 3채널로 돌려줄 수 있다 — 채널 수로 읽는다
  const blur1 = async (sg) => { const r = await sharp(Buffer.from(mask), { raw: { width: W, height: H, channels: 1 } }).blur(sg).raw().toBuffer({ resolveWithObject: true }); const ch = r.info.channels; const v = new Uint8Array(N); for (let i = 0; i < N; i++) v[i] = r.data[i * ch]; return v }
  const soft = await blur1(sigma)
  // 접지 그림자는 본체 곁(약 NEAR px 안)에만 — 원본 아래쪽의 옅은 번짐·줄무늬가 그림자 덩어리로 남지 않게
  const near = await blur1(NEAR / 2)
  const o = Buffer.alloc(N * 4)
  let semi = 0, opaque = 0
  for (let i = 0; i < N; i++) {
    // 덮임: 본체 안쪽은 1, 밖은 흐린 값(본체를 깎지 않는다)
    const c = mask[i] ? 1 : soft[i] / 255
    const a0 = data[i * 4 + 3]
    // 본체에서 멀어질수록 부드럽게 옅어진다(끊긴 계단 없음)
    const fade = Math.min(1, near[i] / 60)
    const sa = a0 >= MIN_A && !mask[i] ? Math.min(255, a0 * SH_A) * fade : 0
    const A = c * 255 + (1 - c) * sa
    if (A < 1) continue
    // 본체 몫 색: 본체 화소면 제 색, 띠면 원래 색(원래가 투명이면 그림자 색)
    // 본체 몫 색: 본체 화소면 제 색. 본체 밖 띠는 가장 가까운 본체 색을 모르므로 그림자 색(원래 색을 섞으면 올리브 띠가 남는다 — 판정 r3)
    const pc = mask[i] ? [data[i * 4], data[i * 4 + 1], data[i * 4 + 2]] : SH
    const wb = (c * 255) / A
    for (let k = 0; k < 3; k++) o[i * 4 + k] = Math.round(pc[k] * wb + SH[k] * (1 - wb))
    o[i * 4 + 3] = Math.round(A)
    if (o[i * 4 + 3] === 255) opaque++; else semi++
  }
  await sharp(o, { raw: { width: W, height: H, channels: 4 } }).png().toFile(out)
  console.log(JSON.stringify({ src, out, sigma, body, shadow, semi, opaque }))
})()

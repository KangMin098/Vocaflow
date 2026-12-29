// world-src/review/segment.mjs
// 정본 낱말 원화(story/masters, 배경 있음)에서 「그 물건」만 오려 낸다.
//   ① Gemini 에게 물건 둘레 상자(box_2d)만 묻는다 — 짧은 응답(분할 마스크 응답은 3분 넘게 걸려 못 썼다, 2026-12-25).
//   ② 이 PC 에서: 원화 테두리의 배경 색(하늘·풀·벽·탁자)을 모으고, 테두리에서 이어진 「배경 같은」 화소를 채운다.
//      남은 덩어리 중 상자 안의 가장 큰 것 = 물건. 물건 안의 구멍 중 배경 색과 같은 것(컵 손잡이 안 하늘)도 배경으로 뺀다.
// 결과: world-src/build/masters-cut/<낱말>.png(RGBA, 원화 크기 · 물건 밖 알파 0) + <낱말>.json + <낱말>.check.png(눈 확인용).
//   node --env-file=<.env.local> world-src/review/segment.mjs [낱말…]
// 그림을 새로 그리게 하지 않는다. 열쇠는 x-goog-api-key 머리로만 보낸다(gemini.mjs).
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { generate, imagePart, loadSharp, resolveModel } from './gemini.mjs'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.join(HERE, '..')
const MASTERS = 'D:/workspace/Vocaflow-play-papercut/art-src/game/story/masters'
const OUT = path.join(ROOT, 'build', 'masters-cut')
const WORDS = ['sun', 'moon', 'star', 'rain', 'book', 'cup', 'hat', 'egg', 'box', 'bed', 'bag', 'shoe', 'cat', 'dog', 'bird', 'fish', 'ball', 'cake', 'tree', 'door']
const sharp = loadSharp()
const WORK = 768 // 오려 내기는 이 폭에서 하고 원본 크기로 키운다

const PROMPT = (w) =>
  `Find the single main object that shows "${w}" in this picture — the whole object with all its parts (handle, laces, trunk, tail, legs…), ` +
  `but not the ground, sky, table, background decorations or cast shadows. For "rain" the object is the group of all rain drops. ` +
  `Return JSON {"box_2d": [y0, x0, y1, x1]} normalised to 0-1000.`

async function askBox(key, model, w, jpg) {
  const body = {
    contents: [{ role: 'user', parts: [{ text: PROMPT(w) }, imagePart('x.jpg', jpg, 'image/jpeg')] }],
    generationConfig: {
      temperature: 0,
      responseMimeType: 'application/json',
      responseSchema: { type: 'OBJECT', properties: { box_2d: { type: 'ARRAY', items: { type: 'INTEGER' } } }, required: ['box_2d'] },
    },
  }
  const fetchImpl = (url, opt) => fetch(url, { ...opt, signal: AbortSignal.timeout(120000) })
  const r = await generate({ key, model, body, fetchImpl, retries: 2 })
  const b = r.json?.box_2d
  if (!Array.isArray(b) || b.length !== 4) throw new Error('상자 응답이 이상하다')
  return { box: b, model: r.modelVersion }
}

const d2 = (a, i, c) => (a[i] - c[0]) ** 2 + (a[i + 1] - c[1]) ** 2 + (a[i + 2] - c[2]) ** 2

function kmeans(px, k) {
  // 결정적: 처음 중심은 고르게 떨어진 표본
  const n = px.length / 3
  let C = Array.from({ length: k }, (_, j) => {
    const i = Math.floor(((j + 0.5) / k) * n) * 3
    return [px[i], px[i + 1], px[i + 2]]
  })
  for (let it = 0; it < 12; it++) {
    const S = C.map(() => [0, 0, 0, 0])
    for (let i = 0; i < px.length; i += 3) {
      let b = 0
      let bd = Infinity
      for (let j = 0; j < C.length; j++) {
        const d = d2(px, i, C[j])
        if (d < bd) (bd = d), (b = j)
      }
      S[b][0] += px[i]
      S[b][1] += px[i + 1]
      S[b][2] += px[i + 2]
      S[b][3]++
    }
    C = S.filter((s) => s[3] > 0).map((s) => [s[0] / s[3], s[1] / s[3], s[2] / s[3]])
  }
  return C
}

function segment(rgb, W, H, box) {
  const [bx0, by0, bx1, by1] = box
  // 배경 표본: 상자 바깥 전부(+ 테두리)
  const samp = []
  for (let y = 0; y < H; y += 2)
    for (let x = 0; x < W; x += 2) {
      const inBox = x >= bx0 && x <= bx1 && y >= by0 && y <= by1
      if (!inBox) {
        const i = (y * W + x) * 3
        samp.push(rgb[i], rgb[i + 1], rgb[i + 2])
      }
    }
  const C = kmeans(Uint8Array.from(samp), 10)
  const near = (i) => {
    let bd = Infinity
    for (const c of C) bd = Math.min(bd, d2(rgb, i, c))
    return Math.sqrt(bd)
  }
  const bgDist = new Float32Array(W * H)
  for (let p = 0; p < W * H; p++) bgDist[p] = near(p * 3)
  // 테두리에서 채우기: 배경 중심과 가깝거나(T1), 이미 배경인 이웃과 아주 비슷하고(T2) 중심과 그럭저럭 가까우면(T3)
  const T1 = 34
  const T2 = 7
  const T3 = 62
  const bg = new Uint8Array(W * H)
  const q = new Int32Array(W * H)
  let qh = 0
  let qt = 0
  const push = (p) => {
    bg[p] = 1
    q[qt++] = p
  }
  for (let x = 0; x < W; x++) {
    for (const y of [0, H - 1]) if (!bg[y * W + x] && bgDist[y * W + x] < T3) push(y * W + x)
  }
  for (let y = 0; y < H; y++) {
    for (const x of [0, W - 1]) if (!bg[y * W + x] && bgDist[y * W + x] < T3) push(y * W + x)
  }
  // 상자 밖은 모두 배경 씨앗
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) if (!(x >= bx0 - 2 && x <= bx1 + 2 && y >= by0 - 2 && y <= by1 + 2) && !bg[y * W + x]) push(y * W + x)
  while (qh < qt) {
    const p = q[qh++]
    const x = p % W
    const y = (p / W) | 0
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx
      const ny = y + dy
      if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue
      const np = ny * W + nx
      if (bg[np]) continue
      const dn = bgDist[np]
      const step = Math.sqrt(d2(rgb, np * 3, [rgb[p * 3], rgb[p * 3 + 1], rgb[p * 3 + 2]]))
      if (dn < T1 || (step < T2 && dn < T3)) push(np)
    }
  }
  // 물건 = 배경 아닌 화소 중 상자 안 가장 큰 덩어리
  const lab = new Int32Array(W * H).fill(-1)
  let best = -1
  let bestN = 0
  let nlab = 0
  for (let p = 0; p < W * H; p++) {
    if (bg[p] || lab[p] >= 0) continue
    let n = 0
    qh = qt = 0
    q[qt++] = p
    lab[p] = nlab
    while (qh < qt) {
      const c = q[qh++]
      n++
      const x = c % W
      const y = (c / W) | 0
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx
        const ny = y + dy
        if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue
        const np = ny * W + nx
        if (bg[np] || lab[np] >= 0) continue
        lab[np] = nlab
        q[qt++] = np
      }
    }
    if (n > bestN) (bestN = n), (best = nlab)
    nlab++
  }
  const keepAll = new Uint8Array(W * H)
  // 비처럼 여러 조각인 물건: 상자 안의 덩어리 중 큰 것(가장 큰 것의 5% 이상)을 모두 남긴다
  const sizes = new Map()
  for (let p = 0; p < W * H; p++) if (lab[p] >= 0) sizes.set(lab[p], (sizes.get(lab[p]) ?? 0) + 1)
  for (let p = 0; p < W * H; p++) if (lab[p] >= 0 && (lab[p] === best || sizes.get(lab[p]) >= bestN * 0.05)) keepAll[p] = 1
  // 물건 안의 구멍: 배경 색과 아주 가까운 덩어리(컵 손잡이 안 하늘)는 크기가 0.15% 이상이면 배경으로 뺀다
  const TH = 22
  const seen = new Uint8Array(W * H)
  for (let p = 0; p < W * H; p++) {
    if (!keepAll[p] || seen[p] || bgDist[p] >= TH) continue
    qh = qt = 0
    q[qt++] = p
    seen[p] = 1
    while (qh < qt) {
      const c = q[qh++]
      const x = c % W
      const y = (c / W) | 0
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx
        const ny = y + dy
        if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue
        const np = ny * W + nx
        if (seen[np] || !keepAll[np] || bgDist[np] >= TH) continue
        seen[np] = 1
        q[qt++] = np
      }
    }
    if (qt >= W * H * 0.0015) for (let i = 0; i < qt; i++) keepAll[q[i]] = 0
  }
  return keepAll
}

async function one(key, model, w) {
  const src = path.join(MASTERS, `${w}.png`)
  if (!fs.existsSync(src)) return { word: w, skip: 'no master' }
  const meta = await sharp(src).metadata()
  const W0 = meta.width
  const H0 = meta.height
  const jpg = await sharp(src).resize(WORK).jpeg({ quality: 90 }).toBuffer()
  const t0 = Date.now()
  const { box, model: mv } = await askBox(key, model, w, jpg)
  const W = WORK
  const H = Math.round((H0 * WORK) / W0)
  const [y0, x0, y1, x1] = box
  const bb = [Math.round((x0 / 1000) * W), Math.round((y0 / 1000) * H), Math.round((x1 / 1000) * W), Math.round((y1 / 1000) * H)]
  const rgb = await sharp(src).resize(W, H).removeAlpha().raw().toBuffer()
  const keep = segment(rgb, W, H, bb)
  let on = 0
  const a = Buffer.alloc(W * H)
  for (let p = 0; p < W * H; p++) if (keep[p]) (a[p] = 255), on++
  // 원본 크기로: 알파를 키우고 살짝 흐려 가장자리를 부드럽게, 그다음 다시 경계를 세운다
  const alpha = await sharp(a, { raw: { width: W, height: H, channels: 1 } }).resize(W0, H0).blur(1.2).threshold(128).extractChannel(0).raw().toBuffer()
  const full = await sharp(src).removeAlpha().raw().toBuffer()
  const rgba = Buffer.alloc(W0 * H0 * 4)
  for (let i = 0; i < W0 * H0; i++) {
    rgba[i * 4] = full[i * 3]
    rgba[i * 4 + 1] = full[i * 3 + 1]
    rgba[i * 4 + 2] = full[i * 3 + 2]
    rgba[i * 4 + 3] = alpha[i] > 127 ? 255 : 0
  }
  fs.mkdirSync(OUT, { recursive: true })
  const outPng = path.join(OUT, `${w}.png`)
  await sharp(rgba, { raw: { width: W0, height: H0, channels: 4 } }).png().toFile(outPng)
  await sharp(outPng).flatten({ background: '#ff00ff' }).resize(480).jpeg({ quality: 80 }).toFile(path.join(OUT, `${w}.check.jpg`))
  const pxBox = [Math.round((x0 / 1000) * W0), Math.round((y0 / 1000) * H0), Math.round(((x1 - x0) / 1000) * W0), Math.round(((y1 - y0) / 1000) * H0)]
  const info = { word: w, model: mv, box_px: pxBox, secs: Math.round((Date.now() - t0) / 1000), size: [W0, H0], box_2d: box, area: +(on / (W * H)).toFixed(3) }
  fs.writeFileSync(path.join(OUT, `${w}.json`), JSON.stringify(info, null, 1))
  return info
}

async function main() {
  const key = process.env.GEMINI_API_KEY
  const model = await resolveModel({ key })
  const words = process.argv.slice(2).length ? process.argv.slice(2) : WORDS
  for (const w of words) {
    try {
      console.log('RESULT ' + JSON.stringify(await one(key, model, w)))
    } catch (e) {
      console.log('RESULT ' + JSON.stringify({ word: w, fail: String(e?.message ?? e).slice(0, 200) }))
    }
  }
}
main()

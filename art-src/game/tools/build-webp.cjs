// art-src/game/tools/build-webp.cjs
// ledger.json 의 통과 그림만 앱용 webp 로 바꾼다 → apps/web/public/kids/papercut/<id>.webp
// 투명 그림: 알파 테두리로 잘라(여백 2%) 긴 변을 크기 등급에 맞춘다. 배경(불투명): 원본 크기 유지.
// 끝에 apps/web/src/components/kids/papercut/game-art/assets.generated.ts 를 쓴다(그림 이름표 → 주소·크기).
const fs = require('node:fs')
const path = require('node:path')
const ROOT = path.resolve(__dirname, '../../..')
const sharp = require(require.resolve('sharp', { paths: [path.join(ROOT, 'apps/web')] }))
const GAME = path.resolve(__dirname, '..')
const OUT = path.join(ROOT, 'apps/web/public/kids/papercut')
const GEN = path.join(ROOT, 'apps/web/src/components/kids/papercut/game-art/assets.generated.ts')

/** 긴 변 크기(px) — 화면에서 가장 크게 그려지는 크기의 약 2배 */
function sizeFor(id) {
  if (id.startsWith('pip-pose')) return 720
  if (id.startsWith('home-') || id.startsWith('map-island')) return 720
  if (id.startsWith('map-cloud') || id.startsWith('prop-')) return 512
  if (id === 'map-boat' || id.startsWith('flag-')) return 400
  if (id.startsWith('node-')) return 320
  return 640
}
// 같은 몸의 다른 칸(입 모양·눈 감기) — 바탕 자세와 똑같이 잘라 같은 크기로 줄여야 바꿔 끼울 때 몸이 안 튄다
// 같은 몸·같은 캔버스 묶음은 바탕 그림의 상자로 함께 자른다(입 모양 = 핍 바탕 자세 · 나무 1~5단계 = 6단계: grid-cut --common 캔버스라 같은 축척으로 자라 보인다)
const FRAME_OF = (id) => (/^pip-(mouth-|eyes-closed)/.test(id) ? 'pip-pose-idle' : /^tree-stage-[1-5]$/.test(id) ? 'tree-stage-6' : null)
async function cropBox(src) {
  const { data, info } = await sharp(src).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  let x0 = info.width, y0 = info.height, x1 = 0, y1 = 0
  for (let y = 0; y < info.height; y++) for (let x = 0; x < info.width; x++) {
    if (data[(y * info.width + x) * 4 + 3] > 12) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y }
  }
  const pad = Math.round(Math.max(x1 - x0, y1 - y0) * 0.02)
  const left = Math.max(0, x0 - pad), top = Math.max(0, y0 - pad)
  return { left, top, width: Math.min(info.width, x1 + pad + 1) - left, height: Math.min(info.height, y1 + pad + 1) - top }
}
const OPAQUE = (id) => /^(map-sea-bg|island1-level-map|island1-path-map|island2-level-map|home1-far|stage-)/.test(id)
const LAYER = (id) => /^home1-(mid|front)$/.test(id) // 투명이지만 화면 전체 층 — 자르지 않는다

;(async () => {
  const ledger = JSON.parse(fs.readFileSync(path.join(GAME, 'ledger.json'), 'utf8'))
  fs.mkdirSync(OUT, { recursive: true })
  const assets = {}
  let total = 0
  for (const e of ledger.entries) {
    // 이야기 쪽(묶음 S)은 story/export-web.mjs 가 따로 내보낸다(앱 그림 목록에 넣지 않는다)
    if (e.batch === 'ref' || e.batch === 'S' || e.verdict !== 'pass' || !e.exists) continue
    const src = path.join(GAME, e.file)
    const dest = path.join(OUT, `${e.id}.webp`)
    let img = sharp(src)
    const meta = await img.metadata()
    if (OPAQUE(e.id)) {
      img = img.removeAlpha().webp({ quality: 80 })
    } else if (LAYER(e.id)) {
      img = img.webp({ quality: 80, alphaQuality: 85 })
    } else {
      // 알파 테두리 자르기(같은 몸의 칸은 바탕 자세의 상자 그대로)
      const base = FRAME_OF(e.id) && ledger.entries.find(x => x.id === FRAME_OF(e.id) && x.verdict === 'pass' && x.exists)
      const { left, top, width, height } = await cropBox(base ? path.join(GAME, base.file) : src)
      const long = sizeFor(base ? base.id : e.id)
      img = sharp(src).extract({ left, top, width, height }).resize({ width: width >= height ? long : undefined, height: height > width ? long : undefined, withoutEnlargement: true }).webp({ quality: 82, alphaQuality: 90 })
    }
    await img.toFile(dest)
    const m = await sharp(dest).metadata()
    const bytes = fs.statSync(dest).size
    total += bytes
    assets[e.id] = { src: `/kids/papercut/${e.id}.webp`, w: m.width, h: m.height, bytes, source: { w: meta.width, h: meta.height } }
    console.log(`${e.id.padEnd(24)} ${m.width}x${m.height} ${(bytes / 1024).toFixed(0)}KB`)
  }
  // 핍 걷기·뛰기 시트(4×4 칸) — 원장 항목이 아니라 판정 파일에서 마지막 판정이 pass 인 시도만(칸 크기를 지키려고 자르지 않는다)
  {
    const verdicts = {}
    for (const f of fs.readdirSync(path.join(GAME, 'judge')).filter(f => f.endsWith('.json')).sort()) {
      const j = JSON.parse(fs.readFileSync(path.join(GAME, 'judge', f), 'utf8'))
      for (const [k, v] of Object.entries(j)) if (k.startsWith('pip-sheet-walk-jump') && v && v.verdict) verdicts[k] = v.verdict
    }
    const best = Object.keys(verdicts).filter(k => verdicts[k] === 'pass').sort().pop()
    if (best) {
      const file = path.join(GAME, 'B', `${best}.png`)
      const dest = path.join(OUT, 'pip-sheet-walk.webp')
      await sharp(file).webp({ quality: 82, alphaQuality: 90 }).toFile(dest)
      const m = await sharp(dest).metadata()
      const bytes = fs.statSync(dest).size
      total += bytes
      assets['pip-sheet-walk'] = { src: '/kids/papercut/pip-sheet-walk.webp', w: m.width, h: m.height, bytes }
      console.log(`${'pip-sheet-walk'.padEnd(24)} ${m.width}x${m.height} ${(bytes / 1024).toFixed(0)}KB (${best})`)
    }
  }
  // Independently delivered files already have accepted encodings; retain their exact bytes.
  Object.assign(assets, require('./register-reviewed.cjs').reviewedAssets())
  // 통과에서 빠진 옛 webp 는 지운다(앱이 낡은 그림을 쓰지 않게)
  for (const f of fs.readdirSync(OUT)) if (f.endsWith('.webp') && !assets[f.replace(/\.webp$/, '')]) fs.unlinkSync(path.join(OUT, f))
  const lines = Object.entries(assets).map(([k, a]) => `  '${k}': { src: '${a.src}', w: ${a.w}, h: ${a.h}, bytes: ${a.bytes} },`)
  fs.writeFileSync(
    GEN,
    `// apps/web/src/components/kids/papercut/game-art/assets.generated.ts\n// 생성물 — art-src/game/tools/build-webp.cjs 가 ledger.json 의 통과 그림으로 쓴다. 손으로 고치지 않는다.\nexport const GAME_ASSETS = {\n${lines.join('\n')}\n} as const\nexport type GameAssetKey = keyof typeof GAME_ASSETS\n`,
  )
  console.log(`assets ${Object.keys(assets).length} · total ${(total / 1024).toFixed(0)}KB`)
})()

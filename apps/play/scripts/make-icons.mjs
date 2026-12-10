// apps/play/scripts/make-icons.mjs
// 안드로이드 앱 아이콘·시작 화면을 우리 캐릭터(모루) 원화에서 만든다 — 기본 Capacitor 로고를 쓰지 않는다.
// 다시 실행해도 같은 결과(덮어쓰기). 원화: apps/web/public/kids/pip-happy-v2.webp
// 실행: node scripts/make-icons.mjs   (sharp 는 web 의 next 가 이미 가진 것을 쓴다)
import { createRequire } from 'node:module'
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const require = createRequire(join(here, '../../web/package.json'))
const sharp = require('sharp')

const SOURCE = join(here, '../../web/public/kids/pip-happy-v2.webp')
const RES = join(here, '../android/app/src/main/res')
const SEA = '#a5e4e3'
const DENSITY = { mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 }

/** 캐릭터를 정사각 바탕 가운데에 놓는다(ratio = 바탕 대비 캐릭터 높이). */
async function compose(size, ratio, { round = false, background = SEA } = {}) {
  const art = await sharp(SOURCE).trim().resize({ height: Math.round(size * ratio), width: Math.round(size * ratio), fit: 'inside' }).png().toBuffer()
  let image = sharp({ create: { width: size, height: size, channels: 4, background: background ?? { r: 0, g: 0, b: 0, alpha: 0 } } }).composite([{ input: art, gravity: 'center' }])
  if (round) {
    const mask = Buffer.from(`<svg width="${size}" height="${size}"><circle cx="${size / 2}" cy="${size / 2}" r="${size / 2}"/></svg>`)
    image = sharp(await image.png().toBuffer()).composite([{ input: mask, blend: 'dest-in' }])
  }
  return image.png().toBuffer()
}

function save(path, buffer) { mkdirSync(dirname(path), { recursive: true }); writeFileSync(path, buffer) }

for (const [name, scale] of Object.entries(DENSITY)) {
  const icon = Math.round(48 * scale), adaptive = Math.round(108 * scale)
  save(join(RES, `mipmap-${name}/ic_launcher.png`), await compose(icon, 0.82))
  save(join(RES, `mipmap-${name}/ic_launcher_round.png`), await compose(icon, 0.78, { round: true }))
  // 적응형 아이콘: 바깥 1/3 은 잘릴 수 있어 안전 영역(66dp) 안에 캐릭터를 둔다.
  save(join(RES, `mipmap-${name}/ic_launcher_foreground.png`), await compose(adaptive, 0.58, { background: null }))
}
writeFileSync(join(RES, 'values/ic_launcher_background.xml'), `<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">${SEA.toUpperCase()}</color>\n</resources>\n`)

// 시작 화면(앱이 웹 화면을 띄우기 전 잠깐): 섬 바다색 바탕에 모루.
const SPLASH = { mdpi: [480, 320], hdpi: [800, 480], xhdpi: [1280, 720], xxhdpi: [1600, 960], xxxhdpi: [1920, 1280] }
for (const [name, [long, short]] of Object.entries(SPLASH)) {
  for (const [orient, w, h] of [['land', long, short], ['port', short, long]]) {
    const art = await sharp(SOURCE).trim().resize({ height: Math.round(Math.min(w, h) * 0.5), fit: 'inside' }).png().toBuffer()
    save(join(RES, `drawable-${orient}-${name}/splash.png`), await sharp({ create: { width: w, height: h, channels: 4, background: SEA } }).composite([{ input: art, gravity: 'center' }]).png().toBuffer())
  }
}
save(join(RES, 'drawable/splash.png'), await sharp({ create: { width: 480, height: 480, channels: 4, background: SEA } }).composite([{ input: await sharp(SOURCE).trim().resize({ height: 240, fit: 'inside' }).png().toBuffer(), gravity: 'center' }]).png().toBuffer())
console.log('[play icons] launcher 5 densities + splash 11 → android/app/src/main/res')

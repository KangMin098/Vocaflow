// art-src/game/tools/words-build.cjs
// 3차 §1 — 판정 통과한 낱말 그림만 앱용 webp 로(apps/web/public/kids/papercut/words/<낱말>.webp, 긴 변 384px)
// 바꾸고 game-art/word-art.generated.ts(낱말 → 주소)를 쓴다. 판정은 W/words-judge.json:
//   { "<낱말>": { "verdict": "pass"|"fail", "six": {...}, "confusable": "no"|"<다른 낱말>", "note": "..." } }
// 통과 아닌 낱말은 표에 넣지 않는다 → 표가 74개를 다 채우기 전에는 앱이 새 그림을 켜지 않는다(word-art.ts).
const fs = require('node:fs')
const path = require('node:path')
const ROOT = path.resolve(__dirname, '../../..')
const sharp = require(require.resolve('sharp', { paths: [path.join(ROOT, 'apps/web')] }))
const GAME = path.resolve(__dirname, '..')
const OUT = path.join(ROOT, 'apps/web/public/kids/papercut/words')
const GEN = path.join(ROOT, 'apps/web/src/components/kids/papercut/game-art/word-art.generated.ts')
const judge = JSON.parse(fs.readFileSync(path.join(GAME, 'W/words-judge.json'), 'utf8'))
fs.mkdirSync(OUT, { recursive: true })
;(async () => {
  const table = {}
  const skipped = []
  for (const [word, j] of Object.entries(judge).sort(([a], [b]) => a.localeCompare(b))) {
    const src = path.join(GAME, 'W/words', `${word}.png`)
    if (j.verdict !== 'pass' || j.confusable !== 'no' || !fs.existsSync(src)) { skipped.push(word); continue }
    await sharp(src).resize(384, 384, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } }).webp({ quality: 86, alphaQuality: 90 }).toFile(path.join(OUT, `${word}.webp`))
    table[word] = `/kids/papercut/words/${word}.webp`
  }
  const body = Object.entries(table).map(([w, u]) => `  ${JSON.stringify(w)}: ${JSON.stringify(u)},`).join('\n')
  fs.writeFileSync(GEN, `// apps/web/src/components/kids/papercut/game-art/word-art.generated.ts\n// 생성물 — art-src/game/tools/words-build.cjs 가 쓴다(판정 통과 ${Object.keys(table).length}장). 손으로 고치지 않는다.\nexport const WORD_ART: Readonly<Record<string, string>> = {\n${body}\n}\n`)
  console.log(`built ${Object.keys(table).length}`, skipped.length ? `skipped ${skipped.join(' ')}` : '')
})()

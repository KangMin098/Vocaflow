// scripts/play/own-stories/goods-list-isl26-r41.mjs
// 41차 ③ 굿즈 명단 섬 2~6 — 친구마다 여섯 갈래(스티커 · 캔 배지 · 열쇠고리 · 아크릴 스탠드 · 봉제 인형 · 작은 피규어)의 장면 한 줄.
//   Codex 가 이 줄로 그린다. 소품은 그 낱말을 보여 주는 작은 그림(추상 낱말도 그릴 수 있게) · 글자는 넣지 않는다. 장면마다 그 친구 레벨 낱말 묶음(ROSTER words) 하나를 소품으로 쓰고, 누르면 그 낱말(인형 · 피규어는 친구 첫 한마디)을 들려준다.
//   생김새는 ROSTER art(첫 모습). 주인공 · 무서운 것 · 글자 없음. docs/vocaflow-2.0/PLAY_GOODS_LIST.json 의 islandN 칸만 고친다(재실행 안전).
// 실행(작업 폴더 뿌리): node scripts/play/own-stories/goods-list-isl26-r41.mjs --islands=2  (또는 2,3,4,5,6)
import fs from 'node:fs'
const roster = JSON.parse(fs.readFileSync('docs/vocaflow-2.0/PLAY_WORD_FRIENDS_ROSTER.json', 'utf8'))
const ISL = (process.argv.find((a) => a.startsWith('--islands=')) ?? '--islands=2').split('=')[1].split(',').map(Number)
const TYPES = [
  ['sticker', 'die-cut sticker with white border', (n, w) => `${n} hops up to catch a floating little picture of "${w}", mid-jump, big happy eyes.`],
  ['badge', 'round tin badge, flat colors', (n, w) => `${n}'s face close-up, peeking over a little picture of "${w}", one ear tilted to listen.`],
  ['keychain', 'small acrylic keychain charm', (n, w) => `${n} sits and holds a tiny picture of "${w}" in both hands, looking at it closely.`],
  ['stand', 'acrylic stand on a little base', (n, w) => `${n} stands proudly next to a picture of "${w}", one hand pointing at it.`],
  ['plush', 'soft plush toy, felt texture', (n, w) => `${n} as a plush, dozing and hugging a soft pillow shaped like "${w}".`],
  ['figure', 'small vinyl figure, matte', (n, w) => `${n} steps forward waving hello, a little picture of "${w}" at its feet.`],
]
const out = 'docs/vocaflow-2.0/PLAY_GOODS_LIST.json'
const doc = JSON.parse(fs.readFileSync(out, 'utf8'))
const counts = {}
for (const isl of ISL) {
  const friends = roster.friends.filter((f) => f.island === isl)
  const items = friends.flatMap((f) => TYPES.map(([type, form, scene], i) => {
    const w = f.words[(i * 2 + f.level) % f.words.length]
    return { id: `${f.name.toLowerCase()}-${type}`, character: f.name, category: type, level_id: f.level_id, form, scene_en: scene(f.name, w), prop_word: w, tap: type === 'plush' || type === 'figure' ? f.lines[0] : w, tap_kind: type === 'plush' || type === 'figure' ? 'line' : 'word', look: f.art ? `${f.art.file.split('/').pop()} 윗줄 ${f.art.position}째 (ROSTER art 첫 모습)` : 'ROSTER art 첫 모습' }
  }))
  doc[`island${isl}`] = { source: 'PLAY_WORD_FRIENDS_ROSTER.json friends · 여섯 갈래', for: 'Codex 그림(scene_en 한 줄) · 구현(tap)', count: items.length, items }
  counts[isl] = items.length
}
fs.writeFileSync(out, JSON.stringify(doc, null, 1) + '\n')
console.log(JSON.stringify(counts))

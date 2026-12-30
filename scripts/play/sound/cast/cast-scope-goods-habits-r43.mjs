// scripts/play/sound/cast/cast-scope-goods-habits-r43.mjs
// 43차 ⑤ 굿즈를 누르면 나오는 소리 · ⑥ 친구 버릇 뒤 1.6초 낱말 소리 — 두 scope 를 낸다(섬 배역: 1~3 tier1 · 4~5 tier2 · 6 tier3).
//   굿즈: 섬 1 = PLAY_GOODS_LIST.json island1(tap) · 섬 2~3 = play-codex-out/goods-isl2·3/goods.json(tap · 그림 세션이 쓰는 id) · 섬 4~6 = 명단 island4~6(미리).
//     키 goods/<id> · tap_kind word → 낱말 말투 · line → 한마디.
//   버릇: <main>/apps/web/src/components/kids/papercut/motion/world/habits.json 의 친구마다 word · 키 habit/<친구>.
// 읽기만 · 파일 둘 쓰기(재실행 안전). 실행(작업 폴더 뿌리): node scripts/play/sound/cast/cast-scope-goods-habits-r43.mjs
import fs from 'node:fs'
const C = 'scripts/play/sound/cast/'
const ROLE = (i) => (i <= 3 ? 'tier1' : i <= 5 ? 'tier2' : 'tier3')
const roster = JSON.parse(fs.readFileSync('docs/vocaflow-2.0/PLAY_WORD_FRIENDS_ROSTER.json', 'utf8'))
const islandOf = Object.fromEntries(roster.friends.map((f) => [f.name.toLowerCase(), f.island]))
const list = JSON.parse(fs.readFileSync('docs/vocaflow-2.0/PLAY_GOODS_LIST.json', 'utf8'))
const goods = []
const push = (isl, it, src) => goods.push({ key: `goods/${it.id}`, text: it.tap, kind: it.tap_kind === 'line' ? 'sentence' : 'word', role: ROLE(isl), island: isl, group: `goods-i${isl}`, source: src })
for (const it of list.island1.items) push(1, it, 'PLAY_GOODS_LIST island1')
for (const i of [2, 3]) for (const it of JSON.parse(fs.readFileSync(`../../play-codex-out/goods-isl${i}/goods.json`, 'utf8')).items) if (it.tap) push(i, it, `play-codex-out/goods-isl${i}`)
for (const i of [4, 5, 6]) for (const it of list[`island${i}`].items) push(i, it, `PLAY_GOODS_LIST island${i}(미리)`)
const habits = JSON.parse(fs.readFileSync('../../main/apps/web/src/components/kids/papercut/motion/world/habits.json', 'utf8'))
const hrows = Object.entries(habits).map(([f, h]) => ({ key: `habit/${f}`, text: h.word, kind: 'word', role: ROLE(islandOf[f]), island: islandOf[f], group: 'habit', act: h.act }))
fs.writeFileSync(C + 'scope-goods-r43.json', JSON.stringify({ made: '2026-12-30 43차 ⑤', rows: goods }, null, 1) + '\n')
fs.writeFileSync(C + 'scope-habits-r43.json', JSON.stringify({ made: '2026-12-30 43차 ⑥', source: 'main habits.json word', rows: hrows }, null, 1) + '\n')
console.log(JSON.stringify({ goods: goods.length, by: Object.fromEntries([1, 2, 3, 4, 5, 6].map((i) => [i, goods.filter((g) => g.island === i).length])), habits: hrows.length, empty: [...goods, ...hrows].filter((r) => !r.text).length }))

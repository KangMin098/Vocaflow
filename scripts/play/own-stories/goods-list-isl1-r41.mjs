// scripts/play/own-stories/goods-list-isl1-r41.mjs
// 41차 ③ 굿즈 명단 섬 1 — play-codex-out/goods-isl1/goods.json 의 48개에 영어 이름(그 레벨 낱말)과 누르면 나오는 낱말·한마디를 붙인다.
//   낱말 검사: 친구 레벨을 마친 자리(unit-fit-steps-isl1-6 유닛 6k learned_through) ∪ 읽어 주기 기능어 ∪ 이름. 길잡이 넷(Ari · Jun · Kit · Mo)은 섬 1 끝(레벨 5) 자리.
//   docs/vocaflow-2.0/PLAY_GOODS_LIST.json 의 island1 을 쓴다(다른 섬 칸은 남긴다). 실패가 있으면 종료 코드 1. 재실행 안전.
// 실행(작업 폴더 뿌리): node scripts/play/own-stories/goods-list-isl1-r41.mjs
import fs from 'node:fs'
const D = 'scripts/play/own-stories/'
const units = JSON.parse(fs.readFileSync(D + 'unit-fit-steps-isl1-6.json', 'utf8')).units.filter((u) => u.island === 1)
const FUNC = JSON.parse(fs.readFileSync(D + 'read-aloud-function-words.json', 'utf8')).words
const goods = JSON.parse(fs.readFileSync('../../play-codex-out/goods-isl1/goods.json', 'utf8')).items
const LEVEL = { Pip: 1, Tug: 2, Mip: 3, Tav: 4, Dov: 5, Ari: 5, Jun: 5, Kit: 5, Mo: 5 }
const NAMES = Object.keys(LEVEL).map((n) => n.toLowerCase())
// [이름, 누르면]
const N = {
  'pip-badge': ['Pip and a Star', 'star'], 'pip-figure': ['Pip in a Hat', 'Red sun!'], 'pip-keychain': ['Pip and the Blue Rain', 'rain'],
  'pip-large-figure': ['Pip and the Yellow Sun', 'sun'], 'pip-plush': ['Pip and the White Moon', 'moon'], 'pip-stand': ['Pip and a Green Cup', 'green'], 'pip-sticker': ['Pip and the Pink Rain', 'pink'],
  'tug-badge': ['Tug, Head Down', 'head'], 'tug-figure': ['Tug, Hand Up', 'Run, run!'], 'tug-keychain': ['Tug and a Small Cup', 'small'],
  'tug-large-figure': ['Tug Up the Big Tree', 'tree'], 'tug-plush': ['Tug, Sleep', 'sleep'], 'tug-stand': ['Tug and a Small Tree', 'down'], 'tug-sticker': ['Tug, Run Up', 'run'],
  'mip-badge': ['Mip, Happy Hair', 'hair'], 'mip-figure': ['Happy Mip', 'happy'], 'mip-keychain': ['Mip and a Cold Cup', 'cold'],
  'mip-plush': ['Sleep, Mip', 'Hot! Hot!'], 'mip-stand': ['Mip and a Green Shoe', 'shoe'], 'mip-sticker': ['Mip, Up! Up!', 'hot'],
  'tav-badge': ['Tav, Big Ear', 'ear'], 'tav-figure': ['Tav, Arms Up', 'Arms up!'], 'tav-keychain': ['Tav, Eye on a Cup', 'eye'],
  'tav-plush': ['Tav, Sleep', 'arm'], 'tav-stand': ['Tav, Eyes Down', 'leg'], 'tav-sticker': ['Tav, Leg Up', 'foot'],
  'dov-badge': ['Dov, Ear Up', 'Cat! Dog!'], 'dov-figure': ['Dov, Hand Up', 'dog'], 'dov-keychain': ['Dov and One Fish', 'fish'],
  'dov-plush': ['Dov, Cat, Sleep', 'cat'], 'dov-stand': ['Dov and a Bird', 'bird'], 'dov-sticker': ['Dov and Five Stars', 'five'],
  'ari-figure': ['Ari, Arms Up', 'happy'], 'ari-poster': ['Ari, Run in the Sun', 'run'], 'ari-shell-charm': ['Ari, Pink and White', 'pink'], 'ari-stand': ['Ari, Eyes Down', 'eye'],
  'jun-figure': ['Jun, Arms Up', 'happy'], 'jun-leaf-charm': ['Jun and the Green Tree', 'tree'], 'jun-poster': ['Jun, Run in the Sun', 'sun'], 'jun-stand': ['Jun, Eyes Down', 'small'],
  'kit-figure': ['Kit, Arms Up', 'happy'], 'kit-hat': ['Kit, Big Hat', 'hat'], 'kit-poster': ['Kit, Run in the Sun', 'run'], 'kit-stand': ['Kit, Eyes Down', 'eye'],
  'mo-figure': ['Mo, Arms Up', 'happy'], 'mo-poster': ['Mo, Run in the Sun', 'sun'], 'mo-scarf': ['Mo, Green and Yellow', 'green'], 'mo-stand': ['Mo, Eyes Down', 'down'],
}
const known = (w, set) => set.has(w) || (w.endsWith('s') && set.has(w.slice(0, -1)))
const toks = (s) => s.toLowerCase().match(/[a-z]+/g) ?? []
let fail = 0
const items = goods.map((g) => {
  const [name, tap] = N[g.id] ?? []
  if (!name) { fail++; return { id: g.id, error: 'no name' } }
  const set = new Set([...units[6 * LEVEL[g.character] - 1].learned_through, ...FUNC, ...NAMES].map((w) => w.toLowerCase()))
  const unknown = [...new Set([...toks(name), ...toks(tap)].filter((w) => !known(w, set)))]
  if (unknown.length) fail++
  return { id: g.id, character: g.character, category: g.category, name_en: name, tap, tap_kind: /\s|!/.test(tap) ? 'line' : 'word', label_ko: g.name, scene_ko: g.scene, file: g.file, level: LEVEL[g.character], check: { unknown, ok: !unknown.length } }
})
const out = 'docs/vocaflow-2.0/PLAY_GOODS_LIST.json'
const prev = fs.existsSync(out) ? JSON.parse(fs.readFileSync(out, 'utf8')) : {}
fs.writeFileSync(out, JSON.stringify({ schema: 'vocaflow/play-goods-list@1', made: '2026-12-29 41차 ③', design: 'main/docs/vocaflow-2.0/PLAY_FRIEND_BOOKS_AND_GOODS_DESIGN.md §4',
  rules: ['굿즈는 돈으로 사지 않는다 — 배움으로 얻는다.', '이름은 영어 · 그 친구 레벨을 마친 자리의 아는 낱말만.', '누르면 tap 을 그 섬 이야기꾼 목소리로 들려준다(word = 낱말 · line = 친구 한마디).'],
  ...prev, island1: { source: 'play-codex-out/goods-isl1/goods.json', count: items.length, items } }, null, 1) + '\n')
console.log(JSON.stringify({ items: items.length, fail, bad: items.filter((i) => !i.check?.ok).map((i) => [i.id, i.check?.unknown ?? i.error]) }))
process.exit(fail ? 1 : 0)

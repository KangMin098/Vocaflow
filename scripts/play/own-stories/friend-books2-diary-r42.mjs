// scripts/play/own-stories/friend-books2-diary-r42.mjs
// 42차 ④ 둘째 책 「자란 뒤 이야기」 섬 1 다섯 권(친구마다 4쪽 · 쪽마다 장면 한 줄 · 문항 둘) → PLAY_FRIEND_BOOKS2_ISL1.json
// 42차 ⑤ 주인공의 항해 일기(섬마다 한 쪽 · 여섯 쪽 · 주인공 넷이 같은 글 · 그림만 다름) → PLAY_HERO_VOYAGE_DIARY.json
// 낱말 검사: 섬 1 = 그 레벨을 마친 자리(unit-fit-steps-isl1-6 유닛 6k) ∪ 읽어 주기 기능어 ∪ 이름 · 섬 2~6 = word-friends-line-check-r38 knownAt(그 섬 마지막 레벨).
//   둘째 책은 그 친구 낱말 묶음을 다시 만나는 복습(묶음 ≥ 50% — 네 쪽이라 첫 책의 80% 대신). 실패가 있으면 종료 코드 1. 재실행 안전.
// 실행(작업 폴더 뿌리): node scripts/play/own-stories/friend-books2-diary-r42.mjs
import fs from 'node:fs'
import { knownAt } from './word-friends-line-check-r38.mjs'
const D = 'scripts/play/own-stories/'
const units = JSON.parse(fs.readFileSync(D + 'unit-fit-steps-isl1-6.json', 'utf8')).units.filter((u) => u.island === 1)
const FUNC = JSON.parse(fs.readFileSync(D + 'read-aloud-function-words.json', 'utf8')).words
const roster = JSON.parse(fs.readFileSync('docs/vocaflow-2.0/PLAY_WORD_FRIENDS_ROSTER.json', 'utf8'))
const NAMES = new Set([...roster.friends.map((f) => f.name.toLowerCase()), 'tam', 'gus', 'wen', 'lok', 'zin', 'pem'])
const toks = (s) => s.toLowerCase().replace(/[’]/g, "'").match(/[a-z]+/g) ?? []
const ok1 = (w, set) => NAMES.has(w) || set.has(w) || (w.endsWith('s') && set.has(w.slice(0, -1)))
const ok = (w, at) => NAMES.has(w) || at.known.has(w) || (w.endsWith('s') && at.known.has(w.slice(0, -1))) || (w.endsWith('es') && at.known.has(w.slice(0, -2)))
const P = (n, text, scene) => ({ n, text, scene })
const PICK = (say, options) => ({ kind: 'listen_pick_picture', say, answer: say, options })
const SAY = (say) => ({ kind: 'repeat_word', say })
const BOOKS2 = [
  { friend: 'Pip', title: 'Pip Is Pink', pages: [
    P(1, 'I am Pip. I am pink!', 'Grown-up Pip, now rosy pink, stands tall on the sunny beach with its sprout ears open.'),
    P(2, 'I see the sun. The sun is yellow.', 'Pip shades its eyes with a leaf and looks up at a big yellow sun.'),
    P(3, 'I see rain. Red, blue, green rain!', 'Colored rain drops fall: red, blue and green. Pip holds out its hands to catch them.'),
    P(4, 'My hat is a cup. A star is in my cup!', 'Pip lifts its cup hat; a tiny star glows inside. The hero (back view) leans in to look.'),
  ], quiz: [PICK('star', ['star', 'sun', 'hat']), SAY('pink')] },
  { friend: 'Tug', title: 'Tug Is Big', pages: [
    P(1, 'I am Tug. I am big!', 'Grown-up Tug, larger and fluffier, stands proudly under its tree with bright paint horns.'),
    P(2, 'I run up the tree. I run down the tree.', 'Tug runs up a sloping branch, then slides down, paint drops flying.'),
    P(3, 'I eat. I sit. I sleep.', 'Three small panels: Tug munching bread, Tug sitting, Tug asleep (right way up this time).'),
    P(4, 'A small mouse is on my head. Hand up!', 'The little mouse waves from between Tug\'s horns. The hero (back view) waves a hand up.'),
  ], quiz: [PICK('head', ['head', 'foot', 'cup']), SAY('small')] },
  { friend: 'Mip', title: 'Mip and the Red Shoe', pages: [
    P(1, 'I am Mip. My hair is white.', 'Grown-up Mip floats in the water; its cloud fur is fuller and very white.'),
    P(2, 'The sun is hot. I am sad.', 'A hot sun; Mip\'s mouth droops and its eyebrows go down (sad face, no sweat drops).'),
    P(3, 'The rain is cold. I am happy!', 'Cool rain falls. Mip smiles wide with both flippers up.'),
    P(4, 'My shoe is in my hair! A red shoe!', 'Funny: Mip pulls one red shoe out of its cloud fur. The hero (back view) laughs.'),
  ], quiz: [PICK('shoe', ['shoe', 'hat', 'cup']), SAY('cold')] },
  { friend: 'Tav', title: 'Tav, Arms Up', pages: [
    P(1, 'I am Tav. Six arms!', 'Grown-up Tav shows exactly six arms, each one waving.'),
    P(2, 'Arm up. Leg up. Hand down.', 'Tav does a stretching game: one arm up, one leg up, one hand down. The hero copies (back view).'),
    P(3, 'My eye sees you. My ear is big.', 'Close-up: Tav\'s big eye looks at the hero; one wide ear fin is open.'),
    P(4, 'A hat on my ear. A hat on my arm!', 'Funny: Tav balances one hat on an ear fin and one hat on an arm.'),
  ], quiz: [PICK('ear', ['ear', 'eye', 'leg']), SAY('arm')] },
  { friend: 'Dov', title: 'Dov Counts', pages: [
    P(1, 'I am Dov. I see a cat and a dog.', 'Grown-up Dov, shell shining, waves at a cat and a dog on the sand.'),
    P(2, 'One cow. Two birds. Three fish.', 'One cow on the hill, two birds in the sky, three fish in the water. Dov points at each group in order.'),
    P(3, 'Four bears? It is Dov!', 'Four bear shadows on a rock; surprise, it is only Dov wearing leaf ears, making four shadows with its claws.'),
    P(4, 'A cat, a dog and Dov. Sleep, sleep!', 'Dov, a cat and a dog curl up together on a big pink shell. Dov yawns.'),
  ], quiz: [PICK('bird', ['bird', 'fish', 'cow']), SAY('four')] },
]
const DIARY = [
  { island: 1, text: 'I see the sun. I see Pip, Tug, Mip, Tav and Dov. I am happy!', scene: 'The hero writes in a small diary on the boat deck at sunset; island 1 behind with its five friends waving.' },
  { island: 2, text: 'I see the sea and the sky. I jump and I dance. It is fun!', scene: 'The hero dances on the sand of island 2 with the friends; the diary lies open on a drum.' },
  { island: 3, text: 'I wake up. I wash and I cook. I sing a song with my friends.', scene: 'Morning on island 3: the hero cooks by a small fire, friends singing around.' },
  { island: 4, text: 'I have a good idea. I keep a picnic in my pocket. I listen to the rain.', scene: 'The hero sits under an umbrella on island 4, a picnic in a pocket, writing while rain falls.' },
  { island: 5, text: 'Hello, village! I follow the path, and I search for a secret.', scene: 'The hero walks a winding path to a village on island 5, a map in one hand and the diary in the other.' },
  { island: 6, text: 'I am the captain now. I explain the mystery to my friends. I take a deep breath and stay calm.', scene: 'The hero stands at the wheel of the ship near island 6, a few friends from each island (the named word friends, not ordinary animals) on deck, the diary closed under one arm.' },
]
let fail = 0
const report = []
for (const b of BOOKS2) {
  const f = roster.friends.find((x) => x.name === b.friend)
  const set = new Set([...units[6 * f.level - 1].learned_through, ...FUNC].map((w) => w.toLowerCase()))
  const texts = [...b.pages.map((p) => p.text), ...b.quiz.flatMap((q) => [q.say, ...(q.options ?? [])])]
  const unknown = [...new Set(texts.flatMap(toks).filter((w) => !ok1(w, set)))]
  const used = new Set(b.pages.flatMap((p) => toks(p.text)))
  const hit = f.words.filter((w) => [...used].some((u) => u === w || u === w + 's'))
  const cover = Math.round((hit.length / f.words.length) * 100)
  const good = !unknown.length && cover >= 50 && b.pages.length === 4 && b.quiz.length === 2
  if (!good) fail++
  Object.assign(b, { island: 1, level_id: f.level_id, opens: 'friend grown(자란 뒤)', check: { unknown, cover, missing: f.words.filter((w) => !hit.includes(w)), ok: good } })
  report.push([b.friend, unknown, cover, good])
}
const LAST = { 2: 'i2-close', 3: 'i3-close', 4: 'i4-close', 5: 'i5-close', 6: 'i6-close' }
for (const d of DIARY) {
  let unknown
  if (d.island === 1) { const set = new Set([...units[29].learned_through, ...FUNC].map((w) => w.toLowerCase())); unknown = toks(d.text).filter((w) => !ok1(w, set)) }
  else { const at = knownAt(LAST[d.island]); unknown = toks(d.text).filter((w) => !ok(w, at)) }
  d.check = { unknown: [...new Set(unknown)], ok: !unknown.length }
  if (unknown.length) fail++
  report.push(['diary' + d.island, d.check.unknown])
}
fs.writeFileSync('docs/vocaflow-2.0/PLAY_FRIEND_BOOKS2_ISL1.json', JSON.stringify({ schema: 'vocaflow/play-friend-books@1', made: '2026-12-30 42차 ④', island: 1, kind: 'after_grown', design: 'main/docs/vocaflow-2.0/PLAY_FRIEND_BOOKS_AND_GOODS_DESIGN.md §2', rules: ['친구가 자란 뒤에 열린다.', '네 쪽 · 그 친구 낱말 묶음을 다시 만나는 복습.', '문항 둘: 듣고 그림 고르기(answer 칸이 정답 · 화면에서 섞음) · 따라 말하기.', '주인공은 이름 없이 you · 뒷모습.'], books: BOOKS2 }, null, 1) + '\n')
fs.writeFileSync('docs/vocaflow-2.0/PLAY_HERO_VOYAGE_DIARY.json', JSON.stringify({ schema: 'vocaflow/play-hero-diary@1', made: '2026-12-30 42차 ⑤', rules: ['섬마다 한 쪽 · 그 섬을 마친 자리의 아는 낱말만.', '주인공 넷이 같은 글을 쓴다 — 그림만 주인공에 맞게 다르다.', '주인공의 말(I)로 두세 문장.'], pages: DIARY }, null, 1) + '\n')
console.log(JSON.stringify(report))
process.exit(fail ? 1 : 0)

// scripts/play/own-stories/friend-books-isl1-r41.mjs
// 41차 ① 친구 책 — 섬 1 친구 다섯(Pip · Tug · Mip · Tav · Dov). PLAY_FRIEND_BOOKS_AND_GOODS_DESIGN.md §2.
//   8쪽 · 다섯 마디(어디서 왔나 · 좋아하고 무서워하는 것 · 우스운 버릇 · 말이 사라진 날 · 주인공을 만난 날) · 우스운 일 하나 · 뜻밖의 끝.
//   쪽마다 글 · 장면 한 줄(D1) · 권마다 문항 여섯(듣고 그림 고르기 4 · 따라 말하기 2). 주인공은 이름 없이 you 또는 뒷모습.
// 낱말 검사: 그 레벨을 마친 자리의 아는 낱말(unit-fit-steps-isl1-6 learned_through · 유닛 6k) ∪ 읽어 주기 기능어 ∪ 친구 이름.
//   레벨 낱말 묶음(ROSTER friends[].words) 다시 만남 ≥ 80%. 문항의 답 · 보기도 아는 낱말이어야 한다. 실패가 있으면 종료 코드 1.
// 읽기만 + 파일 하나 쓰기(재실행 안전). 실행(작업 폴더 뿌리): node scripts/play/own-stories/friend-books-isl1-r41.mjs
import fs from 'node:fs'
const D = 'scripts/play/own-stories/'
const units = JSON.parse(fs.readFileSync(D + 'unit-fit-steps-isl1-6.json', 'utf8')).units.filter((u) => u.island === 1)
const FUNC = JSON.parse(fs.readFileSync(D + 'read-aloud-function-words.json', 'utf8')).words
const roster = JSON.parse(fs.readFileSync('docs/vocaflow-2.0/PLAY_WORD_FRIENDS_ROSTER.json', 'utf8'))
const NAMES = ['pip', 'tug', 'mip', 'tav', 'dov']
const P = (n, part, text, scene) => ({ n, part, text, scene })
const Q = (kind, say, answer, options) => (kind === 'pick' ? { kind: 'listen_pick_picture', say, answer, options } : { kind: 'repeat_word', say })
const BOOKS = [
  { friend: 'Pip', title: 'Pip and the Cup', funny: '컵을 모자로 쓴다(4쪽)', twist: '끝에 컵 모자 안에 별이 들어 있고, Pip 이 분홍빛을 되찾는다', pages: [
    P(1, 'from', 'I am Pip. I am in the rain.', 'Pip wakes up in a small rain puddle on a gray beach, rain drops on its sprout ears.'),
    P(2, 'likes', 'I see the sun. I see the moon. I see a star.', 'Pip lies on its back and points up at a soft sun, a pale moon and one small star in a gray sky.'),
    P(3, 'fears', 'It is black, black, black. Moon? Star?', 'Night with no moon and no stars. Pip hides under a big hat, only its eyes peeking out (cosy, not scary).'),
    P(4, 'habit', 'My hat is a cup. A pink cup!', 'Funny: Pip proudly wears a pink cup upside down on its head as a hat. The handle sticks out like a tiny ear.'),
    P(5, 'gone', 'Red? Blue? Yellow? Green? It is white, white, white.', 'The day the quiet passed: every color drains from the flowers and boats, everything turns pale gray-white. Pip looks around, puzzled.'),
    P(6, 'meet', 'I see you. You see me.', 'The hero (back view, no face) kneels by the puddle. Pip peeks out from the cup hat. Their eyes meet.'),
    P(7, 'meet', 'You see red. You see blue. The sun is yellow!', 'Color spreads from the hero\'s little lantern: red flowers, blue sea, a yellow sun. Pip jumps with joy.'),
    P(8, 'twist', 'And my cup? It is green... with a star in it! And I am pink!', 'Surprise: Pip lifts the cup hat, now green, and a tiny star sits inside it. Pip itself has turned rosy pink.'),
  ], quiz: [Q('pick', 'sun', 'sun', ['sun', 'cup', 'hat']), Q('pick', 'cup', 'cup', ['cup', 'star', 'moon']), Q('pick', 'rain', 'rain', ['rain', 'sun', 'hat']), Q('pick', 'star', 'star', ['star', 'moon', 'cup']), Q('say', 'hat'), Q('say', 'pink')] },
  { friend: 'Tug', title: 'Tug and the Small Mouse', funny: '큰 Tug 가 작은 생쥐를 보고 나무 위로 달아난다(3쪽) · 머리로 서서 잔다(4쪽)', twist: '무서워하던 작은 생쥐가 끝에 Tug 의 머리 위에서 함께 잔다', pages: [
    P(1, 'from', 'I am Tug. I see a big tree. It is my tree.', 'A fluffy yak with paint-dripping horns stands under one big tree on a gray hill.'),
    P(2, 'likes', 'I eat bread. I eat cake. I run and run!', 'Tug happily munches bread and cake, then runs in circles with paint drops flying from its horns.'),
    P(3, 'fears', 'A small mouse! A small, small mouse... Up, up, up!', 'Funny: big Tug sees a tiny mouse and scrambles up the tree, hooves hugging the branch.'),
    P(4, 'habit', 'I sleep... on my head!', 'Funny: Tug sleeps upside down, balancing on its head with its legs in the air, snoring.'),
    P(5, 'gone', 'I run. My foot is up. My foot is down. I sit.', 'The day the quiet passed: Tug runs but its hooves make no sound; everyone else stands still. Tug sits down, puzzled.'),
    P(6, 'meet', 'You see me. You run! I run!', 'The hero (back view) runs up the hill. Tug runs after the hero, a little paint trail behind.'),
    P(7, 'meet', 'Up the tree! Down the tree! Hand in hand.', 'The hero and Tug climb up and slide down the tree together, holding hand and hoof.'),
    P(8, 'twist', 'And the small mouse? It is on my head. Sleep, mouse, sleep.', 'Surprise: the tiny mouse is curled up asleep between Tug\'s horns. Tug keeps very still and smiles.'),
  ], quiz: [Q('pick', 'tree', 'tree', ['tree', 'hand', 'head']), Q('pick', 'run', 'run', ['run', 'sit', 'sleep']), Q('pick', 'small', 'small', ['small', 'big', 'up']), Q('pick', 'head', 'head', ['head', 'foot', 'hand']), Q('say', 'eat'), Q('say', 'down')] },
  { friend: 'Mip', title: 'Mip Is Hot, Mip Is Cold', funny: '털이 침대라 제 털 위에 앉는다(4쪽)', twist: '잃어버린 신발이 끝에 Mip 의 구름 털 속에서 나온다', pages: [
    P(1, 'from', 'I am Mip. I am in the water. It is cold.', 'A cloud-furred seal floats in cold blue-gray water near an ice rock, looking content.'),
    P(2, 'likes', 'Cold, cold rain. I am happy.', 'Mip lifts its face to a cold drizzle; a little rainbow glows under its belly (happy).'),
    P(3, 'fears', 'The sun is hot. Hot, hot, hot! I am sad.', 'A strong sun; Mip\'s cloud fur puffs and droops. Mip hides in the shade of a cup-shaped rock.'),
    P(4, 'habit', 'I sit on my hair. My hair is my bed!', 'Funny: Mip fluffs its cloud fur into a cushion and sits on itself like a bed, very pleased.'),
    P(5, 'gone', 'Happy? Sad? Hot? Cold? I am white, white.', 'The day the quiet passed: Mip\'s rainbow disappears; its fur shows no color at all. Friends cannot tell how Mip feels.'),
    P(6, 'meet', 'I see you. You see me. Happy?', 'The hero (back view) crouches at the water\'s edge and holds out a hand. Mip peeks shyly.'),
    P(7, 'meet', 'You are happy. I am happy! Red, yellow, green, blue!', 'Mip\'s belly rainbow bursts back in bright colors as it smiles at the hero.'),
    P(8, 'twist', 'And my shoe? Here it is... in my hair!', 'Surprise: Mip shakes its cloud fur and a small lost shoe tumbles out. Mip looks embarrassed and giggles.'),
  ], quiz: [Q('pick', 'cold', 'cold', ['cold', 'hot', 'happy']), Q('pick', 'shoe', 'shoe', ['shoe', 'hair', 'cup']), Q('pick', 'sad', 'sad', ['sad', 'happy', 'hot']), Q('pick', 'hair', 'hair', ['hair', 'shoe', 'hat']), Q('say', 'happy'), Q('say', 'hot')] },
  { friend: 'Tav', title: 'Tav and Six Arms', funny: '팔 · 다리 · 손 · 발 이름을 뒤섞는다(4쪽)', twist: '큰 귀 같은 지느러미가 끝에 모자가 된다', pages: [
    P(1, 'from', 'I am Tav. I am in the water. I see a fish.', 'A purple ink octopus with big ear-like fins waves at a small fish among sea rocks.'),
    P(2, 'likes', 'Six arms. Six cakes. I eat and eat!', 'Tav holds a little cake in each of six arms and happily takes bites, cheeks full.'),
    P(3, 'fears', 'A big bird! My eye is down. My arm is up.', 'A big seabird flies over. Tav squeezes its eyes shut and covers itself with its arms (cosy, not scary).'),
    P(4, 'habit', 'This is my leg? This is my hand? This is my foot?', 'Funny: Tav points at its own arms one by one, mixing them up and getting tangled in a knot.'),
    P(5, 'gone', 'I am in a box. Arm? Leg? Up? Down?', 'The day the quiet passed: Tav is stuck in a wooden box on the beach, arms poking out the holes, not sure which to use.'),
    P(6, 'meet', 'You see me. You see my arm. You see my leg.', 'The hero (back view) points gently at Tav\'s arms one at a time, as if naming them.'),
    P(7, 'meet', 'Up, up! I am up! Hand in hand.', 'Tav pops out of the box and holds the hero\'s hand with one arm, waving the other five.'),
    P(8, 'twist', 'And my ear? My ear is my hat!', 'Surprise: Tav folds its big ear-fins up on top of its head like a sun hat and poses proudly.'),
  ], quiz: [Q('pick', 'arm', 'arm', ['arm', 'ear', 'eye']), Q('pick', 'eye', 'eye', ['eye', 'ear', 'foot']), Q('pick', 'leg', 'leg', ['leg', 'hand', 'arm']), Q('pick', 'ear', 'ear', ['ear', 'eye', 'leg']), Q('say', 'hand'), Q('say', 'foot')] },
  { friend: 'Dov', title: 'Dov Is a Cat, a Dog, a Cow', funny: '동물 흉내를 내며 소라를 뒤집어쓴다(4쪽)', twist: '무서운 곰인 줄 알았던 것이 끝에 곰 흉내를 낸 Dov 자신이다', pages: [
    P(1, 'from', 'I am Dov. My bed is pink. It is on me.', 'A small hermit crab carries a pink conch shell home on its back, peeking out with a grin.'),
    P(2, 'likes', 'I see a cat. I see a dog. I see a cow.', 'Dov watches a cat, a dog and a cow on the meadow by the beach, eyes shining.'),
    P(3, 'fears', 'A bear! One bear? Two bears? I am in my bed.', 'Two big bear shadows by the trees. Dov ducks deep inside its pink shell (cosy, not scary).'),
    P(4, 'habit', 'I am a cat! I am a bird! I am a fish!', 'Funny: Dov copies each animal: whiskers, flapping claws, fish lips, wobbling its shell.'),
    P(5, 'gone', 'The cat is sad. The dog is sad. The cow is sad.', 'The day the quiet passed: the animals open their mouths but no sound comes out. Dov holds the shell tight.'),
    P(6, 'meet', 'You see me. Cat! You see the cat. Dog! You see the dog.', 'The hero (back view) points at the animals; Dov copies each one as it is named.'),
    P(7, 'meet', 'One cat, two dogs, three cows! Four birds, five fish!', 'A joyful line of animals: one cat, two dogs, three cows, four birds, five fish, all making happy sounds.'),
    P(8, 'twist', 'And the bear? The bear is... me!', 'Surprise: the "bear" stands up and it is Dov wearing a leaf costume with round ears, shell on its back, laughing.'),
  ], quiz: [Q('pick', 'cat', 'cat', ['cat', 'dog', 'cow']), Q('pick', 'bear', 'bear', ['bear', 'bird', 'fish']), Q('pick', 'three', 'three', ['three', 'one', 'five']), Q('pick', 'bird', 'bird', ['bird', 'fish', 'cow']), Q('say', 'fish'), Q('say', 'four')] },
]
const toks = (s) => (s.toLowerCase().match(/[a-z']+/g) ?? [])
const known = (w, set) => set.has(w) || (w.endsWith('s') && set.has(w.slice(0, -1))) || (w.endsWith('ing') && set.has(w.slice(0, -3)))
const report = []
let fail = 0
for (const b of BOOKS) {
  const f = roster.friends.find((x) => x.name === b.friend)
  const u = units[6 * f.level - 1]
  const set = new Set([...u.learned_through, ...FUNC, ...NAMES].map((w) => w.toLowerCase()))
  const used = new Set(b.pages.flatMap((p) => toks(p.text)))
  const unknown = [...used].filter((w) => !known(w, set))
  const quizBad = b.quiz.flatMap((q) => [q.say, ...(q.options ?? [])]).filter((w) => !known(w, set))
  const hit = f.words.filter((w) => used.has(w) || used.has(w + 's'))
  const cover = Math.round((hit.length / f.words.length) * 100)
  const long = b.pages.filter((p) => p.text.split(/[.!?]+/).some((s) => toks(s).length > 8)).map((p) => p.n)
  const ok = !unknown.length && !quizBad.length && cover >= 80 && b.pages.length === 8 && b.quiz.length === 6 && !long.length
  if (!ok) fail++
  // ing 은 섬 1 에서 가르치지 않으므로 허용하지 않는다(아래 별도 검사)
  const ing = [...used].filter((w) => w.endsWith('ing') && !set.has(w))
  if (ing.length) fail++
  report.push({ friend: b.friend, unit: u.unit, level: f.level, unknown, ing, quiz_unknown: quizBad, bundle: f.words.length, met: hit.length, cover, missing: f.words.filter((w) => !hit.includes(w)), long_pages: long, ok: ok && !ing.length })
  b.level_id = f.level_id; b.level_title = f.level_title; b.ref = f.art ? `${f.art.file.split('/').pop()} 윗줄 ${f.art.position}째` : null; b.words = f.words; b.check = report.at(-1)
}
const out = { schema: 'vocaflow/play-friend-books@1', made: '2026-12-29 41차', island: 1, design: 'main/docs/vocaflow-2.0/PLAY_FRIEND_BOOKS_AND_GOODS_DESIGN.md §2', for: 'D1 쪽 그림(scene 한 줄) · 구현(책 · 문항)',
  rules: ['주인공은 이름 없이 you · 그림은 뒷모습(얼굴 없음).', '글은 그 레벨을 마친 자리의 아는 낱말 + 읽어 주기 기능어 + 친구 이름만.', '문항: 듣고 그림 고르기(say 를 듣고 options 그림 셋 중 answer) 넷 · 따라 말하기 둘. 틀려도 도움을 받아 지나간다.', '무섭지 않게 — 무서운 것 쪽은 포근하게 그린다.', '장면의 친구 생김새는 ROSTER art(첫 모습).'],
  books: BOOKS }
fs.writeFileSync('docs/vocaflow-2.0/PLAY_FRIEND_BOOKS_ISL1.json', JSON.stringify(out, null, 1) + '\n')
console.log(JSON.stringify(report))
process.exit(fail ? 1 : 0)

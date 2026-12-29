// scripts/play/own-stories/friend-books-isl23-r41.mjs
// 41차 ① 친구 책 — 섬 2 · 3 친구 열(Fen · Gub · Mub · Rup · Nok · Zig · Fub · Bim · Teb · Vun). PLAY_FRIEND_BOOKS_AND_GOODS_DESIGN.md §2.
//   섬 2: 8쪽 · 문항 = 듣고 글자 · 소리 짝짓기 넷 + 낱말 읽기 둘 · 섬 3: 10쪽 · 문항 = 문장 듣고 고르기 넷 + 한 문장 소리 내어 읽기 둘.
//   다섯 마디 · 우스운 일 하나 · 뜻밖의 끝 · 주인공은 you(그림은 뒷모습).
// 낱말 검사: unit-fit-steps-isl23 의 그 레벨 u6 learned_through ∪ 읽어 주기 기능어 ∪ 친구 이름 · -s 복수만(섬 3 까지 -ing/-ed 없음) · 문장 8 낱말.
//   레벨 낱말 묶음 다시 만남 ≥ 80%. 실패가 있으면 종료 코드 1. 실행(작업 폴더 뿌리): node scripts/play/own-stories/friend-books-isl23-r41.mjs
import fs from 'node:fs'
const D = 'scripts/play/own-stories/'
const units = JSON.parse(fs.readFileSync(D + 'unit-fit-steps-isl23.json', 'utf8')).units
const FUNC = JSON.parse(fs.readFileSync(D + 'read-aloud-function-words.json', 'utf8')).words
const roster = JSON.parse(fs.readFileSync('docs/vocaflow-2.0/PLAY_WORD_FRIENDS_ROSTER.json', 'utf8'))
const NAMES = roster.friends.map((f) => f.name.toLowerCase())
const P = (n, part, text, scene) => ({ n, part, text, scene })
const L = (say, answer, options) => ({ kind: 'listen_match_letter', say, answer, options })
const R = (say) => ({ kind: 'read_word', say })
const S = (say, options) => ({ kind: 'listen_pick_sentence', say, answer: say, options })
const A = (say) => ({ kind: 'read_sentence_aloud', say })
const BOOKS = [
  { friend: 'Fen', title: 'Fen and the Train', funny: '코 위에 연필, 머리 위에 컵을 얹고 균형 잡기(4쪽)', twist: '무서워하던 기차 위에 Fen 의 텐트와 사과가 실려 있다', pages: [
    P(1, 'from', 'I am Fen. I sit in the snow. I see the sea.', 'A calm navy fawn with a tiny bridge and lantern between its antlers sits in snow by a gray sea.'),
    P(2, 'likes', 'I see the sky. I eat an apple. I am happy.', 'Fen looks up at a wide sky and nibbles a red apple, ears relaxed.'),
    P(3, 'fears', 'A big train! It is big. I am in my tent.', 'A big toy-like train rolls past; Fen peeks out from a small tent, only its nose showing (cosy, not scary).'),
    P(4, 'habit', 'I sit on the table. A pencil on my nose. A cup on my head!', 'Funny: Fen sits on a table and balances a pencil on its nose and a cup on its head, standing perfectly still and proud.'),
    P(5, 'gone', 'My notebook is white. My paper is white.', 'The day the quiet passed: all the letters fly off Fen\'s notebook pages and the signs by the sea, leaving them blank.'),
    P(6, 'meet', 'You see me. You sit in the sand with me.', 'The hero (back view) sits beside Fen in the sand, both looking at the sea.'),
    P(7, 'meet', 'Your pencil is in the sand. Sand, sea, sky, snow!', 'The hero writes big letters in the sand with a pencil; Fen\'s lantern glows a little brighter with each word.'),
    P(8, 'twist', 'And my tent? It is on the train... with my apple!', 'Surprise: the big train comes back slowly, and Fen\'s tent and apple ride on its roof. Fen laughs.'),
  ], quiz: [L('sand', 's', ['s', 't', 'p']), L('tent', 't', ['t', 'n', 's']), L('pencil', 'p', ['p', 'b', 't']), L('nose', 'n', ['n', 'm', 's']), R('sky'), R('apple')] },
  { friend: 'Gub', title: 'Gub and the King Drum', funny: '책상을 안고 춤춘다(4쪽)', twist: '무서운 큰북 소리는 왕관을 쓴 토끼가 친 것이었다', pages: [
    P(1, 'from', 'I am Gub. I am in a house on a hill.', 'A red beaver stacks letter blocks beside a little house on a green hill.'),
    P(2, 'likes', 'I eat heart candy. I see a rabbit and a monkey.', 'Gub nibbles a heart-shaped candy while a rabbit and a monkey wave from the hill.'),
    P(3, 'fears', 'A big drum! I sit in my room.', 'Far away a big drum booms; Gub sits in its room hugging a pillow, ears down (cosy, not scary).'),
    P(4, 'habit', 'I dance. I dance with my desk!', 'Funny: Gub hugs its little desk and dances around the room with it, very serious.'),
    P(5, 'gone', 'My house is white. The door? The key? My room is white.', 'The day the quiet passed: the letters on Gub\'s door sign and key tag vanish; the blocks are blank.'),
    P(6, 'meet', 'You see me. You see the key.', 'The hero (back view) picks up a small key from the grass and holds it out to Gub.'),
    P(7, 'meet', 'The key is in the door. Here is my room!', 'Gub turns the key and opens the door, proudly showing its room full of letter blocks.'),
    P(8, 'twist', 'And the big drum? It is the rabbit... in a king hat!', 'Surprise: the drummer is the rabbit wearing a paper king crown, drumming happily; the monkey dances.'),
  ], quiz: [L('key', 'k', ['k', 'c', 'h']), L('house', 'h', ['h', 'k', 'r']), L('monkey', 'm', ['m', 'n', 'd']), L('drum', 'd', ['d', 'b', 'r']), R('candy'), R('hill')] },
  { friend: 'Mub', title: 'Mub and the Gold Lion', funny: '공 · 포도 · 시계까지 동그란 것은 모두 가방에(4쪽)', twist: '무서운 사자는 금빛 털 모자를 쓴 강아지였다', pages: [
    P(1, 'from', 'I am Mub. I am a bee. I am in the garden.', 'A round bee with a honeycomb on its back hovers among garden flowers.'),
    P(2, 'likes', 'I eat a grape. I sit in the grass. Gold, gold sun!', 'Mub sits in the grass hugging a grape, golden sunlight around it.'),
    P(3, 'fears', 'A lion! A big lion! I am in the clock.', 'A big lion shadow by the gate; Mub hides inside an old garden clock, peeking from the clock face (cosy, not scary).'),
    P(4, 'habit', 'A ball, a grape, a clock... in my bag!', 'Funny: Mub stuffs every round thing it finds into a tiny bag, which bulges hugely.'),
    P(5, 'gone', 'The boat? The truck? The lake is white.', 'The day the quiet passed: the names on the boat and the toy truck fade; the lake sign is blank.'),
    P(6, 'meet', 'You see me. You see the puppy.', 'The hero (back view) kneels by the lake; a puppy sits beside the hero, Mub on the puppy\'s head.'),
    P(7, 'meet', 'The puppy and the ball. The boat on the lake.', 'The puppy chases a ball while a little boat floats on the lake; letters drift back onto the signs.'),
    P(8, 'twist', 'And the lion? It is a puppy... with gold hair!', 'Surprise: the "lion" is the puppy wearing a fluffy golden mane hat. Mub laughs and buzzes.'),
  ], quiz: [L('grape', 'g', ['g', 'c', 'b']), L('lion', 'l', ['l', 'r', 'n']), L('boat', 'b', ['b', 'p', 'd']), L('truck', 't', ['t', 'd', 'k']), R('bee'), R('lake')] },
  { friend: 'Rup', title: 'Rup and the Robot Tiger', funny: '바이올린을 들고 뛰다 잼 통에 빠진다(4쪽)', twist: '무서운 호랑이는 코에 잼을 묻힌 로봇이었다', pages: [
    P(1, 'from', 'I am Rup. I am a bird at the zoo.', 'A lime-green bird with a pencil-tip beak stands on a gate at a small zoo.'),
    P(2, 'likes', 'Jam and juice! I jump and jump.', 'Rup hops up and down beside a jar of jam and a cup of juice, wings flapping.'),
    P(3, 'fears', 'A tiger? A fox? I am quiet, quiet.', 'A tiger shape and a fox shape behind the bushes; Rup freezes, beak closed tight (cosy, not scary).'),
    P(4, 'habit', 'I jump with my violin. I jump in the jam!', 'Funny: Rup marches and jumps with a tiny violin and lands right in the jam jar, sticky and surprised.'),
    P(5, 'gone', 'The zoo is quiet. The tiger is sad. The fox is sad.', 'The day the quiet passed: the zoo signs go blank and the animals sit quietly.'),
    P(6, 'meet', 'You see me. You are at the window.', 'The hero (back view) looks in through a round window where Rup waves.'),
    P(7, 'meet', 'The wind! The queen, the robot, the fox... jump!', 'A breeze blows; a queen doll, a small robot and the fox jump in a happy line with Rup.'),
    P(8, 'twist', 'And the tiger? It is a robot... with jam on its nose!', 'Surprise: the "tiger" is a striped robot with a jam-smeared nose. Rup giggles.'),
  ], quiz: [L('jam', 'j', ['j', 'g', 'd']), L('zoo', 'z', ['z', 's', 'j']), L('window', 'w', ['w', 'v', 'm']), L('robot', 'r', ['r', 'l', 'b']), R('fox'), R('queen')] },
  { friend: 'Nok', title: 'Nok and Ten Socks', funny: '다리가 많아 양말이 열 짝(4쪽)', twist: '무서운 박쥐는 Nok 의 모자 위에 붙은 부채였다', pages: [
    P(1, 'from', 'I am Nok. I am on a rock.', 'A red centipede in a goggled cap sits on a round rock by a path.'),
    P(2, 'likes', 'I see a map. A big map! It is fun.', 'Nok unrolls a big map across many of its legs, grinning.'),
    P(3, 'fears', 'A bat! I am in my sock.', 'A bat shape flutters above; Nok dives into a big sock (cosy, not scary).'),
    P(4, 'habit', 'One sock, two socks, ten socks! Ten red socks.', 'Funny: Nok pulls on ten red socks, one per pair of legs, and nearly falls over.'),
    P(5, 'gone', 'The bus? The bell? The map is white.', 'The day the quiet passed: letters drop off the bus sign, the bell tag and the map.'),
    P(6, 'meet', 'You see me. You see my cap.', 'The hero (back view) points at Nok\'s cap; Nok tips it in greeting.'),
    P(7, 'meet', 'The duck is on the bus. The pig is on the bus. We win!', 'A small bus pulls up with a duck and a pig aboard; the hero and Nok cheer as letters return to the sign.'),
    P(8, 'twist', 'And the bat? It is a fan... on my cap!', 'Surprise: the "bat" was a little paper fan stuck on top of Nok\'s cap. Nok blushes.'),
  ], quiz: [L('map', 'm', ['m', 'n', 'p']), L('bus', 'b', ['b', 'd', 'p']), L('pig', 'p', ['p', 'b', 'g']), L('fan', 'f', ['f', 'v', 'p']), R('duck'), R('bell')] },
  { friend: 'Zig', title: 'Zig and the Chicken Shoe', funny: '신발을 걷어차니 닭이 앉은 의자 위로(5쪽)', twist: '신발 안의 닭이 노래를 한다', pages: [
    P(1, 'from', 'I am Zig. My shop is on a ship.', 'An armadillo in a yellow scarf stands in a tiny shoe shop built on the deck of a ship.'),
    P(2, 'likes', 'I wash shoes in the shop. I sing and sing.', 'Zig scrubs a shoe in a bucket, singing with its mouth wide open.'),
    P(3, 'likes', 'Lunch! I eat chicken.', 'Zig sits at a little table and happily eats a chicken lunch.'),
    P(4, 'fears', 'A big bath! I think it is cold.', 'A big bathtub of water; Zig curls into a ball, peeking (cosy, not scary).'),
    P(5, 'habit', 'I kick a shoe. The shoe is on the chair... with the chicken!', 'Funny: Zig kicks a shoe; it lands on a chair right next to a surprised chicken.'),
    P(6, 'gone', 'I sing. I sing. The ship is quiet.', 'The day the quiet passed: Zig opens its mouth to sing but no sound comes; the sea is silent.'),
    P(7, 'gone', 'I wish, I wish. A thing to sing!', 'Zig sits on the chair making a wish, eyes closed.'),
    P(8, 'meet', 'You see me. You sing! I sing!', 'The hero (back view) steps onto the ship and sings; Zig joins in.'),
    P(9, 'meet', 'Ship! A ship! We sing on the ship.', 'The hero and Zig sing together on deck; seagulls and waves make sounds again.'),
    P(10, 'twist', 'And the chicken? It is in my shoe. It can sing!', 'Surprise: the chicken sits inside the big shoe and sings loudly. Zig spins with laughter.'),
  ], quiz: [S('I wash shoes in the shop.', ['I wash shoes in the shop.', 'I eat chicken.', 'The ship is quiet.']), S('Lunch! I eat chicken.', ['Lunch! I eat chicken.', 'I kick a shoe.', 'I sing and sing.']), S('I kick a shoe.', ['I kick a shoe.', 'I wash shoes in the shop.', 'You see me.']), S('The ship is quiet.', ['The ship is quiet.', 'My shop is on a ship.', 'I think it is cold.']), A('We sing on the ship.'), A('It can sing!')] },
  { friend: 'Fub', title: 'Fub and the Big Cat', funny: '우유 컵 안에서 헤엄친다(5쪽)', twist: '무서운 큰 고양이가 Fub 와 함께 헤엄친다', pages: [
    P(1, 'from', 'I am Fub. I sleep in the spring tree.', 'A dormouse with golden bells on its ears sleeps in a blossoming spring tree.'),
    P(2, 'likes', 'I play with my friend. I smile.', 'Fub holds hands with a small bird friend, both smiling.'),
    P(3, 'likes', 'I drink milk. I clean my cup. I draw.', 'Fub sips milk, wipes the cup clean, then draws flowers with a crayon.'),
    P(4, 'fears', 'A big cat! I stop. I cry.', 'A big cat appears; Fub freezes and a tiny tear drops (cosy, not scary).'),
    P(5, 'habit', 'I swim... in my milk cup!', 'Funny: Fub swims laps in its milk cup, bells jingling.'),
    P(6, 'gone', 'I sing? I fly? Stop, stop. The spring is quiet.', 'The day the quiet passed: Fub\'s bells make no sound and the spring flowers stop swaying.'),
    P(7, 'gone', 'I want a friend. I want a song.', 'Fub sits alone on a branch, holding a silent bell.'),
    P(8, 'meet', 'You see me. You smile. I smile.', 'The hero (back view) reaches up to the branch; Fub smiles back.'),
    P(9, 'meet', 'I can sing! I can fly! Thank you, friend.', 'Fub leaps and glides down with spread arms, bells ringing again.'),
    P(10, 'twist', 'And the big cat? It can swim! It can swim with me!', 'Surprise: the big cat paddles in a pond with Fub riding on its head, both smiling.'),
  ], quiz: [S('I play with my friend.', ['I play with my friend.', 'I drink milk.', 'I stop. I cry.']), S('I drink milk.', ['I drink milk.', 'I clean my cup.', 'I smile.']), S('I swim in my milk cup!', ['I swim in my milk cup!', 'I want a song.', 'I can fly!']), S('The spring is quiet.', ['The spring is quiet.', 'I sleep in the spring tree.', 'You smile.']), A('I can sing! I can fly!'), A('Thank you, friend.')] },
  { friend: 'Bim', title: 'Bim on the Ice', funny: '케이크 위에서 스케이트를 탄다(5쪽)', twist: '잃어버린 이름이 얼음 위에 쪽지로 쓰여 있었다', pages: [
    P(1, 'from', 'I am Bim. My home is in a tree.', 'A beetle with a rainbow prism shell peeks from a hole in a tree.'),
    P(2, 'likes', 'I like ice. I skate on the ice.', 'Bim skates in little circles on a frozen pond.'),
    P(3, 'likes', 'I bake a cake. I make a nice note.', 'Bim bakes a small cake and writes a note with a pencil.'),
    P(4, 'fears', 'A phone! Ring, ring! I sit in my home.', 'A big phone rings on a stump; Bim hides back in its tree hole (cosy, not scary).'),
    P(5, 'habit', 'I play a game. I skate... on a cake!', 'Funny: Bim skates right across the top of its cake, leaving tracks in the icing.'),
    P(6, 'gone', 'Time to wake. My name?', 'The day the quiet passed: Bim wakes up and cannot remember its name; its shell is dull.'),
    P(7, 'gone', 'I think and think. My name?', 'Bim sits on the ice, thinking hard, a blank note in front of it.'),
    P(8, 'meet', 'You see me. You make a note.', 'The hero (back view) writes something on a note and holds it out.'),
    P(9, 'meet', 'My name is Bim! It is a nice name.', 'Bim\'s shell flashes rainbow colors as it reads the note.'),
    P(10, 'twist', 'And the note? It is my name... on the ice!', 'Surprise: Bim\'s name was scratched in the ice by its own skates all along. Bim laughs.'),
  ], quiz: [S('I skate on the ice.', ['I skate on the ice.', 'I bake a cake.', 'Time to wake.']), S('I bake a cake.', ['I bake a cake.', 'I play a game.', 'I like ice.']), S('My home is in a tree.', ['My home is in a tree.', 'I make a nice note.', 'My name is Bim!']), S('I play a game.', ['I play a game.', 'I think and think.', 'You make a note.']), A('My name is Bim!'), A('It is a nice name.')] },
  { friend: 'Teb', title: 'Teb and the Cheese Paint', funny: '열고 보고 기다리다 둘 다 잠든다(5쪽)', twist: '치즈가 물감 속에, 그리고 네 코 위에', pages: [
    P(1, 'from', 'I am Teb. We are two, and we are one.', 'A clam with two shell halves; a little white face inside holds cymbals in both hands.'),
    P(2, 'likes', 'We like cheese. We cook a good lunch.', 'Teb cooks cheese in a tiny pan, both shell halves helping.'),
    P(3, 'likes', 'We paint at school. Look! A new day.', 'Teb paints a sunrise at a little school desk.'),
    P(4, 'fears', 'We are afraid of the deep sea.', 'Deep blue water below; Teb shuts its shell, only eyes peeking (cosy, not scary).'),
    P(5, 'habit', 'We open, and we look. We wait, and we sleep!', 'Funny: Teb opens its shell to look, waits... and both halves fall asleep mid-wait.'),
    P(6, 'gone', 'The day is gray. Our paint is gray.', 'The day the quiet passed: Teb\'s paints and the school wall turn gray and silent.'),
    P(7, 'gone', 'We wait and wait.', 'Teb sits alone on the beach, cymbals still.'),
    P(8, 'meet', 'You see Teb. We meet you!', 'The hero (back view) crouches; Teb opens wide and clashes its cymbals softly.'),
    P(9, 'meet', 'Good day! See the cloud?', 'The clouds part and color returns to Teb\'s paints.'),
    P(10, 'twist', 'And the cheese? It is in the paint... on your nose!', 'Surprise: a dab of cheesy yellow paint is on the hero\'s nose (seen from the side, no face detail). Teb laughs.'),
  ], quiz: [S('We like cheese.', ['We like cheese.', 'We paint at school.', 'We wait and wait.']), S('We paint at school.', ['We paint at school.', 'We cook a good lunch.', 'The day is gray.']), S('The day is gray.', ['The day is gray.', 'Look! A new day.', 'We meet you!']), S('We cook a good lunch.', ['We cook a good lunch.', 'We like cheese.', 'See the cloud?']), A('Good day! See the cloud?'), A('We meet you!')] },
  { friend: 'Vun', title: 'Vun and the Market Party', funny: '셔츠를 북에 입힌다(5쪽)', twist: '조용하던 시장이 Vun 의 첫 파티가 된다', pages: [
    P(1, 'from', 'I am Vun. My home is in a dark forest.', 'A raccoon-badger with a drum on its belly stands in a starlit forest (gentle, not scary).'),
    P(2, 'likes', 'I like a party. I am ready!', 'Vun puts on a party hat and holds up drumsticks.'),
    P(3, 'likes', 'My drum! My voice! Come to the party.', 'Vun drums and sings; small forest animals come out to listen.'),
    P(4, 'fears', 'The city is far and big. I am afraid.', 'Far away a big city glows; Vun hugs its drum (cosy, not scary).'),
    P(5, 'habit', 'My shirt is on... my drum!', 'Funny: Vun has dressed its drum in a shirt and wears nothing but a hat itself, very proud.'),
    P(6, 'gone', 'My voice? My drum? The market is quiet.', 'The day the quiet passed: the forest market stalls are silent; Vun\'s drum makes no sound.'),
    P(7, 'gone', 'I turn and turn. It is dark.', 'Vun turns around and around in the dark path, looking for the sound.'),
    P(8, 'meet', 'You see me. Your hand is warm.', 'The hero (back view) holds Vun\'s paw; a lantern glows warm.'),
    P(9, 'meet', 'Far? Come, I know the way.', 'Vun leads the hero along the forest path, tail lit like a lantern.'),
    P(10, 'twist', 'And the first party? It is at the market!', 'Surprise: the quiet market bursts into a party with lanterns and drums, the city lights twinkling far away.'),
  ], quiz: [S('I like a party.', ['I like a party.', 'I am afraid.', 'I turn and turn.']), S('The city is far and big.', ['The city is far and big.', 'The market is quiet.', 'Your hand is warm.']), S('My shirt is on my drum!', ['My shirt is on my drum!', 'My drum! My voice!', 'I am ready!']), S('Your hand is warm.', ['Your hand is warm.', 'Come to the party.', 'It is dark.']), A('Far? Come, I know the way.'), A('I am ready!')] },
]
const toks = (s) => (s.toLowerCase().replace(/’/g, "'").match(/[a-z']+/g) ?? [])
const known = (w, set) => set.has(w) || (w.endsWith('es') && set.has(w.slice(0, -2))) || (w.endsWith('s') && set.has(w.slice(0, -1)))
const report = []; let fail = 0
for (const b of BOOKS) {
  const f = roster.friends.find((x) => x.name === b.friend)
  const uid = `i${f.island}-l${String(5 * (f.island - 1) + f.level).padStart(2, '0')}-u6`
  const u = units.find((x) => x.unit === uid)
  const set = new Set([...u.learned_through, ...FUNC, ...NAMES].map((w) => w.toLowerCase()))
  const used = new Set(b.pages.flatMap((p) => toks(p.text)))
  const unknown = [...used].filter((w) => !known(w, set))
  const quizWords = b.quiz.flatMap((q) => (q.kind === 'listen_match_letter' ? [q.say] : [q.say, ...(q.options ?? [])].flatMap(toks)))
  const quizBad = [...new Set(quizWords.filter((w) => !known(w, set)))]
  const hit = f.words.filter((w) => used.has(w) || used.has(w + 's') || used.has(w + 'es'))
  const cover = Math.round((hit.length / f.words.length) * 100)
  const long = b.pages.filter((p) => p.text.split(/[.!?]+/).some((s) => toks(s).length > 8)).map((p) => p.n)
  const want = f.island === 2 ? 8 : 10
  const letterBad = b.quiz.filter((q) => q.kind === 'listen_match_letter' && (q.say[0] !== q.answer || !q.options.includes(q.answer))).map((q) => q.say)
  const ok = !unknown.length && !quizBad.length && cover >= 80 && b.pages.length === want && b.quiz.length === 6 && !long.length && !letterBad.length
  if (!ok) fail++
  b.island = f.island; b.level_id = f.level_id; b.level_title = f.level_title; b.ref = f.art ? `${f.art.file.split('/').pop()} 윗줄 ${f.art.position}째` : null; b.words = f.words
  b.check = { unit: uid, unknown, quiz_unknown: quizBad, letter_bad: letterBad, bundle: f.words.length, met: hit.length, cover, missing: f.words.filter((w) => !hit.includes(w)), long_pages: long, ok }
  report.push({ friend: b.friend, ...b.check })
}
for (const isl of [2, 3]) {
  const bs = BOOKS.filter((b) => b.island === isl)
  fs.writeFileSync(`docs/vocaflow-2.0/PLAY_FRIEND_BOOKS_ISL${isl}.json`, JSON.stringify({ schema: 'vocaflow/play-friend-books@1', made: '2026-12-29 41차', island: isl, design: 'main/docs/vocaflow-2.0/PLAY_FRIEND_BOOKS_AND_GOODS_DESIGN.md §2', for: 'D1 쪽 그림(scene 한 줄) · 구현(책 · 문항)',
    rules: ['주인공은 이름 없이 you · 그림은 뒷모습(얼굴 없음).', '글은 그 레벨을 마친 자리의 아는 낱말 + 읽어 주기 기능어 + 친구 이름만 · -ing/-ed 없음.', isl === 2 ? '문항: 듣고 글자 · 소리 짝짓기(say 를 듣고 첫 글자 answer 를 options 셋에서) 넷 · 낱말 읽기 둘.' : '문항: 문장 듣고 고르기(say 를 듣고 options 셋에서 같은 문장) 넷 · 한 문장 소리 내어 읽기 둘.', '틀려도 도움을 받아 지나간다. 쪽만 넘겨서는 마쳐지지 않는다.', '무섭지 않게 — 무서운 것 쪽은 포근하게.', '장면의 친구 생김새는 ROSTER art(첫 모습).'], books: bs }, null, 1) + '\n')
}
console.log(JSON.stringify(report.map((r) => ({ f: r.friend, unk: r.unknown, q: r.quiz_unknown, lb: r.letter_bad, cover: r.cover, miss: r.missing, long: r.long_pages, ok: r.ok }))))
process.exit(fail ? 1 : 0)

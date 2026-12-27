// art-src/game/story/story-r13-lists.mjs
// 13회차 그림 규칙 1(사용자 지시 2026-12-24) — 그리기 전 목록. 쪽마다 문장에서 「보여야 할 것」(물건·개수·색·관계·my/our 단서)과
// 「없어야 할 것」을 적고, 프롬프트(prompts-json.mjs)와 판정(judge.mjs)에 같은 목록을 쓴다.
// 같은 책의 같은 물건은 책 머리(LOOK)에서 색·모양을 한 번 정한다.
// 16회차(사용자 지시 2026-12-25): 책의 색 기준은 「이미 통과한 쪽에서 가장 많이 쓰인 색」이다 — u4 하늘은 살구색(통과 쪽 p2~6·p8),
//   u1 바다는 다른 쪽의 청록 바다·하늘은 연한 하늘색(p1·p3~6·p8). 판정표에 시선·몸 방향 칸(gaze_ok)을 더했다(u5 p3 고양이가 공 대신 보는 사람을 봄).
// 책 물음(QUESTION)은 어드민 꾸러미 정본(읽기만): r12/unit-fit3-r3-stories.json(u1·u2·u5) · r13/unit-fit3-r4-held-stories.json(u4).
//   choices·answer 는 정본의 0부터 센 그림 번호를 1부터 센 쪽 번호로 옮긴 것이다.
// 이 네 편의 문장에는 my/our 단서가 없다(Dad·Mom 은 부르는 말) — 그래서 소유 단서 항목은 비어 있다.

const U1 = 'unit-fit3-i3-l11-u1'
const U2 = 'unit-fit3-i3-l11-u2'
const U4 = 'unit-fit3-i3-l11-u4'
const U5 = 'unit-fit3-i3-l11-u5'
import { R16B } from './story-r16b.mjs'
const U6 = 'unit-fit3-i3-l11-u6' // 16회차 책 단위
const L12U1 = 'unit-fit3-i3-l12-u1'

/** 책 머리: 이 책에서 두 번 이상 나오거나 원화가 되는 것의 정해진 색·모양 */
export const LOOK = {
  [U1]: [
    'Dad = the dad master (brown moustache, teal shirt)',
    'fish = the fish master',
    'duck = one small round bright yellow paper duck with an orange beak',
    'train = red engine with a round chimney + two small blue cars, black round wheels',
    'truck = one orange truck, rounded cab, open empty cargo bed',
    'shoe = the shoe master shape, colored all yellow',
    'cookie = one round golden-brown cookie with dark-brown chocolate chips',
    'boat = one small wooden sailboat with one white triangle sail',
    'place = the same light wooden paper pier and the same calm layered turquoise-teal paper sea (about #2FB0CC, thin light-aqua wave lines) on every page, as on the other passed pages; never a big ship',
    'sky = the same plain evenly lit light-blue paper sky on every page; no sun, no glow, no bright corner',
  ],
  [U2]: [
    'Mom = the mom master (light-purple dress, white flower)',
    'table = the same plain light wooden paper tabletop in front of a plain cream paper wall on every page, clearly visible under the food',
    'sky = indoors on every page: no window, no sky, even soft light, no glow',
    'pizza = one triangle slice, golden crust, red sauce, yellow cheese, round red pepperoni',
    'salad = one round white bowl: green lettuce, red tomato, orange carrot strips',
    'soup = one round blue bowl of orange-red soup with white steam ribbons',
    'hamburger = one sesame bun, brown patty, green lettuce, yellow cheese, red tomato',
    'cookie = the cookie master',
    'cake = the cake master, one single cake',
  ],
  [U4]: [
    'child = one pink paper axolotl child in a plain red t-shirt, three gill stalks each side',
    'king = pink axolotl, gold three-point crown, long red cape',
    'queen = pink axolotl, gold crown with round jewels, long purple gown',
    'lion = big round layered orange mane',
    'pig = round pink pig, round snout, curly tail',
    'duck = the duck master (yellow)',
    'guitar = one warm-brown wooden guitar seen from the back (smooth rounded body, long neck, headstock); strings, pegs and sound hole are not shown',
    'radio = one small rounded red-orange retro radio, round grille, two knobs, short antenna',
    'place = the same green paper meadow on every page; nobody is singing, no music notes',
    'sky = the same plain evenly lit soft apricot (light peach-orange, about #FABD9D) paper sky on every page, the color of the other passed pages; never blue; no sun, no glow, no bright corner',
  ],
  [U5]: [
    'ball = the soccer master: one round black-and-white soccer ball',
    'dog = the dog master (brown) · cat = the cat master (orange) · duck = the duck master (yellow) · pig = the pig master (pink) · horse = the horse master (brown)',
    'medal = one round gold medal with a red ribbon',
    'place = the same green paper grass field on every page; no animal is kicking',
    'sky = the same plain evenly lit light-blue paper sky on every page (never pink); no sun, no glow, no bright corner',
  ],
  [U6]: [
    'Dad = the dad master (brown moustache, teal shirt)',
    'cookie = the cookie master; candy = one round red-and-white swirl candy in a clear twisted wrapper',
    'doll = one small rag doll, round face, yellow yarn hair, pink dress (a toy, not an axolotl); ball = one plain solid red ball',
    'gold = one chunky rounded gold nugget with a few flat gold coins',
    'place = the same plain light wooden paper tabletop (floor on the dog-and-cat page) in front of the same plain warm-cream paper wall (about #F3E6C8) on every page',
  ],
  [L12U1]: [
    'moon = the moon master; bird = the bird master shape colored all yellow; king = the king master (gold three-point crown, long red cape)',
    'ring = one gold ring with one round blue jewel, on a small round red cushion; cup = the cup master shape colored all red',
    'cat = the cat master; baby = one tiny axolotl baby in a white onesie',
    'place = the same simple dark-green paper meadow on every page',
    'sky = the same plain evenly lit soft dusk-lavender paper evening sky (about #9C93CF) on every page; no stars; the moon only where the sentence names it',
  ],
}

/** 책 물음(정본) — choicePages·answerPage 는 1부터 센 쪽 */
export const QUESTION = {
  [U1]: { prompt_ko: '오리는 어느 그림에 있었나요?', target: 'duck', choicePages: [2, 3, 5], answerPage: 3 },
  [U2]: { prompt_ko: '피자는 어느 그림에 있었나요?', target: 'pizza', choicePages: [2, 3, 4], answerPage: 2 },
  [U4]: { prompt_ko: '기타는 어느 그림에 있었나요?', target: 'guitar', choicePages: [6, 7, 8], answerPage: 7 },
  [U5]: { prompt_ko: '고양이는 어느 그림에 있었나요?', target: 'cat', choicePages: [2, 3, 6], answerPage: 3 },
  [U6]: { prompt_ko: '인형은 어느 그림에 있었나요?', target: 'doll', choicePages: [2, 3, 4], answerPage: 3 },
  [L12U1]: { prompt_ko: '반지는 어느 그림에 있었나요?', target: 'ring', choicePages: [2, 4, 6], answerPage: 4 },
}

// 13회차: 화풍의 「왼쪽 위 해에서 오는 빛」을 그림 속 해로 그려 extra 로 떨어짐(u4-p1·p2·p3) — 해는 그림 밖 빛일 뿐 그리지 않는다
const NO = ['any text, letters or numbers', 'humans or human hands', 'any other character, animal or object not listed above', 'a visible sun or sun glow in the sky (the sunlight comes from outside the picture)']
/** 쪽 목록: [sid, page] → { must: [...], not: [...] } (not 끝에 NO 공통을 붙인다) */
const L = {
  [`${U1}/1`]: { must: ['Dad (dad master), 1, full body, on the pier, body and head turned toward the sea, eyes looking out over the water (not at the viewer)', 'empty calm sea'], not: ['any ship or boat', 'Pip'] },
  [`${U1}/2`]: { must: ['the fish (fish master), 1, leaping a little out of the sea beside the pier'], not: ['any ship or boat', 'a second fish'] },
  [`${U1}/3`]: { must: ['duck, 1, small round bright yellow, orange beak, floating on the sea by the pier'], not: ['any ship or boat', 'ducklings or a second duck'] },
  [`${U1}/4`]: { must: ['toy train, 1: red engine + 2 blue cars, on a short wooden track, on the pier'], not: ['any ship or boat', 'passengers or driver'] },
  [`${U1}/5`]: { must: ['truck, 1, orange, side view, empty cargo bed, on the pier'], not: ['any ship or boat', 'driver', 'cargo'] },
  [`${U1}/6`]: { must: ['shoe, exactly 1, shoe-master shape, all yellow, on the pier'], not: ['any ship or boat', 'a second shoe', 'a foot inside'] },
  [`${U1}/7`]: { must: ['cookie, 1, round golden-brown with dark chocolate chips, on the pier'], not: ['any ship or boat', 'plate', 'a second cookie'] },
  [`${U1}/8`]: { must: ['boat, 1, small wooden sailboat with one white triangle sail, floating by the pier'], not: ['a big ship', 'anyone in the boat', 'a second boat'] },
  [`${U1}/9`]: { must: ['Dad (dad master) on the pier, left', 'the boat (boat master) on the sea, right', 'Dad looking at the boat'], not: ['a big ship', 'Pip', 'a second boat'] },
  [`${U2}/1`]: { must: ['Mom (mom master), waist up, behind the table, smiling', 'the table is empty'], not: ['any food', 'Pip'] },
  [`${U2}/2`]: { must: ['pizza, exactly 1 triangle slice (golden crust, red sauce, yellow cheese, red pepperoni), on the table'], not: ['plate', 'a whole pizza or a second slice', 'other food'] },
  [`${U2}/3`]: { must: ['salad, 1 round white bowl (green lettuce, red tomato, orange carrot), on the table'], not: ['fork', 'other food'] },
  [`${U2}/4`]: { must: ['soup, 1 round blue bowl of orange-red soup', 'white steam ribbons showing it is hot'], not: ['spoon', 'other food'] },
  [`${U2}/5`]: { must: ['hamburger, exactly 1 (sesame bun, patty, lettuce, cheese, tomato), on the table'], not: ['plate', 'fries', 'other food'] },
  [`${U2}/6`]: { must: ['cookie, exactly 1 (cookie master), on the table'], not: ['plate', 'other food'] },
  [`${U2}/7`]: { must: ['cake, exactly 1 (cake master), on the table'], not: ['plate', 'candles', 'other food'] },
  [`${U2}/8`]: { must: ['Mom (mom master), waist up, behind the table, thinking face', 'cake, exactly 1 (cake master), on the table in front of her', 'Mom looking at the cake'], not: ['Pip', 'plates', 'other food'] },
  [`${U4}/1`]: { must: ['axolotl child, 1, red t-shirt, both arms spread wide, big smile, on the meadow'], not: ['Pip', 'music notes', 'a microphone'] },
  [`${U4}/2`]: { must: ['axolotl king, 1, gold three-point crown, long red cape, smiling, on the meadow'], not: ['the queen', 'throne', 'music notes'] },
  [`${U4}/3`]: { must: ['axolotl queen, 1, gold crown with round jewels, long purple gown, smiling, on the meadow'], not: ['the king', 'throne', 'music notes'] },
  [`${U4}/4`]: { must: ['lion, 1, big round layered orange mane, sitting, smiling, on the meadow'], not: ['music notes', 'other animals'] },
  [`${U4}/5`]: { must: ['pig, 1, round pink, round snout, curly tail, smiling, on the meadow'], not: ['mud', 'fence', 'music notes'] },
  [`${U4}/6`]: { must: ['duck, 1 (duck master, yellow), standing on the meadow, smiling'], not: ['music notes', 'ducklings or a second duck'] },
  [`${U4}/7`]: { must: ['guitar, exactly 1, warm-brown wood, seen from the back (no strings, pegs or sound hole shown), clearly guitar-shaped, leaning upright on the meadow'], not: ['anyone playing it', 'music notes'] },
  [`${U4}/8`]: { must: ['radio, exactly 1, small rounded red-orange retro radio, round grille, two knobs, short antenna, on the meadow'], not: ['music notes or sound lines', 'text on the radio'] },
  [`${U5}/1`]: { must: ['soccer ball, exactly 1, black-and-white, on the grass field', 'a small white goal far behind'], not: ['any animal or character'] },
  [`${U5}/2`]: { must: ['dog, 1 (dog master), looking at the ball', 'soccer ball, exactly 1 (soccer master), on the grass in front'], not: ['kicking', 'a second ball'] },
  [`${U5}/3`]: { must: ['cat, 1 (cat master), sitting, head, eyes and body turned toward the ball (looking at the ball, not at the viewer)', 'soccer ball, exactly 1 (soccer master), on the grass in front'], not: ['kicking', 'a second ball'] },
  [`${U5}/4`]: { must: ['duck, 1 (duck master), next to the ball', 'soccer ball, exactly 1 (soccer master)'], not: ['kicking', 'a second ball'] },
  [`${U5}/5`]: { must: ['pig, 1 (pig master), looking at the ball', 'soccer ball, exactly 1 (soccer master), on the grass in front'], not: ['kicking', 'a second ball'] },
  [`${U5}/6`]: { must: ['horse, 1 (horse master), left, side-on, all four legs visible, head turned toward the ball with neck lowered and muzzle pointing down at it (eyes on the ball, not on the viewer)', 'soccer ball, exactly 1 (soccer master), lower right, far from the horse'], not: ['kicking', 'a second ball'] },
  [`${U5}/7`]: { must: ['horse, 1 (horse master), close view, looking down at the ball', 'soccer ball, exactly 1 (soccer master), on the grass just in front of the front hooves', 'all hooves on the ground'], not: ['kicking', 'a second ball'] },
  [`${U5}/8`]: { must: ['horse, 1 (horse master), left', 'medal, exactly 1, round gold with a red ribbon, hanging on a small wooden post, right'], not: ['the horse wearing the medal', 'ball', 'podium'] },
  [`${U6}/1`]: { must: ['Dad (dad master), 1, waist up, behind the table, smiling, looking down at the empty tabletop (not at the viewer)', 'the tabletop is empty'], not: ['any food, toy or gold', 'Pip'] },
  [`${U6}/2`]: { must: ['cookie, exactly 1 (cookie master), left', 'candy, exactly 1, red-and-white swirl in a clear twisted wrapper, right'], not: ['plate', 'a doll or a ball', 'other food'] },
  [`${U6}/3`]: { must: ['doll, exactly 1, small rag doll (round face, yellow yarn hair, pink dress), sitting, left', 'ball, exactly 1, plain solid red, right'], not: ['a soccer ball or patterned ball', 'food', 'the doll as an axolotl or a person'] },
  [`${U6}/4`]: { must: ['pizza, exactly 1 slice (pizza master), left', 'soup, 1 bowl (soup master) with white steam ribbons, right'], not: ['plate', 'spoon', 'a doll', 'other food'] },
  [`${U6}/5`]: { must: ['dog, 1 (dog master), sitting, left', 'cat, 1 (cat master), sitting, right', 'on the wooden floor before the same cream wall'], not: ['a doll', 'hands touching', 'other animals'] },
  [`${U6}/6`]: { must: ['gold, 1 small pile: one chunky gold nugget + a few flat gold coins, on the table'], not: ['treasure chest', 'bag', 'a doll', 'other objects'] },
  [`${U6}/7`]: { must: ['Dad (dad master), waist up, behind the table, thinking face, eyes looking down at the two things on the table (not at the viewer)', 'cookie, exactly 1 (cookie master), left', 'gold (gold master), 1 small pile, right'], not: ['Pip', 'a doll', 'other food or objects'] },
  [`${L12U1}/1`]: { must: ['moon (moon master), 1, high in the dusk-lavender evening sky', 'the dark-green meadow below'], not: ['any character or animal', 'stars', 'music notes'] },
  [`${L12U1}/2`]: { must: ['bird, 1, bird-master shape colored all yellow, beak a little open, perched on one short fence post'], not: ['flying', 'music notes', 'the moon', 'a ring'] },
  [`${L12U1}/3`]: { must: ['king (king master), 1, full body, gold three-point crown, long red cape, smiling'], not: ['queen', 'throne', 'music notes', 'the moon', 'a ring'] },
  [`${L12U1}/4`]: { must: ['ring, exactly 1, gold with one round blue jewel, upright on a small round red cushion on a short stump'], not: ['hands or fingers', 'a second ring', 'the moon'] },
  [`${L12U1}/5`]: { must: ['king (king master), 1, left, looking at the ring (not at the viewer)', 'ring (ring master) on its red cushion and stump, right'], not: ['queen', 'wedding scene or guests', 'music notes', 'the moon'] },
  [`${L12U1}/6`]: { must: ['cup, exactly 1, cup-master shape colored all red, upright and empty on a short stump'], not: ['the king', 'hands', 'drink spilling', 'a ring', 'the moon'] },
  [`${L12U1}/7`]: { must: ['cat (cat master), 1, sitting on the grass at the bottom of one small tree, looking up at the branches (not at the viewer)'], not: ['the cat climbing', 'music notes', 'a ring', 'the moon'] },
  [`${L12U1}/8`]: { must: ['baby axolotl, 1, tiny, white onesie, sitting, big smile, both arms up'], not: ['Pip', 'adults', 'music notes', 'a ring', 'the moon'] },
  [`${L12U1}/9`]: { must: ['baby (baby master), 1, sitting on the grass, left, looking up at the moon (not at the viewer)', 'moon (moon master), 1, high in the sky, right'], not: ['music notes', 'other characters', 'a ring'] },
}

// 16회차 나머지 21편 — books-r16.json(story-r16b.mjs 와 같은 원본)
for (const b of R16B) {
  LOOK[b.sid] = b.look
  QUESTION[b.sid] = b.question
  for (const p of b.pages) if (!p.skip) L[`${b.sid}/${p.n}`] = { must: p.must, not: p.not, sunOk: /\bsun\b/i.test(p.text) }
}

// 문장이 해를 말하는 쪽(예: 「The sun is bright」)은 해 하나를 그린다 — 공통 NO 의 「해 금지」만 뺀다(빛 번짐·광선은 여전히 금지)
const NO_SUN_OK = [...NO.filter((x) => !x.startsWith('a visible sun')), 'sun rays, glow or a bright corner around the sun']
export const listFor = (sid, n) => {
  const x = L[`${sid}/${n}`]
  return x ? { must: x.must, not: [...x.not, ...(x.sunOk ? NO_SUN_OK : NO)], look: LOOK[sid] ?? [] } : null
}

/** 프롬프트 끝에 붙이는 같은 목록(영어) */
export const listText = (sid, n) => {
  const x = listFor(sid, n)
  if (!x) return ''
  return ` CHECKLIST — MUST SHOW: ${x.must.join('; ')}. MUST NOT SHOW: ${x.not.join('; ')}. BOOK LOOK (keep identical on every page of this book): ${x.look.join('; ')}.`
}

// art-src/game/story/story-r8.mjs
// 이야기 쪽 그림 8회차 — ① 여러 책에 나오는 낱말의 원화(story/masters/<낱말>.png)에 맞춰 다시 그릴 쪽 · ② 유닛 7·8·9·10·11·13·15·16·19·20 열 편 63쪽.
// 원문: Vocaflow-play-method-admin scripts/play/own-stories/unit-fit-passed-20261223.json (읽기만, 커밋 323158ef3). 쪽 문장이 말하는 것만 한 장면에 담는다.
// 원화 규칙: 7회차 통과 쪽에서 정한 원화는 지금 파일을 masters/ 에 얼려 둔다(다시 그려도 원화는 안 바뀐다).
//   새 낱말 원화는 처음 나오는 쪽이 판정을 통과하면 masters/ 로 복사한다(story/r8-watch.mjs). 원화를 쓰는 쪽은 원화가 있어야 그린다.
import { STYLE } from '../tools/prompts.mjs'

export const PIP = 'PIP, exactly the same character as in the first attached reference (pink axolotl, three pairs of feathery side gills, green beanie with two white stripes and a tiny yellow seashell on top, yellow sleeveless top, navy shorts, compass pendant, thick pink tail), same proportions and colors'
const SKY = 'a simple papercraft backdrop of soft layered paper sky above low rolling green paper hills'
const NIGHT = 'a simple papercraft backdrop of deep blue layered paper night sky above low dark-green paper hills'
const ROOM = 'a simple cozy papercraft room backdrop: plain cream paper wall and a light wooden paper floor'
const TABLE = 'standing on a plain light wooden paper tabletop in front of a plain cream paper wall'
const MEADOW = 'standing on a simple green paper meadow under a soft paper sky'
const HILL = 'resting on the top of a low rounded green paper hill under a bright blue layered paper day sky with soft paper hills (the same outdoor stage as the other pages of this book; no sun visible)'
// 몸 책(7·13)의 「나」 — 핍은 귀·머리카락이 없어 핍 정체를 바꾸지 않으려고 이 두 편만 원숭이 친구를 나로 둔다(사람 아님)
const MONKEY = 'MOMO, a small friendly paper monkey child (light-brown paper fur, a curly tuft of BROWN paper hair on top of the head, round cream face patch, two round ears on the sides, simple dot eyes, tiny smile, round cheek stickers, plain light-green paper t-shirt)'
const FAMILY = 'a family of pink paper axolotls in the same papercraft style as PIP (same body shape and feathery side gills, NOT wearing Pip\'s beanie, top or compass)'
const STEAM = 'three soft curling white paper steam ribbons rising from it to show it is HOT'
const COLD = 'a cold feeling shown only by a pale icy-blue paper tint in the air and two tiny paper shiver lines beside the body'

/** 원화: 낱말 → 원화 원본 쪽(7회차 통과 쪽은 지금 파일을 얼림 · new 는 8회차에 처음 그리는 쪽) */
export const MASTERS = {
  sun: { from: 'unit-fit-sky-things/p1', frozen: true },
  moon: { from: 'unit-fit-sky-things/p2', frozen: true },
  star: { from: 'unit-fit-sky-things/p3', frozen: true },
  cup: { from: 'unit-fit-sky-things/p5', frozen: true },
  book: { from: 'unit-fit-sky-things/p6', frozen: true },
  egg: { from: 'unit-fit-sky-things/p8', frozen: true },
  cat: { from: 'unit-fit-animals/p1', frozen: true },
  bed: { from: 'unit-fit-my-room/p2', frozen: true },
  bag: { from: 'unit-fit-my-room/p3', frozen: true },
  box: { from: 'unit-fit-my-room/p4', frozen: true },
  rain: { from: 'unit-fit-sky-things/p4', frozen: false },
  hat: { from: 'unit-fit-colors/p5', frozen: false },
  momo: { from: 'unit-fit-body-friends/p1', frozen: false },
  mom: { from: 'unit-fit-my-family/p1', frozen: false },
  bread: { from: 'unit-fit-breakfast/p1', frozen: false },
  cake: { from: 'unit-fit-breakfast/p7', frozen: false },
  horse: { from: 'unit-fit-big-small/p1', frozen: false },
  shoe: { from: 'unit-fit-dress-up/p3', frozen: false },
}
export const masterFile = (w) => `story/masters/${w}.png`

/**
 * 8회차에 (다시) 그리는 쪽: [story id, unitNo, page, text, scene, masters[], chain?]
 * masters = 이 쪽이 맞춰야 하는 원화 낱말 · chain = 같은 책 앞 쪽(원화가 아닌 같은 대상·인물 일관성)
 */
export const R8_PAGES = [
  // ── ① 다시 그리기: sky-things 를 한 화법(바깥 언덕·하늘 무대)으로 · 해·달걀·모자를 원화에 맞춤 · 의심 4쪽
  ['unit-fit-sky-things', 1, 4, 'I see blue rain.', `many clearly BLUE paper raindrops falling across the page (no cloud) above low rolling green paper hills, under the same bright blue layered paper sky as the sun master page but a little softer and greyer for rain. No cloud, no sun, no umbrella, no puddle characters, no other objects.`, []],
  ['unit-fit-sky-things', 1, 5, 'Here is my red cup.', `the SAME red paper cup as the cup master (same shape and round handle), large and centered, ${HILL}. Empty cup, no drink, no hands, no table, no other objects.`, ['cup']],
  ['unit-fit-sky-things', 1, 6, 'Here is my book.', `the SAME open picture book as the book master (red cover, completely BLANK cream pages, no writing, no pictures), large and centered, ${HILL}. No hands, no table, no other objects.`, ['book']],
  ['unit-fit-sky-things', 1, 8, 'It is my egg!', `the SAME smooth white paper egg as the egg master, now clearly an egg, large and centered, ${HILL}. Daylight. No nest, no hands, no table, no other objects.`, ['egg']],
  ['unit-fit-colors', 2, 1, 'I see red, blue, and yellow.', `exactly THREE large flat round discs of plain colored paper lying side by side (just three paper color circles, no containers, no paint, no pots): left RED, middle BLUE, right YELLOW, large and centered, ${TABLE}. No brushes, no other objects.`, []],
  ['unit-fit-colors', 2, 2, 'I see green, orange, and pink.', `exactly THREE large flat round discs of plain colored paper, the same discs as in the chained page: left GREEN, middle ORANGE, right PINK, large and centered, ${TABLE}. No containers, no pots, no paint, no brushes, no other objects.`, [], 'unit-fit-colors/p1'],
  ['unit-fit-colors', 2, 3, 'I see brown, black, and white.', `exactly THREE large flat round discs of plain colored paper, the same discs as in the chained page: left BROWN, middle BLACK, right WHITE, large and centered, ${TABLE}. No containers, no pots, no paint, no brushes, no other objects.`, [], 'unit-fit-colors/p1'],
  ['unit-fit-colors', 2, 4, 'The sun is yellow.', `the SAME bright YELLOW paper sun as the sun master (same petal-ray shape), large in the center of ${SKY}. No clouds, no other objects.`, ['sun']],
  ['unit-fit-colors', 2, 5, 'My hat is green.', `one single plain all-GREEN paper bucket hat (soft rounded crown and a gently curved brim, everything the same green: NO band, no ribbon, no stripes, no decoration), large and centered, ${TABLE}. Nobody wearing it, no hands, no other objects.`, []],
  ['unit-fit-numbers', 3, 1, 'I see one sun.', `exactly ONE sun, the SAME yellow paper sun as the sun master (same petal-ray shape), large in the center of ${SKY}. No clouds, no moon, no stars, no other objects.`, ['sun']],
  ['unit-fit-numbers', 3, 4, 'Here are two green hats.', `exactly TWO identical copies of the green hat master (plain all-green paper bucket hat, no band) side by side, large and centered, ${TABLE}. Count: two hats only. Nobody wearing them, no other objects.`, ['hat']],
  ['unit-fit-numbers', 3, 5, 'Here is one egg.', `exactly ONE egg, the SAME smooth white paper egg as the egg master (smooth surface, NO swirl or stripe pattern), large and centered, ${TABLE}. No nest, no other eggs, no other objects.`, ['egg']],
  ['unit-fit-numbers', 3, 6, 'Here are two eggs!', `exactly TWO copies of the egg master (smooth white paper eggs, NO swirl pattern) side by side, large and centered, ${TABLE}. Count: two eggs only. No nest, no other objects.`, ['egg']],

  // ── ② 유닛 7 This Is My Head — 나 = 모모(원숭이 친구)
  ['unit-fit-body-friends', 7, 1, 'This is my head.', `a close-up of the HEAD of ${MONKEY}, the head large and centered, filling the middle of the page, against a plain soft cream paper backdrop. Only the head and a little of the shoulders. No other characters or objects.`, []],
  ['unit-fit-body-friends', 7, 2, 'Here are my two eyes.', `a close-up of the face of the SAME monkey MOMO as the momo master, framed so the TWO round dot eyes are large and clearly the focus in the center, against a plain soft cream paper backdrop. Count: two eyes. No other characters or objects.`, ['momo']],
  ['unit-fit-body-friends', 7, 3, 'This is my ear.', `a side close-up of the SAME monkey MOMO as the momo master, framed so ONE round ear is large and clearly the focus in the center, against a plain soft cream paper backdrop. No other characters or objects.`, ['momo']],
  ['unit-fit-body-friends', 7, 4, 'This is my mouth.', `a close-up of the face of the SAME monkey MOMO as the momo master, framed so the smiling MOUTH is large and clearly the focus in the center, against a plain soft cream paper backdrop. No teeth details, no other characters or objects.`, ['momo']],
  ['unit-fit-body-friends', 7, 5, 'This is my hand.', `ONE open paper HAND of the SAME monkey MOMO as the momo master (light-brown paper fur on the arm, soft rounded fingers), raised and shown large in the center, the rest of Momo small and partly visible, against a plain soft cream paper backdrop. Only one hand shown clearly. No other characters or objects.`, ['momo']],
  ['unit-fit-body-friends', 7, 6, 'This is my foot.', `ONE paper FOOT of the SAME monkey MOMO as the momo master (light-brown paper fur, rounded toes), shown large in the center standing on a light wooden paper floor, the rest of Momo partly visible above, against a plain soft cream paper wall. Only one foot shown clearly. No shoes, no other characters or objects.`, ['momo']],
  ['unit-fit-body-friends', 7, 7, 'I see my hand and my foot!', `the SAME monkey MOMO as the momo master, full body, sitting on a light wooden paper floor, one HAND held up open and one FOOT stretched forward so both the hand and the foot are large and clearly visible, against a plain soft cream paper wall. No other characters or objects.`, ['momo']],

  // ── 유닛 8 We Are a Family — 핍의 가족(아홀로틀). 핍 자신은 이 책 그림에 없다(넷 = 엄마·아빠·남동생·여동생).
  ['unit-fit-my-family', 8, 1, 'This is my mom.', `ONE grown-up mother from ${FAMILY}: MOM, a little taller than Pip, soft rose-pink paper skin, wearing a plain light-purple paper dress and a small white paper flower behind one gill, standing full body, large and centered, ${MEADOW}. Only Mom. No other characters or objects.`, []],
  ['unit-fit-my-family', 8, 2, 'This is my dad.', `ONE grown-up father from ${FAMILY}: DAD, the tallest of the family, a little paler pink paper skin, a friendly curled brown paper moustache, wearing a plain teal paper shirt, standing full body, large and centered, ${MEADOW}. Only Dad. No other characters or objects.`, []],
  ['unit-fit-my-family', 8, 3, 'My brother is in blue.', `ONE child from ${FAMILY}: BROTHER, about Pip's size, wearing a plain bright BLUE paper t-shirt and blue paper shorts, standing full body, large and centered, ${MEADOW}. Only the brother. No other characters or objects.`, []],
  ['unit-fit-my-family', 8, 4, 'My sister is in yellow.', `ONE child from ${FAMILY}: SISTER, about Pip's size, wearing a plain bright YELLOW paper dress, standing full body, large and centered, ${MEADOW}. Only the sister. No other characters or objects.`, []],
  ['unit-fit-my-family', 8, 5, 'One, two, three, four in my family.', `exactly FOUR family members standing side by side in a row: the SAME mom as the mom master (light-purple dress, white flower), the SAME dad as in the chained page (brown moustache, teal shirt), a brother in a BLUE t-shirt and a sister in a YELLOW dress, all from ${FAMILY}, ${MEADOW}. Count: four only. No baby, no Pip, no other characters or objects.`, ['mom'], 'unit-fit-my-family/p2'],
  ['unit-fit-my-family', 8, 6, 'We are five with the baby!', `exactly FIVE family members side by side: the SAME four as in the chained page (mom in light-purple dress, dad with brown moustache, brother in BLUE, sister in YELLOW) plus ONE tiny baby axolotl in a soft white paper onesie sitting on the grass in front of them, all from ${FAMILY}, ${MEADOW}. Count: five only. No Pip, no other characters or objects.`, ['mom'], 'unit-fit-my-family/p5'],

  // ── 유닛 9 Here Is My Bread — 아침 식탁 위 물건 하나씩
  ['unit-fit-breakfast', 9, 1, 'Here is my bread.', `one single slice of golden paper toast bread with a light-brown crust, large and centered, lying flat ${TABLE.replace('standing on', 'on')}. No plate, no butter, no jam, no hands, no other objects.`, []],
  ['unit-fit-breakfast', 9, 2, 'Here is my rice.', `one single small round bowl filled with white paper rice grains, large and centered, ${TABLE}. No chopsticks, no spoon, no hands, no other objects.`, []],
  ['unit-fit-breakfast', 9, 3, 'Here is my milk.', `one single glass of white paper MILK (a plain round paper glass, milk clearly white), large and centered, ${TABLE}. No straw, no carton, no hands, no other objects.`, []],
  ['unit-fit-breakfast', 9, 4, 'Here is my egg.', `exactly ONE egg, the SAME smooth white paper egg as the egg master, large and centered, ${TABLE}. No nest, no cup, no plate, no hands, no other objects.`, ['egg']],
  ['unit-fit-breakfast', 9, 5, 'Here is my water.', `one single glass of clear light-blue paper WATER (a plain round paper glass with pale blue water inside, same glass shape as the milk page), large and centered, ${TABLE}. No straw, no ice, no hands, no other objects.`, [], 'unit-fit-breakfast/p3'],
  ['unit-fit-breakfast', 9, 6, 'Is it my cake?', `the SAME cake as the cake master, but shown small and a little far away near the back of a long light wooden paper tabletop, half in soft shadow, so it is not yet clear whose it is, in front of a plain cream paper wall. No candles, no plates, no hands, no other objects.`, ['cake']],
  ['unit-fit-breakfast', 9, 7, 'It is our cake!', `one single round two-layer paper cake with pink paper frosting and small red paper berries on top, large and centered, ${TABLE}. No plate, no cake stand, no candles, no hands, no characters, no other objects.`, []],

  // ── 유닛 10 I Run and I Sit — 나 = 핍
  ['unit-fit-move-together', 10, 1, 'Up, up, up!', `${PIP}, full body, leaping UP high into the air above low rolling green paper hills, clearly far above the ground with a small soft shadow far below, under a bright blue layered paper sky. Only Pip, no other characters or objects.`, []],
  ['unit-fit-move-together', 10, 2, 'I run and run!', `${PIP}, full body, RUNNING fast from left to right across a simple green paper meadow under a soft paper sky, legs in a running pose, two small paper motion swooshes behind. Only Pip, no other characters or objects.`, []],
  ['unit-fit-move-together', 10, 3, 'Down, down, down!', `${PIP}, full body, coming DOWN from the air and about to land on low rolling green paper hills, feet first, gills streaming upward, small soft shadow just below, under a bright blue layered paper sky. Only Pip, no other characters or objects.`, []],
  ['unit-fit-move-together', 10, 4, 'I sit down.', `${PIP}, full body, SITTING DOWN on the grass of a simple green paper meadow under a soft paper sky, calm and smiling, large and centered. Only Pip, no chair, no other characters or objects.`, []],
  ['unit-fit-move-together', 10, 5, 'I eat my bread.', `${PIP}, sitting, holding the SAME slice of toast bread as the bread master with both hands and taking a bite, large and centered, ${TABLE.replace('standing on', 'at')}. Only Pip and the bread, no plate, no other food, no other characters or objects.`, ['bread']],
  ['unit-fit-move-together', 10, 6, 'Here is Mom, and I sleep.', `${PIP} lying asleep with eyes closed in the SAME bed as the bed master (blue blanket, white pillow), and the SAME mom as the mom master (light-purple dress, white flower) standing gently beside the bed, ${ROOM}. Only Pip and Mom, no other characters or objects.`, ['mom', 'bed']],

  // ── 유닛 11 A Horse and a Mouse
  ['unit-fit-big-small', 11, 1, 'I see a big horse.', `one BIG friendly brown paper horse with a dark-brown paper mane and tail, standing, very large in the center, ${MEADOW}. Only the horse, no saddle, no fence, no other animals or objects.`, []],
  ['unit-fit-big-small', 11, 2, 'I see a big tree.', `one BIG rounded paper tree with a thick brown trunk and a huge round green paper canopy, very large in the center, ${MEADOW}. No fruit, no birds, no swing, no other objects.`, []],
  ['unit-fit-big-small', 11, 3, 'I see a small mouse.', `one SMALL grey paper mouse with round pink ears, tiny in the center of the page on ${MEADOW.replace('standing on ', '')} so it clearly looks small (lots of empty grass around it). Only the mouse, no cheese, no other animals or objects.`, []],
  ['unit-fit-big-small', 11, 4, 'I see a red car.', `one single rounded RED paper toy car with four black paper wheels, large and centered, ${MEADOW}. No driver, nobody inside, no road signs, no other objects.`, []],
  ['unit-fit-big-small', 11, 5, 'Here is a big box.', `one BIG brown cardboard box, the SAME box as the box master (open top flaps), very large in the center, ${ROOM}. Empty, nothing inside, no other objects.`, ['box']],
  ['unit-fit-big-small', 11, 6, 'Here is a small box.', `one SMALL brown cardboard box, the SAME box as the box master (open top flaps) but tiny, small in the center of ${ROOM.replace('a simple cozy papercraft room backdrop: ', '')} with lots of empty floor around it. Empty, nothing inside, no other objects.`, ['box']],
  ['unit-fit-big-small', 11, 7, 'I see a horse and a mouse!', `the SAME big brown horse as the horse master standing on the left and the SAME small grey mouse as in the chained page tiny on the grass on the right, ${MEADOW}. Only the horse and the mouse, no other animals or objects.`, ['horse'], 'unit-fit-big-small/p3'],

  // ── 유닛 13 My Hat and My Shoe — 나 = 모모(원숭이 친구)
  ['unit-fit-dress-up', 13, 1, 'This is my brown hair.', `a close-up of the SAME monkey MOMO as the momo master, framed so the curly tuft of BROWN paper hair on top of the head is large and clearly the focus in the center, against a plain soft cream paper backdrop. No hat, no other characters or objects.`, ['momo']],
  ['unit-fit-dress-up', 13, 2, 'This is my green hat.', `the SAME plain all-green paper bucket hat as the hat master (no band), large and centered, ${TABLE}. Nobody wearing it, no hands, no other objects.`, ['hat']],
  ['unit-fit-dress-up', 13, 3, 'This is my yellow shoe.', `one single rounded YELLOW paper sneaker shoe with plain yellow paper laces and a cream paper sole, large and centered, ${TABLE}. Only one shoe, no foot inside, no other objects.`, []],
  ['unit-fit-dress-up', 13, 4, 'I see two yellow shoes.', `exactly TWO copies of the yellow shoe master side by side as a pair, large and centered, ${TABLE}. Count: two shoes only. No feet, no other objects.`, ['shoe']],
  ['unit-fit-dress-up', 13, 5, 'This is my green bag.', `the SAME green paper backpack as the bag master, large and centered, ${ROOM}. No other objects.`, ['bag']],
  ['unit-fit-dress-up', 13, 6, 'Here are my hat and my shoe!', `the SAME green hat as the hat master on the left and ONE of the SAME yellow shoe as the shoe master on the right, side by side, large and centered, ${TABLE}. Only one hat and one shoe, no other objects.`, ['hat', 'shoe']],

  // ── 유닛 15 A Hot Cup — 나 = 핍
  ['unit-fit-warm-cold', 15, 1, 'My red cup is hot.', `the SAME red paper cup as the cup master, large and centered, with ${STEAM}, ${TABLE}. No hands, no saucer, no other objects.`, ['cup']],
  ['unit-fit-warm-cold', 15, 2, 'I am cold in my blue hat.', `${PIP}, but wearing a plain BLUE paper beanie (same beanie shape and seashell, the beanie colored blue instead of green), full body, standing and hugging itself a little because it is cold, ${COLD}, on low pale-green paper hills under a pale blue paper sky. Only Pip, no snow characters, no other objects.`, []],
  ['unit-fit-warm-cold', 15, 3, 'I see the sun and a hot cup.', `the SAME yellow paper sun as the sun master in the upper left sky and the SAME red paper cup as the cup master with ${STEAM}, ${HILL.replace('resting on', 'the cup resting on')}. Only one sun and one cup, no other objects.`, ['sun', 'cup']],
  ['unit-fit-warm-cold', 15, 4, 'I see the moon, and I am cold.', `${PIP}, full body, standing on dark-green paper hills at night looking up at the SAME crescent paper moon as the moon master in a deep blue layered paper night sky, hugging itself a little because it is cold, ${COLD}. Only Pip and the moon, no stars, no other objects.`, ['moon']],
  ['unit-fit-warm-cold', 15, 5, 'I see two hot cups.', `exactly TWO copies of the red paper cup master side by side, each with ${STEAM}, large and centered, ${TABLE}. Count: two cups only. No hands, no other objects.`, ['cup']],
  ['unit-fit-warm-cold', 15, 6, 'I see Mom and a hot cup!', `the SAME mom as the mom master (light-purple dress, white flower), standing and smiling, and next to her on a small light wooden paper table the SAME red paper cup as the cup master with ${STEAM}, ${ROOM}. Only Mom and one cup, no Pip, no other characters or objects.`, ['mom', 'cup']],

  // ── 유닛 16 Rain or Sun, I Am Happy — 나 = 핍
  ['unit-fit-feelings', 16, 1, 'I am happy.', `${PIP}, full body, with a big HAPPY smile, both arms up in joy, large and centered, ${MEADOW}. Only Pip, no other characters or objects.`, []],
  ['unit-fit-feelings', 16, 2, 'I see the sun, and I am happy.', `${PIP}, full body, smiling HAPPILY and looking up at the SAME yellow paper sun as the sun master in the sky, on low rolling green paper hills under a bright blue layered paper sky. Only Pip and one sun, no clouds, no other objects.`, ['sun']],
  ['unit-fit-feelings', 16, 3, 'I see rain, and I am sad.', `${PIP}, full body, looking SAD (small down-turned mouth, one small paper tear), standing on low green paper hills while the SAME blue paper raindrops as the rain master fall around Pip (no cloud). Only Pip and the rain, no umbrella, no other objects.`, ['rain']],
  ['unit-fit-feelings', 16, 4, 'Mom, I am sad.', `${PIP} looking SAD (small down-turned mouth, one small paper tear), standing beside the SAME mom as the mom master (light-purple dress, white flower) who looks down gently at Pip, ${ROOM}. Only Pip and Mom, no other characters or objects.`, ['mom']],
  ['unit-fit-feelings', 16, 5, 'I see Mom and a cake!', `the SAME mom as the mom master (light-purple dress, white flower), standing and smiling next to a small light wooden paper table with the SAME cake as the cake master on it, ${ROOM}. Only Mom and the cake, no Pip, no candles, no other characters or objects.`, ['mom', 'cake']],
  ['unit-fit-feelings', 16, 6, 'Here is a cake, and I am happy!', `${PIP}, full body, with a big HAPPY smile next to the SAME cake as the cake master on a small light wooden paper table, ${ROOM}. Only Pip and the cake, no candles, no Mom, no other characters or objects.`, ['cake']],

  // ── 유닛 19 This Is My Arm — 나 = 핍
  ['unit-fit-hands-help', 19, 1, 'This is my arm.', `${PIP}, upper body, holding ONE ARM out straight to the side so the pink paper arm is large and clearly the focus in the center, against a plain soft cream paper backdrop. Only Pip, no other characters or objects.`, []],
  ['unit-fit-hands-help', 19, 2, 'I see my arm and my hand.', `${PIP}, upper body FULLY inside the frame with a generous margin (the whole head, all gills and the beanie visible, nothing cut off at any edge), holding ONE pink paper ARM straight out to the side with its open HAND (same rounded hand shape as the reference Pip) large and clearly visible, against a plain soft cream paper backdrop. No other characters or objects.`, [], 'unit-fit-hands-help/p1'],
  ['unit-fit-hands-help', 19, 3, 'Up, up, my arm is up!', `${PIP}, full body, with ONE ARM raised straight UP high above the head, large and centered, ${MEADOW}. Only Pip, no other characters or objects.`, []],
  ['unit-fit-hands-help', 19, 4, 'I see my arm and a cup.', `${PIP}, upper body, ONE ARM reaching out toward the SAME red paper cup as the cup master which stands on a small light wooden paper table, arm and cup both large and clear, ${ROOM}. The cup is not held yet. Only Pip and one cup, no other objects.`, ['cup']],
  ['unit-fit-hands-help', 19, 5, 'I see my arm and a cake.', `${PIP}, upper body, ONE ARM reaching out toward the SAME cake as the cake master which stands on a small light wooden paper table, arm and cake both large and clear, ${ROOM}. Not eating, no candles. Only Pip and the cake, no other objects.`, ['cake']],
  ['unit-fit-hands-help', 19, 6, 'Here is my arm, and I am happy!', `${PIP}, full body, with a big HAPPY smile, holding ONE ARM out proudly, large and centered, ${MEADOW}. Only Pip, no other characters or objects.`, []],

  // ── 유닛 20 My Leg and Me — 나 = 핍
  ['unit-fit-feet-go', 20, 1, 'This is my leg.', `${PIP}, full body, standing on one leg with ONE pink paper LEG stretched forward so the leg is large and clearly the focus, ${MEADOW}. Only Pip, no other characters or objects.`, []],
  ['unit-fit-feet-go', 20, 2, 'I see my leg and my foot.', `a close-up of ONE pink paper LEG and its FOOT of PIP (the same character as in the chained page, navy shorts visible at the top), leg and foot large and clearly visible in the center, standing on green paper grass. No shoes, no other characters or objects.`, [], 'unit-fit-feet-go/p1'],
  ['unit-fit-feet-go', 20, 3, 'My shoe is blue.', `ONE single shoe, the SAME rounded paper sneaker shape as the shoe master but colored BLUE all over (blue body, blue laces, cream sole), large and centered, ${TABLE}. Only one shoe, no foot inside, no other objects.`, ['shoe']],
  ['unit-fit-feet-go', 20, 4, 'Here is my leg, and I can run!', `${PIP}, full body, RUNNING fast from left to right across a simple green paper meadow under a soft paper sky, the front leg stretched in a big running stride so the leg is clearly visible, two small paper motion swooshes behind. Only Pip, no other characters or objects.`, []],
  ['unit-fit-feet-go', 20, 5, 'Here is a horse with four legs.', `the SAME brown paper horse as the horse master, standing side-on so all FOUR legs are clearly visible and separate, large and centered, ${MEADOW}. Count: exactly four legs. Only the horse, no saddle, no fence, no other animals or objects.`, ['horse']],
  ['unit-fit-feet-go', 20, 6, 'I sit down.', `${PIP}, full body, SITTING DOWN on the grass of a simple green paper meadow under a soft paper sky, calm and smiling, large and centered. Only Pip, no chair, no other characters or objects.`, []],
]

/** 8회차 그림 첨부 순서: 기준 석 장 → 원화 → 같은 책 앞 쪽 */
export const REFS8 = ['ref/ref-pip.png', 'ref/ref-island1.r2.png', 'ref/ref-props.png']
export function refs8(p) {
  const [, , , , , masters = [], chain] = p
  return [...REFS8, ...masters.map(masterFile), ...(chain ? [`story/${chain}.png`] : [])]
}

export function storyPrompt8(p, fix = '') {
  const [, , , text, scene, masters = [], chain] = p
  const parts = ['Use the first three attached images as the exact style, material, lighting and camera reference (the first one is PIP).']
  let i = 4
  for (const w of masters) parts.push(`Attached image ${i++} is the ${w.toUpperCase()} MASTER: draw the ${w} exactly like it (same shape, proportions, details and color unless the sentence names another color).`)
  if (chain) parts.push(`Attached image ${i++} is the chained page from the same book: keep the same characters and objects identical to it.`)
  return `Please create an image (landscape 1536x1024). ${parts.join(' ')} ${STYLE} PICTURE BOOK PAGE: one single full-bleed opaque scene for a children's picture book page, camera slightly above eye level, the subject large and clearly readable in the center, simple uncluttered papercraft backdrop. Show ONLY what this sentence says and nothing more: "${text}". SCENE: ${scene} Do not add any extra objects, animals, characters, people, hands, actions or extra copies. Absolutely no text, letters or numbers anywhere (also not on books, cups, boxes, bags or shoes). No border, no frame.${fix ? ` FIX FROM REVIEW: ${fix}` : ''}`
}

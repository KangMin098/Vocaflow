// art-src/game/story/story-r13.mjs
// 13회차 — 섬 3 유닛 맞춤 이야기 첫 다섯 편 중 그릴 수 있는 네 편(33쪽)의 쪽 그림. 계획: PLAY_APP_PROGRESS 12회차(사용자 13회차 승인).
// 원문(읽기만): Vocaflow-play-method-admin scripts/play/open-books/reviews/
//   r12/unit-fit3-r3-stories.json — u1 Show Me a Ship! · u2 Can I Choose My Lunch? · u5 Come and Kick!
//   r13/unit-fit3-r4-held-stories.json — u4 Morning! Can You Sing?(13차 다시 쓰기 · 두 AI 통과, r12 판 대신)
//   u3 은 r13 다시 쓰기 뒤에도 보류(r13/unit-fit3-held-r13.json — 「snow coat」)라 그리지 않는다.
// 계획과 달라진 점: u4 가 새 판(아이·왕·왕비·사자·돼지·오리·기타·라디오)이 되어 새 원화가 kid·jam → kid·king·queen·lion·guitar·radio,
//   u3 의 snow·coat·map·sand 가 빠졌다. 새 원화는 여전히 18종이다.
// 규칙은 8~11회차와 같다: 종이 공예 · 핍 세계 · 사람 대신 아홀로틀(왕·왕비·아이도 아홀로틀) · 문장이 말하는 것만 · 1536×1024 ·
//   새 원화는 처음 나오는 쪽이 통과하면 masters/ 에 얼린다(promote-wip.mjs) · 시도 그림은 story/_wip/<sid>/.
import { PIP } from './story-r8.mjs'

const SEA = 'a simple papercraft seaside backdrop: calm layered blue paper sea under a soft light-blue paper sky, with a light wooden paper pier in the foreground (NO ship anywhere)'
const PIER = 'standing on the light wooden paper pier by the calm layered blue paper sea under a plain evenly lit light-blue paper sky (no ship anywhere)'
const WATER = 'floating on the calm layered blue paper sea near a light wooden paper pier under a plain evenly lit light-blue paper sky (no ship anywhere)'
const TABLE = 'standing on a plain light wooden paper tabletop in front of a plain cream paper wall'
const MEADOW = 'standing on a simple green paper meadow under a plain evenly lit light-blue paper sky'
const FIELD = 'standing on a simple green paper grass field under a plain evenly lit light-blue paper sky'
const AXO = 'in the same papercraft style as PIP (same pink paper axolotl body shape and feathery side gills, simple dot eyes, NOT wearing Pip\'s beanie, top or compass)'
const GILLS = 'exactly three feathery gill stalks on EACH side of the head'
const MITTEN = 'hands are small rounded pink paper hands like the reference Pip (not five separate fingers)'
const BALL = 'one round black-and-white paper soccer ball'

/** 새 원화: 처음 나오는 쪽(13회차에 그림) — 통과하면 promote-wip.mjs 가 masters/<낱말>.png 로 얼린다 */
export const R13_MASTERS = {
  duck: { from: 'unit-fit3-i3-l11-u1/p3', frozen: false },
  train: { from: 'unit-fit3-i3-l11-u1/p4', frozen: false },
  truck: { from: 'unit-fit3-i3-l11-u1/p5', frozen: false },
  cookie: { from: 'unit-fit3-i3-l11-u1/p7', frozen: false },
  boat: { from: 'unit-fit3-i3-l11-u1/p8', frozen: false },
  pizza: { from: 'unit-fit3-i3-l11-u2/p2', frozen: false },
  salad: { from: 'unit-fit3-i3-l11-u2/p3', frozen: false },
  soup: { from: 'unit-fit3-i3-l11-u2/p4', frozen: false },
  hamburger: { from: 'unit-fit3-i3-l11-u2/p5', frozen: false },
  kid: { from: 'unit-fit3-i3-l11-u4/p1', frozen: false },
  king: { from: 'unit-fit3-i3-l11-u4/p2', frozen: false },
  queen: { from: 'unit-fit3-i3-l11-u4/p3', frozen: false },
  lion: { from: 'unit-fit3-i3-l11-u4/p4', frozen: false },
  pig: { from: 'unit-fit3-i3-l11-u4/p5', frozen: false },
  guitar: { from: 'unit-fit3-i3-l11-u4/p7', frozen: false },
  radio: { from: 'unit-fit3-i3-l11-u4/p8', frozen: false },
  soccer: { from: 'unit-fit3-i3-l11-u5/p1', frozen: false },
  medal: { from: 'unit-fit3-i3-l11-u5/p8', frozen: false },
}

const U1 = 'unit-fit3-i3-l11-u1'
const U2 = 'unit-fit3-i3-l11-u2'
const U4 = 'unit-fit3-i3-l11-u4'
const U5 = 'unit-fit3-i3-l11-u5'

/** [story id, unitNo, page, text, scene, masters[], chain?] — story-r8.mjs 와 같은 형식 */
export const R13_PAGES = [
  // ── u1 Show Me a Ship!(배를 보여 줘요!) — 배는 바람으로만: 끝까지 큰 배는 나오지 않는다
  [U1, 1, 1, 'Dad, can you show me a ship? Can we watch a ship?', `the SAME dad as the dad master (brown moustache, teal shirt), full body, ${PIER}, smiling and looking out over the empty sea. Only Dad, no Pip, no ship, no boats, no other characters or objects.`, ['dad']],
  [U1, 1, 2, 'Is it a ship? It is a fish.', `the SAME paper fish as the fish master, large and centered, leaping a little out of the calm layered blue paper sea beside a light wooden paper pier under a soft paper sky (no ship anywhere). Only the one fish, no other animals or objects.`, ['fish']],
  [U1, 1, 3, 'Is it a ship? It is a yellow duck.', `one small round bright YELLOW paper duck (a real duck with an orange paper beak, simple dot eyes, small folded wings), large and centered, ${WATER}. Only the one duck, no ducklings, no other animals or objects.`, []],
  [U1, 1, 4, 'Is it a ship? It is a train.', `one small colorful paper TOY TRAIN (a red engine with a round chimney and two small blue cars, round black wheels) on a short wooden toy track, large and centered, ${PIER}. Only the train and its short track, no people, no other objects.`, []],
  [U1, 1, 5, 'Is it a ship? It is a truck.', `one small ORANGE paper truck (a rounded cab and an open cargo bed, round black wheels), side view, large and centered, ${PIER}. Empty cargo bed. Only the truck, no driver, no other objects.`, []],
  [U1, 1, 6, 'Is it a ship? It is a yellow shoe.', `ONE single shoe, the SAME rounded paper sneaker shape as the shoe master but colored YELLOW all over (yellow body, yellow laces and a yellow sole too — no cream or white parts), large and centered, ${PIER}. Only one shoe, no foot inside, no other objects.`, ['shoe']],
  [U1, 1, 7, 'Is it a ship? It is a chocolate cookie.', `one single big round golden-brown paper cookie with dark-brown CHOCOLATE CHIPS, large and centered, ${PIER}. Only the one cookie, no plate, no hands, no other objects.`, []],
  [U1, 1, 8, 'Is it a ship? It is a boat!', `one small wooden paper SAILBOAT with one white triangle sail, large and centered, ${WATER.replace('(no ship anywhere)', '(no big ship, only this one small boat)')}. Nobody in the boat. Only the one boat, no other objects.`, []],
  [U1, 1, 9, 'Dad, is a boat a ship? Can we watch it?', `the SAME dad as the dad master standing on a light wooden paper pier on the left, looking at the SAME small sailboat as the boat master floating on the calm layered blue paper sea on the right, under a soft paper sky. Both large and clearly visible. Only Dad and the one boat, no Pip, no big ship, no other characters or objects.`, ['dad', 'boat']],

  // ── u2 Can I Choose My Lunch?(점심, 내가 골라도 돼요?) — 고르는 것은 물음으로만
  [U2, 2, 1, 'Mom, can I choose lunch?', `the SAME mom as the mom master (light-purple dress, white flower), from the waist up, standing behind a plain light wooden paper kitchen table in front of a plain cream paper wall, smiling warmly. The table is EMPTY. Only Mom, no Pip, no food, no other characters or objects.`, ['mom']],
  [U2, 2, 2, 'Pizza? Can I choose pizza?', `one single triangle SLICE of paper pizza (golden crust, red sauce, yellow cheese, round red pepperoni), large and centered, ${TABLE}. Only the one slice, no plate, no hands, no other food or objects.`, []],
  [U2, 2, 3, 'Salad? Can I choose salad?', `one round white paper bowl of green SALAD (green lettuce leaves, red tomato pieces, orange carrot strips), large and centered, ${TABLE}. Only the one bowl, no fork, no hands, no other food or objects.`, []],
  [U2, 2, 4, 'Hot soup? Can I choose soup?', `one round blue paper bowl of orange-red SOUP with three soft curling white paper steam ribbons rising from it to show it is HOT, large and centered, ${TABLE}. Only the one bowl, no spoon, no hands, no other food or objects.`, []],
  [U2, 2, 5, 'A hamburger? Can I choose a hamburger?', `one single paper HAMBURGER (round sesame bun, brown patty, green lettuce, yellow cheese, red tomato), large and centered, sitting directly on the tabletop, ${TABLE} (the wooden tabletop edge is clearly visible under the hamburger, the same table as on the other pages). Only the one hamburger, no plate, no fries, no hands, no other food or objects.`, []],
  [U2, 2, 6, 'A chocolate cookie? Can I choose a cookie?', `the SAME chocolate-chip paper cookie as the cookie master, large and centered, ${TABLE}. Only the one cookie, no plate, no hands, no other food or objects.`, ['cookie']],
  [U2, 2, 7, 'A cake! Can I change lunch to cake?', `the SAME cake as the cake master (one single cake), large and centered, ${TABLE}. Only the one cake, no plate, no candles, no hands, no other food or objects.`, ['cake']],
  [U2, 2, 8, 'Mom, is cake lunch? Can I choose cake?', `the SAME mom as the mom master, from the waist up, standing behind a plain light wooden paper kitchen table, looking down at the SAME cake as the cake master (one single cake) on the table in front of her with a gentle, thinking face (one hand on her cheek). ${MITTEN}. Only Mom and one cake, no Pip, no plates, no other characters, food or objects.`, ['mom', 'cake']],

  // ── u4 Morning! Can You Sing?(13차 다시 쓰기) — 아침은 인사말로만, 노래는 모두 물음(노래하는 모습·음표 없음)
  [U4, 4, 1, 'Morning, child! Can you sing?', `one happy little axolotl CHILD ${AXO}, ${GILLS}, wearing a plain RED paper t-shirt, standing full body with BOTH ARMS SPREAD WIDE and a big smile, large and centered, ${MEADOW}. ${MITTEN}. Only this child, no Pip, no music notes, no other characters or objects.`, []],
  [U4, 4, 2, 'Morning, king! Can you sing?', `one axolotl KING ${AXO}, ${GILLS}, wearing a golden paper CROWN with three points and a long red paper cape, standing full body and smiling, large and centered, ${MEADOW}. ${MITTEN}. Only the king, no queen, no throne, no music notes, no other characters or objects.`, []],
  [U4, 4, 3, 'Morning, queen! Can you sing?', `one axolotl QUEEN ${AXO}, ${GILLS}, wearing a golden paper CROWN with small round jewels and a long purple paper gown, standing full body and smiling, large and centered, ${MEADOW}. ${MITTEN}. Only the queen, no king, no throne, no music notes, no other characters or objects.`, []],
  [U4, 4, 4, 'Morning, lion! Can you sing?', `one friendly paper LION with a big round layered orange paper mane, sitting calmly and smiling, large and centered, ${MEADOW}. Only the lion, no music notes, no other animals or objects.`, []],
  [U4, 4, 5, 'Morning, pig! Can you sing?', `one round PINK paper PIG with a round snout and a curly tail, standing side-on and smiling, large and centered, ${MEADOW}. Only the pig, no mud, no fence, no music notes, no other animals or objects.`, []],
  [U4, 4, 6, 'Morning, duck! Can you sing?', `the SAME yellow paper duck as the duck master, standing on the grass and smiling, large and centered, ${MEADOW}. Only the one duck, no music notes, no other animals or objects.`, ['duck']],
  [U4, 4, 7, 'Bring the guitar! Can we sing?', `one single warm-brown wooden paper GUITAR seen from the BACK, leaning upright, large and centered, ${MEADOW}: we see the smooth rounded wooden back of the guitar body, the back of the long neck and the back of the headstock, so NO strings, NO pegs and NO sound hole are visible (the guitar shape is clearly a guitar from its outline). Nobody playing it, no hands, no music notes, no other objects.`, []],
  [U4, 4, 8, 'A radio! Can the radio sing?', `one single small retro paper RADIO (rounded red-orange body, a round speaker grille, two round knobs and a short antenna), large and centered, ${MEADOW}. Plain speaker, no music notes, no sound lines, no text, no other objects.`, []],

  // ── u5 Come and Kick!(공 차러 와요!) — 차기·이기기는 물음으로만(차는 순간·이긴 장면 없음)
  [U5, 5, 1, 'It is a ball. Call the animals!', `${BALL}, large and centered, resting on a simple green paper grass field under a plain evenly lit light-blue paper sky, with one small white paper soccer goal (white frame and net) clearly visible standing on the grass in the background. Only the ball and the far goal, no animals, no characters, no other objects.`, []],
  [U5, 5, 2, 'Come, dog! Can you kick the ball?', `the SAME brown paper dog as the dog master, standing on the grass and looking at the SAME soccer ball as the soccer master lying on the grass in front of it, ${FIELD}. The dog is NOT kicking. Only the dog and one ball, no other animals or objects.`, ['dog', 'soccer']],
  [U5, 5, 3, 'Come, cat! Can you kick the ball?', `the SAME orange paper cat as the cat master, sitting on the grass and looking at the SAME soccer ball as the soccer master lying on the grass in front of it, ${FIELD}. The cat is NOT kicking. Only the cat and one ball, no other animals or objects.`, ['cat', 'soccer']],
  [U5, 5, 4, 'Come, duck! Can you kick the ball?', `the SAME yellow paper duck as the duck master, standing on the grass next to the SAME soccer ball as the soccer master, ${FIELD}. The duck is NOT kicking. Only the duck and one ball, no other animals or objects.`, ['duck', 'soccer']],
  [U5, 5, 5, 'Come, pig! Can you kick the ball?', `the SAME pink paper pig as the pig master, standing on the grass and looking at the SAME soccer ball as the soccer master lying on the grass in front of it, ${FIELD}. The pig is NOT kicking. Only the pig and one ball, no other animals or objects.`, ['pig', 'soccer']],
  [U5, 5, 6, 'Come, horse! Can you kick the ball?', `the SAME brown paper horse as the horse master, standing side-on far from the SAME soccer ball as the soccer master (the ball is in the lower right, the horse on the left), all FOUR legs clearly visible, ${FIELD}. The horse is NOT kicking. Only the horse and one ball, no other animals or objects.`, ['horse', 'soccer']],
  [U5, 5, 7, 'Pick the horse! Can the horse kick?', `a closer view: the SAME brown paper horse as the horse master standing right behind the SAME soccer ball as the soccer master, the ball touching the grass just in front of its front hooves, the horse looking down at the ball, legs clearly visible, ${FIELD}. The horse is NOT kicking (all hooves on the ground). Only the horse and one ball, no other animals or objects.`, ['horse', 'soccer']],
  [U5, 5, 8, 'A horse and a medal! Can the horse win?', `the SAME brown paper horse as the horse master standing on the left, and one big round shiny GOLD paper MEDAL with a red paper ribbon hanging on a small wooden paper post on the right, both large and clearly visible, ${FIELD}. The horse is not wearing the medal. Only the horse and one medal, no ball, no podium, no other animals or objects.`, ['horse']],
]

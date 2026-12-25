// art-src/game/story/story-r16.mjs
// 16회차 — 섬 3 유닛 맞춤 이야기를 책 단위로 미리 그린다(사용자 16회차 「도서 단위로 진행」).
// 원문(읽기만): Vocaflow-play-method-admin scripts/play/open-books/reviews/r12/unit-fit3-r3-stories.json(두 AI 통과본).
// 책 단위 규칙: 첫 쪽(색 기준 쪽)을 먼저 그려 두 판정 통과 → 나머지 쪽은 그 쪽을 chain 으로 첨부해 같은 배경·색으로.
//   (13~16회차 실수: 쪽마다 따로 그려 바다·하늘 색이 갈려 권 판정에서 떨어졌다.)
// 규칙은 13회차와 같다: 종이 공예 · 핍 세계 · 사람 대신 아홀로틀 · 문장이 말하는 것만 · 1536×1024 · 새 원화는 처음 나오는 쪽이 통과하면 masters/ 에 얼린다.

const AXO = 'in the same papercraft style as PIP (same pink paper axolotl body shape and feathery side gills, simple dot eyes, NOT wearing Pip\'s beanie, top or compass)'
const GILLS = 'exactly three feathery gill stalks on EACH side of the head'

// l11-u6: 아빠에게 하나를 고르는 집 안 — 모든 쪽이 같은 밝은 나무 탁자 · 같은 크림색 벽
// 16회차 u6 p1 r1 판정: 사진 같은 나뭇결 · 눈높이 카메라로 탁자 윗면이 안 보임 → 카드 종이 탁자 · 살짝 위에서
const WOOD = 'thick cut light-wood-coloured paper cardstock with soft paper fibre texture and paper edge shadows (NOT photographic wood-grain veneer)'
const ROOM = `on the same plain tabletop of ${WOOD}, seen from slightly above so its top surface is clearly visible, in front of the same plain warm-cream paper wall (about #F3E6C8) — the same table and wall on every page of this book`
const FLOOR = `on the same plain floor of ${WOOD} in front of the same plain warm-cream paper wall (about #F3E6C8)`
// l12-u1: 저녁 들판 — 모든 쪽이 같은 저녁 하늘 · 같은 들판
const DUSK = 'standing on the same simple dark-green paper meadow under the same plain evenly lit soft dusk-lavender paper evening sky (about #9C93CF, no stars)'

/** 새 원화: 처음 나오는 쪽 — 통과하면 promote-wip.mjs 가 masters/<낱말>.png 로 얼린다 */
export const R16_MASTERS = {
  candy: { from: 'unit-fit3-i3-l11-u6/p2', frozen: false },
  doll: { from: 'unit-fit3-i3-l11-u6/p3', frozen: false },
  gold: { from: 'unit-fit3-i3-l11-u6/p6', frozen: false },
  ring: { from: 'unit-fit3-i3-l12-u1/p4', frozen: false },
  baby: { from: 'unit-fit3-i3-l12-u1/p8', frozen: false },
}

export const U6 = 'unit-fit3-i3-l11-u6'
export const L12U1 = 'unit-fit3-i3-l12-u1'
const C6 = `${U6}/p1`
const C7 = `${L12U1}/p1`

/** [story id, unitNo, page, text, scene, masters[], chain?] — story-r8.mjs 와 같은 형식 */
export const R16_PAGES = [
  // ── l11-u6 Can I Pick the Gold?(금을 골라도 돼요?) — 고르기는 물음으로만(집거나 먹는 순간 없음)
  [U6, 6, 1, 'Dad, can I choose one thing?', `the SAME dad as the dad master (brown moustache, teal shirt), from the waist up, standing behind the table, smiling kindly and looking down at the empty tabletop in front of him (not at the viewer), ${ROOM}. The tabletop is empty. Only Dad, no Pip, no other characters or objects.`, ['dad']],
  [U6, 6, 2, 'A chocolate cookie or candy? Can I pick the cookie?', `two things side by side, both large and clearly readable, ${ROOM}: on the LEFT the SAME chocolate-chip paper cookie as the cookie master (one), on the RIGHT one single wrapped paper CANDY (a round red-and-white swirl candy in clear twisted wrapper ends). Only the one cookie and the one candy, no plate, no hands, no other objects.`, ['cookie'], C6],
  [U6, 6, 3, 'A doll or a red ball? Can I pick the ball?', `two things side by side, both large and clearly readable, ${ROOM}: on the LEFT one small soft paper DOLL (a rag doll with a round face, simple dot eyes, yellow yarn hair and a pink paper dress, sitting), on the RIGHT one round plain RED paper ball (one solid red color, no pattern). The doll is a toy, not an axolotl and not a person. Only the doll and the ball, no hands, no other objects.`, [], C6],
  [U6, 6, 4, 'Pizza or hot soup? Can I pick the soup?', `two things side by side, both large and clearly readable, ${ROOM}: on the LEFT the SAME pizza slice as the pizza master (one slice), on the RIGHT the SAME bowl of soup as the soup master with soft curling white paper steam ribbons rising to show it is HOT. Only the one slice and the one bowl, no plate, no spoon, no hands, no other food.`, ['pizza', 'soup'], C6],
  [U6, 6, 5, 'A dog or a cat? Can I touch the cat?', `two animals side by side, both large and clearly readable, sitting ${FLOOR}: on the LEFT the SAME brown paper dog as the dog master, on the RIGHT the SAME orange paper cat as the cat master; the dog and the cat face each other a little and look calm. Only the dog and the cat, no hands, no other animals or objects.`, ['dog', 'cat'], C6],
  [U6, 6, 6, 'Gold! Dad, can I pick the gold?', `one small shining pile of GOLD, large and centered, ${ROOM}: one chunky rounded gold paper NUGGET with a few round flat gold paper COINS around it, warm metallic gold paper with soft folded highlights. Only the gold, no chest, no bag, no hands, no other objects.`, [], C6],
  [U6, 6, 7, 'Dad, can I choose? Is it the gold or the cookie?', `the SAME dad as the dad master, from the waist up, standing behind the table with a gentle thinking face, eyes looking down at the two things on the tabletop in front of him (not at the viewer), ${ROOM}: on the LEFT the SAME cookie as the cookie master (one), on the RIGHT the SAME gold as the gold master (one small pile). Only Dad, the cookie and the gold, no Pip, no other objects.`, ['dad', 'cookie', 'gold'], C6],

  // ── l12-u1 The Evening Song(저녁 노래) — 노래·날기·마시기·오르기·결혼식은 모두 물음·생각으로만(그 순간·음표 없음)
  [L12U1, 7, 1, 'This is the moon. Can we sing an evening song?', `the SAME moon as the moon master, large, high in the plain soft dusk-lavender paper evening sky above the same simple dark-green paper meadow (about #9C93CF sky, no stars). Only the moon, the sky and the meadow, no characters, no music notes, no other objects.`, ['moon']],
  [L12U1, 7, 2, 'This is a yellow bird. Can it fly and sing?', `the SAME paper bird as the bird master but colored bright YELLOW all over, perched on one short plain paper fence post with its beak a little open, large and centered, ${DUSK}. Only the bird and the post, no music notes, no moon, no other animals or objects.`, ['bird'], C7],
  [L12U1, 7, 3, 'This is a king. Can he sing a long song?', `the SAME axolotl king as the king master (golden three-point crown, long red cape), full body, smiling, large and centered, ${DUSK}. Only the king, no music notes, no moon, no throne, no other characters or objects.`, ['king'], C7],
  [L12U1, 7, 4, 'This is a ring. Is it a wedding ring?', `one single gold paper RING with one round sparkling blue paper jewel on top, shown big and upright, resting on one small round red paper cushion on a short paper stump, large and centered, ${DUSK}. Only the ring, the cushion and the stump, no hands, no moon, no other objects.`, [], C7],
  [L12U1, 7, 5, 'The king and the ring! Can we sing a wedding song?', `the SAME axolotl king as the king master standing on the left, and the SAME ring on its red cushion and stump as the ring master on the right, the king looking at the ring with a happy face (not at the viewer), ${DUSK}. Only the king and the ring, no queen, no music notes, no moon, no other characters or objects.`, ['king', 'ring'], C7],
  [L12U1, 7, 6, 'This is a red cup. Can the king drink and sing?', `the SAME cup shape as the cup master but colored RED all over, one single cup standing on a short paper stump, large and centered, ${DUSK}. The cup is empty and not tipped. Only the cup and the stump, no king, no hands, no moon, no other objects.`, ['cup'], C7],
  [L12U1, 7, 7, 'This is a cat. Can the cat climb and sing?', `the SAME orange paper cat as the cat master sitting at the bottom of one small paper tree with plain green paper leaves only (no fruit, no flowers), looking up at the tree branches (not at the viewer), large and centered, ${DUSK}. The cat is sitting on the grass, not climbing. Only the cat and the tree, no music notes, no moon, no other animals or objects.`, ['cat'], C7],
  [L12U1, 7, 8, 'This is a happy baby. Can the baby sing a song?', `one tiny happy BABY axolotl ${AXO}, ${GILLS}, in a soft white paper onesie, sitting on the grass with a big smile and both arms up, large and centered, ${DUSK}. Only the baby, no music notes, no moon, no other characters or objects.`, [], C7],
  [L12U1, 7, 9, 'The baby and the moon! Sing an evening song, baby!', `the SAME baby axolotl as the baby master sitting on the grass on the left, looking up at the SAME moon as the moon master high in the sky on the right (eyes on the moon, not at the viewer), ${DUSK.replace('standing', 'with the baby sitting')}. Only the baby and the moon, no music notes, no other characters or objects.`, ['baby', 'moon'], C7],
]

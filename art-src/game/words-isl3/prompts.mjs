// art-src/game/words-isl3/prompts.mjs
// 12회차 — 섬 3(파닉스 섬) 급한 낱말 그림 40(어드민 13차 요청 · PLAY_CONTRACT_HANDOFF 2026-12-24 ·
//   근거 play-method-admin scripts/play/open-books/reviews/r13/isl3-urgent-art-40.json).
// 그림체 = 섬 1~2 카드(scripts/kids/letter-island/image-prompts.json 의 style 과 같은 글) · 칸 규칙 = 앱 phonicsIslandWordArt():
//   낱말 i → words-{floor(i/16)+1 두 자리}.webp 의 열 i%4 · 행 floor(i%16/4), 같은 그림을 pics/<낱말>.webp 로도.
// 생성은 16칸 시트 세 장(16 · 16 · 8)으로 묶어 ChatGPT 웹에서 만들고, 합성(compose.py)이 칸을 앱 자리로 옮긴다.
// 그리는 동안의 시트는 words-isl3/_wip/ 에 둔다(커밋하지 않음). 판정 통과 시트만 내보낸다.
export const STYLE = 'flat vector illustration matching the Play Pip art: NO black outlines (shapes defined by color only, darker shade of the same color if needed), flat solid fills, at most one soft flat shadow, no gradients, no glossy highlights, no texture, rounded friendly shapes, bright palette, big-head cartoon people with simple dot eyes, no text'

// [낱말, 시트 번호, 열 x, 행 y, 앱 순서 i, 장면(영어 · 어드민 장면 글을 옮김)]
export const WORDS = [
  ['ship', 1, 1, 2, 9, 'one big red ship with ONE funnel and NO sails on blue sea water (clearly not a sailboat)'],
  ['choose', 2, 0, 0, 16, 'a girl pointing her finger at one red apple, choosing it; one apple and one banana lie in front of her'],
  ['lunch', 2, 2, 1, 22, 'one tray holding a lunch: one bowl of rice, one sandwich and one cup of milk'],
  ['weather', 2, 3, 2, 27, 'one weather chart board with THREE boxes side by side, all three visible: a sun, a cloud, rain drops'],
  ['south', 2, 0, 3, 28, 'one paper map with ONE red arrow pointing DOWN, and a sun over sand at the bottom of the map (top part of the map empty)'],
  ['north', 2, 1, 3, 29, 'one paper map with ONE blue arrow pointing UP, and a snowy mountain at the top of the map (bottom part of the map empty)'],
  ['sing', 3, 3, 0, 35, 'a boy singing with his mouth wide open, three music notes above his head'],
  ['bring', 3, 1, 1, 37, 'a girl walking toward the viewer holding one plate of bread with both hands'],
  ['kick', 3, 3, 3, 47, 'a boy kicking a soccer ball, the ball just leaving his foot and flying away'],
  ['pick', 4, 0, 0, 48, 'a girl picking one red apple from a tree with her hand'],
  ['drink', 4, 2, 2, 58, 'a boy drinking water from a blue cup'],
  ['play', 5, 3, 0, 67, 'two children (a girl and a boy) playing in a yard, tossing one red ball to each other'],
  ['clean', 5, 1, 1, 69, 'a tidy room: a neatly made bed, toys put away inside a box, an empty floor and three small sparkle marks'],
  ['clear', 5, 3, 2, 75, 'one window showing a clear blue sky with one sun and NO clouds at all'],
  ['draw', 5, 0, 3, 76, 'a girl drawing a house on paper with a crayon'],
  ['score', 7, 3, 0, 99, 'a ball inside the net of a soccer goal and a boy raising both arms in joy'],
  ['friend', 7, 3, 2, 107, 'two children (a girl and a boy) standing arm in arm, smiling'],
  ['bake', 8, 0, 0, 112, 'a mom and a girl in a kitchen, wearing oven mitts, putting a cake pan into an oven'],
  ['take', 8, 1, 0, 113, 'a boy taking one book from a table and putting it into his bag'],
  ['make', 8, 0, 1, 116, 'a girl shaping a small snowman figure out of clay with her hands'],
  ['write', 8, 0, 3, 124, 'a boy writing with a pencil on a sheet of paper (only wavy scribble lines on the paper, no real letters)'],
  ['hike', 9, 2, 0, 130, 'a girl with a backpack walking up a mountain trail'],
  ['alone', 9, 1, 2, 137, 'one dog sitting all alone in the front yard of a house, no people'],
  ['home', 9, 2, 2, 138, 'one small house with a red roof, one door and two lit windows'],
  ['note', 9, 3, 2, 139, 'one yellow note with EXACTLY THREE short blue wavy lines (count them: three) and one small red heart, no letters, stuck to a fridge door with one magnet'],
  ['phone', 9, 0, 3, 140, 'one mobile phone held in a hand, its screen lit (plain glowing screen, no text or icons)'],
  ['use', 9, 1, 3, 141, 'a boy using a spoon to eat soup from a bowl'],
  ['game', 10, 1, 1, 149, 'two children (a girl and a boy) at a table playing a board game with one die'],
  ['skate', 10, 1, 2, 153, 'a girl ice skating on ice wearing a pair of white ice skates with blades (not sneakers)'],
  ['paint', 11, 2, 0, 162, 'a boy painting a wooden board blue with a brush, half painted and half not painted yet'],
  ['beach', 11, 2, 3, 174, 'a beach with sand, waves and one beach umbrella'],
  ['goal', 12, 3, 0, 179, 'one soccer goal with white posts and a net, NO ball'],
  ['tomato', 12, 2, 1, 182, 'one round shiny red tomato with a green stem on top'],
  ['fruit', 13, 0, 1, 196, 'one basket with three kinds of fruit: an apple, a banana and grapes'],
  ['sound', 13, 1, 2, 201, 'one radio with three curved sound wave lines and one music note coming out of it'],
  ['market', 14, 1, 0, 209, 'a market with two stalls under cloth awnings and crates of fruit and vegetables'],
  ['store', 14, 1, 1, 213, 'one shop building with a blank sign board (no letters), a glass door and a display window'],
  ['shirt', 15, 0, 1, 228, 'one blue shirt with buttons and a collar'],
  ['oil', 15, 3, 1, 231, 'one yellow oil bottle pouring a thin stream of oil into a frying pan'],
  ['party', 16, 3, 0, 243, 'a party table with three balloons, one cake and two party hats'],
]

// 생성 시트: 낱말 차례대로 16 · 16 · 8
export const BATCHES = [0, 1, 2].map((b) => ({ id: `isl3-gen-${b + 1}`, words: WORDS.slice(b * 16, b * 16 + 16).map((w) => w[0]) }))
// 다시 그리기 시트: 앞 시트에서 칸 판정에 떨어진 낱말만(내보내기는 낱말마다 가장 나중 통과 칸을 쓴다)
BATCHES.push({ id: 'isl3-gen-4', words: ['note'] }) // gen-2 r1: 물결 줄 둘 → 셋
// 13회차 — 어드민 보류 5(계약 문서 요청 표 2026-12-24 「섬 3 낱말 그림 40(ada624976) 중 5 다시 그림」 · Codex pass · Claude fail)를
//   그 까닭대로 장면을 바꿔 다시 그린다. 그림 규칙 1: 칸마다 보여야 할 것·없어야 할 것을 프롬프트와 판정에 같은 목록으로.
export const REDRAW = {
  take: { why: '탁자에서 집어 드는 순간이 안 보임', scene: 'a boy at a table, his hand LIFTING one book up off the tabletop (the book is in the air just above the table, clearly just picked up); his open school bag waits on the floor beside the table', must: ['boy, 1', 'one book in his hand, lifted just above the tabletop', 'table', 'open school bag beside the table, empty'], not: ['the book already inside the bag', 'a second book', 'other people'] },
  make: { why: '빚는 것이 눈사람·점토로 안 읽힘', scene: 'a girl at a table pressing and shaping play dough with BOTH hands: on the table a half-made play-dough snowman (two stacked white dough balls, no face yet) that she is shaping, a lump of blue play dough and a small rolling pin beside it', must: ['girl, 1, both hands on the dough', 'half-made play-dough snowman: two stacked white dough balls', 'one lump of blue play dough', 'one small rolling pin', 'table'], not: ['real snow or outdoor scene', 'a finished snowman with scarf or hat', 'other people'] },
  alone: { why: '집이 없고 개 한 마리만이라 「dog」으로 읽힘', scene: 'the front yard of one small house: the whole house (door, window, roof) is clearly visible behind, and ONE small dog sits by itself on the wide empty lawn in front, looking lonely; nobody else anywhere', must: ['one small house, whole, behind', 'one small dog sitting by itself on the lawn, looking lonely', 'wide empty yard around the dog'], not: ['people', 'a second animal', 'toys or other objects in the yard'] },
  home: { why: '「house」로 읽힘 — 사는 곳 단서(불 켜진 창·문 앞 신발)', scene: 'a cozy lived-in home: one small house with a red roof, a door with a doormat and ONE pair of small shoes neatly by the door, two warm yellow lit windows with curtains, a little curl of smoke from the chimney', must: ['one small house, red roof', 'two warm yellow lit windows with curtains', 'doormat and one pair of small shoes by the door', 'a little smoke from the chimney'], not: ['people', 'a sign or any letters', 'other houses'] },
  use: { why: '숟가락으로 먹는 장면이 「eat」으로 읽힘 — 도구를 써서 하는 일이 중심', scene: 'a boy USING a tool: he holds a small wooden hammer and taps one nail into a small wooden board on a workbench, the hammer large and central; a little open toolbox beside him', must: ['boy, 1', 'small wooden hammer in his hand, large and central', 'one nail going into a small wooden board', 'small open toolbox beside him'], not: ['food or eating', 'a second tool in his hands', 'other people'] },
}
BATCHES.push({ id: 'isl3-gen-5', words: Object.keys(REDRAW), redraw: true }) // ada624976 다음 어드민 보류 5
export const REFS = ['words-isl3/_wip/ref-style.png', 'words-isl3/_wip/ref-style2.png']

const LAYOUT = (n) => `square 4x4 grid sprite sheet of ${n === 16 ? '16 separate icons' : `${n} separate icons in the first ${n} cells (left to right, top to bottom) and the remaining ${16 - n} cells left completely EMPTY pure white`} on a pure white background, wide white gaps, every icon centered in its own cell, nothing crossing cell borders, no grid lines, no text, no letters, no numerals`

export const sceneOf = (batch, w) => (batch.redraw ? REDRAW[w].scene : WORDS.find((x) => x[0] === w)[5])

export function batchPrompt(batch, fix = '') {
  const cells = batch.words.map((w, i) => `cell ${i + 1} (row ${Math.floor(i / 4) + 1}, column ${(i % 4) + 1}) "${w}": ${sceneOf(batch, w)}${batch.redraw ? ` [MUST SHOW: ${REDRAW[w].must.join('; ')}. MUST NOT SHOW: ${REDRAW[w].not.join('; ')}; any text, letters or numbers]` : ''}`).join('; ')
  return `Create ONE image (generate it as a picture, not with code): ${LAYOUT(batch.words.length)}. Style: ${STYLE}. The two attached images are style references only (same flat icon style, same white background, same spacing, same kind of simple children) — do not copy their objects. Each cell is one small picture card for a children's English word (the word in quotes is only for you — never write it). Cells: ${cells}. Each cell shows ONLY what is listed for it, nothing extra. Children are school-age kids (not babies). Absolutely no text, letters or numbers anywhere.${fix ? ` Fix from the last review: ${fix}` : ''}`
}

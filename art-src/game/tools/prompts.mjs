// art-src/game/tools/prompts.mjs
// 1차 그림의 프롬프트 정본(ChatGPT 탭에 넣은 것과 같은 틀). 원장(ledger.json)이 이 문자열을 기록한다.
// 정본 묶음: docs/vocaflow-2.0/PLAY_GAME_ART_PROMPTS.md. 바꾼 점: 바느질 줄이기(기준 판정 메모), 받침 없음(자세), 글자 금지 반복.
export const STYLE =
  'STYLE: A handcrafted papercraft diorama world, rendered like a high-end stylized video game. Everything is made of thick matte colored paper, cardstock and corrugated cardboard: cut, folded, curled and glued by hand. Visible paper thickness on every edge (1-2 mm), soft fold creases, tiny imperfections, very few stitch details, less stitching (paper, not felt). No bells anywhere; trees carry small round fruit. No plastic, no clay, no metal, no glass, no glossy highlights. SHAPES: chunky, rounded, friendly. Nothing sharp. No rectangles except books. LIGHT: even soft diffuse light over the whole scene, no light bloom or glow anywhere, no bright corner, no light rays, never draw a sun or sun glow; crisp soft-edged contact shadows; gentle ambient occlusion in the folds; miniature tilt-shift feeling with shallow depth of field only in the far background. COLOR: saturated colored-paper palette, clean and bright, never muddy, never pastel-only. FACES: simple dot eyes, tiny mouth, round paper-sticker cheeks. No realistic eyes or teeth. NEVER include: any text, letters, numbers, logos, signatures, watermarks, UI, borders, humans, or anything resembling an existing game, cartoon or brand character.'

const head = (size) => `Please create an image (${size}). Use the attached three images as the exact style, material, lighting and camera reference. ${STYLE} `
const SQ = 'square 1024x1024'
const LS = 'landscape 1536x1024'
const pip = (pose) =>
  `${head(SQ)}PIP, exactly the same character as in the attached reference (pink axolotl, three pairs of side gills, green beanie with two white stripes and a tiny yellow seashell on top, yellow sleeveless top, navy shorts, compass pendant, thick tail). Full body, front three-quarter view, same proportions and colors. No cardboard base. Transparent background (PNG with alpha), only a small soft contact shadow under the feet. Centered with 8% margin. POSE: ${pose}`
const isl = (light, content) =>
  `${head(SQ)}One small island diorama only, 35-degree top-down three-quarter game camera, transparent background (PNG with alpha), with a thin ring of paper water foam around its base and a soft contact shadow. Centered, 8% margin. A cream paper path winds from a tiny dock to the landmark. No characters. TIME OF DAY LIGHT: ${light}. ISLAND: ${content}`
const node = (c) => `${head(SQ)}A single small game map node, three-quarter top-down view, transparent background (PNG with alpha), soft contact shadow, centered, 8% margin. No text. NODE: ${c}`
const obj = (c) => `${head(SQ)}${c} Transparent background (PNG with alpha), soft contact shadow only, centered, 8% margin. No text, no characters.`
const stage = (c) =>
  `${head(LS)}A game activity stage, camera slightly above eye level, the playing area in the center clearly empty and uncluttered so objects can be placed on it later, scenery framing the left and right edges, dawn light. No characters, no text. STAGE: ${c}`
const cloud = (shape) => `${head(SQ)}A fluffy pile of cotton-and-paper clouds, big enough to cover a small island, ${shape}, transparent background (PNG with alpha), soft contact shadow only. Centered, 8% margin.`

/** 이 대화에서 쓴 그대로의 기준 그림 프롬프트(A, 첨부 없음) */
const REF_A = {
  'ref-pip': `Please create an image. Use this STYLE for every image in this conversation. ${STYLE.replace('very few stitch details (paper, not felt)', 'a few stitched-thread and button details')} IMAGE (square 1024x1024): A character turnaround hero shot, front three-quarter view, full body, standing on a small round cardboard base. The character is PIP: a cute pink axolotl child explorer, about 2.5 heads tall, built from rolled and folded pink paper. Three pairs of feathery external gills on the sides of the head made of folded darker-pink paper fronds. A green knitted-look beanie made of paper with two white stripes and a tiny yellow paper seashell on top. Yellow sleeveless top, dark navy shorts, a small round compass pendant on a yellow ribbon around the neck, a thick rounded pink tail. Dot eyes, small happy smile, round coral cheek stickers. Friendly, curious pose with one hand slightly raised. Plain soft cream paper backdrop, subtle floor shadow. Centered, generous margin.`,
  'ref-island1': "Next image, landscape 1536x1024, same STYLE: A single small floating island diorama seen from a 35-degree top-down three-quarter game camera, sitting on a calm paper sea. Dawn light, peach-to-cream sky. The island has layered cardboard cliffs, rolling bright-green paper grass hills, a winding cream paper path that spirals from a little beach dock up to the island's landmark: a giant coral-pink paper conch seashell on the hilltop. A few curled-paper trees carrying small round red paper fruit (no bells anywhere), paper flowers, a folded paper boat at the dock. Stepping-stone discs along the path. Cozy, inviting, readable at a glance like a world-map level of a top-tier family video game. No characters. Sea made of overlapping translucent teal paper waves. No text.",
  'ref-props': 'Next image, landscape 1536x1024, same STYLE: A neat lineup of five separate papercraft props on a plain cream paper backdrop, evenly spaced, each with its own soft contact shadow, same camera height (slightly above eye level): 1) an orange round bird whose beak is a small golden paper trumpet, 2) a chunky purple crayon standing upright with a wrapped paper label (blank, no text), 3) a striped orange-and-pink conch seashell, 4) a blue paper megaphone on a small stand, 5) a small open picture book with blank cream pages and a red cover. All clearly made of cut and folded paper. No text, no numbers.',
}

/** 3차 지시 §3 — 영어 나무: 같은 나무의 여섯 계단(씨앗 → 열매)을 한 장에(3×2) 그려 잘라 쓴다(따로 그리면 나무가 달라진다). 가지 넷 = 네 기능 */
export const TREE_SHEET = `${head(LS)}A 3x2 sheet showing SIX growth stages of the SAME papercraft tree, in reading order (top row left to right, then bottom row left to right), each standing on its own small round grassy paper mound, with wide empty transparent gaps so the six never touch: 1) a single seed in a little brown soil mound, 2) a tiny two-leaf sprout, 3) a small sapling with four leaves, 4) a young tree with a thin trunk and exactly FOUR branches with a few leaves, 5) a full tree with the same exactly FOUR clear branches and a round leafy crown, no fruit, 6) the same full tree with FOUR branches carrying many round colorful paper fruits. Same trunk color and leaf style in every stage. Transparent background (PNG with alpha), soft contact shadow only. No text, no numbers, no characters.`
/** 나무 아래 집 넷(이번에는 문만 — 안은 다음 차례) */
export const HOUSE_SHEET = `${head(SQ)}A 2x2 sheet of FOUR separate tiny papercraft houses with wide empty transparent gaps so they never touch, each about the same size, each with a clearly visible round front door: TOP-LEFT: a friends house with two small chairs and a bench by the door; TOP-RIGHT: a cozy bedroom cottage with a round window and a little lamp; BOTTOM-LEFT: a garden shed with flower pots and a watering can by the door; BOTTOM-RIGHT: a little market stall house with a striped awning (blank, no text) and a basket of fruit. Same material, light and camera as the references, front view from slightly above. Transparent background (PNG with alpha), soft contact shadow only. No text, no letters, no numbers, no characters.`

export const ITEMS = [
  ...Object.entries(REF_A).map(([id, prompt]) => ({ id, batch: 'ref', file: `ref/${id}.png`, prompt, refs: false })),
  ...[
    ['pip-pose-idle', 'standing relaxed, arms at sides, gentle smile'],
    ['pip-pose-wave', 'waving hello with the right hand, big smile'],
    ['pip-pose-point', 'pointing forward-right with the right arm, looking where it points, encouraging'],
    ['pip-pose-listen', 'leaning slightly, one hand cupped behind the head gills as if listening carefully, eyes wide'],
    ['pip-pose-think', 'one finger on chin, looking up, small curious mouth'],
    ['pip-pose-cheer', 'jumping with both arms up, eyes closed happily, gills flared'],
    ['pip-pose-nope', 'gentle friendly head tilt with a small "try again" shrug, still smiling, not sad'],
    ['pip-pose-walk-a', 'mid-step walking to the right, side three-quarter view, left foot forward, arms swinging'],
    ['pip-pose-walk-b', 'mid-step walking to the right, side three-quarter view, right foot forward, arms swinging the other way'],
    ['pip-pose-sleepy', 'sitting, eyes half closed, tiny yawn, beanie slightly tilted'],
    ['pip-pose-read', 'sitting cross-legged holding an open red picture book with blank pages, delighted'],
  ].map(([id, pose]) => ({ id, batch: 'B', file: `B/${id}.png`, prompt: pip(pose) })),
  {
    id: 'map-sea-bg', batch: 'C', file: 'C/map-sea-bg.png',
    prompt: `${head(LS)}A wide top-down three-quarter view of a huge open pop-up book lying on a wooden desk; the two pages are covered by a papercraft sea made of layered teal and turquoise paper waves. The sky strip at the top of the pages shifts smoothly from peach dawn on the far left, through bright morning blue and midday, to golden afternoon, orange sunset and deep starry indigo on the far right, blended with layered paper clouds so there are no hard stripes. A stitched dotted thread route curves across the sea from lower left to upper right with seven empty circular clearings of calm flat water where islands will be placed later. Beyond the right page edge, faint aurora-colored paper ribbons over dark water. No islands, no boats, no characters, no text.`,
  },
  ...[
    ['map-island-1', 'soft peach dawn', 'green hills, curled paper trees with small round paper berries, landmark: a giant coral-pink conch seashell'],
    ['map-island-2', 'fresh bright morning', 'a forest of giant colored pencils standing like trees, landmark: a tall tower of stacked blank toy blocks (no letters on them)'],
    ['map-island-3', 'clear midday', 'paper waterfall and stream, landmark: a rainbow xylophone bridge across the stream'],
    ['map-island-4', 'golden afternoon', 'wheat-yellow paper fields and tiny market stalls, landmark: a big paper windmill with patterned sails'],
    ['map-island-5', 'orange sunset', 'a curved paper railway looping the island with a small paper train, landmark: a little train station with a clock tower with a blank clock face (no numbers)'],
    ['map-island-6', 'deep blue starry night with warm lanterns', 'a lantern-lit path, landmark: a castle built from giant stacked books (blank spines)'],
    ['map-island-open-sea', 'aurora night', 'several tiny floating book-shaped islets around a striped paper lighthouse whose light beam is a solid pale-yellow cut-paper cone (folded cardstock, not glowing light)'],
  ].map(([id, light, c]) => ({ id, batch: 'C', file: `C/${id}.png`, prompt: isl(light, c) })),
  { id: 'map-cloud-a', batch: 'C', file: 'C/map-cloud-a.png', prompt: cloud('wide low mound arrangement') },
  { id: 'map-cloud-b', batch: 'C', file: 'C/map-cloud-b.png', prompt: cloud('tall stacked arrangement with three puffs on top') },
  { id: 'map-cloud-c', batch: 'C', file: 'C/map-cloud-c.png', prompt: cloud('lopsided arrangement leaning to the right with many small puffs') },
  { id: 'map-boat', batch: 'C', file: 'C/map-boat.png', prompt: `${head(SQ)}A folded origami paper boat in magenta and white on a tiny patch of paper waves, three-quarter view, transparent background (PNG with alpha). Centered, 8% margin. No characters.` },
  {
    id: 'island1-level-map', batch: 'D', file: 'D/island1-level-map.png',
    prompt: `${head(LS)}A close game-level-map view of the Sound Island from the attached island reference, 35-degree camera, filling the frame. One continuous cream paper path starts at the beach dock in the lower left and winds upward through FIVE visually distinct zones to the giant conch shell at the top right: (1) sandy beach with shells, (2) flower meadow, (3) grove of curled-paper trees hung with tiny paper bells, (4) little pond with a paper bridge, (5) hilltop terrace under the conch. Along the path leave 30 evenly spaced empty round flat clearings (six per zone) where stepping stones will be placed later; keep the clearings plain and unobstructed. A small paper gate arch stands at the end of each zone. Dawn light. No characters, no flags, no text.`,
  },
  ...[
    ['node-done', 'a round stone-colored cardboard stepping disc with small paper flowers blooming around it'],
    ['node-now', 'the same kind of round stepping disc glowing with a warm golden paper halo ring and tiny sparkles made of folded paper'],
    ['node-next', 'a plain clean cream paper round stepping disc'],
    ['node-locked', 'a grey folded-shut paper round disc with a small paper ribbon tied around it (no padlock symbol)'],
    ['node-gate', 'a small friendly paper archway gate with a blank round medallion on top'],
  ].map(([id, c]) => ({ id, batch: 'D', file: `D/${id}.png`, prompt: node(c) })),
  ...[['a', 'coral'], ['b', 'teal'], ['c', 'yellow']].map(([v, col]) => ({
    id: `flag-${v}`, batch: 'D', file: `D/flag-${v}.png`,
    prompt: obj(`A little paper flag on a wooden stick with a blank ${col} cloth, slightly waving, stick planted in a tiny grass tuft.`),
  })),
  { id: 'home1-far', batch: 'E', file: 'E/home1-far.png', prompt: `${head(LS)}Far background layer only: dawn peach sky, soft paper clouds, distant sea horizon with one tiny hazy island silhouette, slightly out of focus. Lower 55% of the image left as plain sky-to-sea gradient. No characters, no text.` },
  { id: 'home1-mid', batch: 'E', file: 'E/home1-mid.png', prompt: `${head(LS)}Middle layer only on transparent background (PNG with alpha): rolling bright-green paper hills with cardboard edges filling the lower two thirds, a cream path curving from lower left to a small hilltop at the right, a strip of teal paper sea on the far right edge. The top third fully transparent. No buildings, no characters, no text.` },
  { id: 'home1-front', batch: 'E', file: 'E/home1-front.png', prompt: `${head(LS)}Foreground layer only on transparent background (PNG with alpha): tufts of curled paper grass, a few paper flowers, a small bush with berries and two rounded hill corners along the very bottom edge and lower corners; the center and top fully transparent. No characters, no text.` },
  ...[
    ['home-bookhouse', 'A cozy treehouse library: a round paper tree with a little blue house built among the leaves, the roof is an open red book, a paper ladder leaning on the trunk.'],
    ['home-playground', 'A tiny playground by a round blue paper pond: a small slide, a swing, lily pads.'],
    ['home-piphouse', 'A small cottage with a magenta folded-paper roof, yellow walls, round windows and a round door, a tiny mailbox with a blank flag.'],
    ['home-bookstand', 'A small grassy mound with a wooden book stand on top, empty, ready to hold a picture book.'],
  ].map(([id, c]) => ({ id, batch: 'E', file: `E/${id}.png`, prompt: obj(c) })),
  ...[
    ['prop-hornbird', 'An orange round paper bird whose beak is a small golden paper trumpet, standing, three-quarter view.'],
    ['prop-crayon', 'A chunky purple paper crayon standing upright, slightly tilted, with a wrapped blank paper label.'],
    ['prop-conch', 'A striped orange-and-pink paper conch seashell, opening facing the viewer.'],
    ['prop-megaphone', 'A blue paper megaphone with a small paper handle, tilted upward.'],
    ['prop-openbook', 'A small open picture book with blank cream pages and a red cover, lying open.'],
  ].map(([id, c]) => ({ id, batch: 'F', file: `F/${id}.png`, prompt: obj(c) })),
  ...[
    ['stage-stump-island1', 'a wide tree-stump table in a meadow, the flat top empty'],
    ['stage-line-island1', 'a clothesline strung between two paper trees with empty wooden clothespins, meadow below'],
    ['stage-desk-island1', 'a cozy wooden desk top seen from above at an angle with a big blank cream sheet of paper in the center, crayons in a cup at the side'],
    ['stage-pond-island1', 'a round pond with six empty lily pads arranged in two rows'],
    ['stage-cave-island1', 'the mouth of a friendly paper cave with soft echo rings made of layered paper arcs inside, an empty flat rock in front'],
    ['stage-book-island1', 'a calm reading nook: a big cushion and a low table with empty space in the center, soft plain backdrop'],
  ].map(([id, c]) => ({ id, batch: 'F', file: `F/${id}.png`, prompt: stage(c) })),
  /* ── 2차(ROUND2 §2·§3·§5) — 길은 맨 길, 바다는 빈 자리 7개, 새 소품 ── */
  {
    id: 'island1-path-map', batch: 'G', file: 'G/island1-path-map.png',
    prompt: `${head(LS)}A close game-level-map view of the Sound Island from the attached island reference, 35-degree camera, filling the frame. One continuous wide cream paper path starts at the beach dock in the lower left and winds upward in gentle S-curves through FIVE visually distinct zones to the giant conch shell at the top right: (1) sandy beach with shells, (2) flower meadow, (3) grove of curled-paper trees carrying small round red and orange paper fruit (no bells), (4) little pond with a paper bridge, (5) hilltop terrace under the conch. It is a plain continuous cream path with no circles, discs or stepping stones drawn on it; the path surface is smooth and empty, the same width everywhere, never hidden behind trees. A small paper gate arch stands across the path at the END of each zone: gate 1 between beach and meadow, gate 2 between meadow and grove, gate 3 between grove and pond, gate 4 between pond and hilltop, gate 5 right in front of the conch. The dock end of the path has NO gate. Exactly five gates. The five zones are EQUAL in path length: gate 1 stands one fifth of the way along the path from the dock, gate 2 two fifths, gate 3 three fifths, gate 4 four fifths, gate 5 at the very end; the beach zone runs along the whole bottom edge so it is as long as the others. Less stitching. Dawn light. No characters, no flags, no text.`,
  },
  {
    id: 'map-sea-bg7', batch: 'G', file: 'G/map-sea-bg7.png',
    prompt: `${head(LS)}A wide top-down three-quarter view of a huge open pop-up book lying on a wooden desk; the two pages are covered by a papercraft sea made of layered teal and turquoise paper waves. The sky strip at the top shifts smoothly from peach dawn on the left to deep starry indigo on the right, blended with layered paper clouds. A dotted paper route of small cream dots curves across the sea from lower left to upper right connecting EXACTLY SEVEN large empty round patches of calm flat light-teal water, evenly spread across the whole width, each patch big (about one fifth of the image height across) and completely empty. Exactly seven patches, no more, no less. No islands, no boats, no clouds over the patches, no characters, no text. Less stitching.`,
  },
  ...[
    ['prop-footprint', 'A small pair of pink paper footprints cut from cardstock, slightly overlapping, lying flat on the ground, seen from above at an angle.'],
    ['prop-stamp', 'A round wooden-handled paper stamp with a blank round coral face, standing upright.'],
    ['prop-star', 'One chunky folded golden-yellow paper star with visible fold creases, slightly tilted.'],
    // 3차(ROUND2 §1 섞임 0) — 홈·하루 마침·활동 틀에 남은 임시 SVG 자리
    ['prop-snail', 'One small friendly paper snail with a curled spiral shell of layered orange and cream paper strips, soft green body, two short antennae with round tips, simple dot eyes, crawling to the right, side view.'],
    ['prop-flower', 'One small paper flower: five rounded coral-pink petals around a round yellow center, on a short curled green paper stem with two leaves, standing upright.'],
    ['prop-grass', 'One small tuft of grass made of seven or eight curled and folded green paper blades of different heights, standing upright on the ground.'],
    ['prop-sun', 'One round paper sun: a warm yellow-orange disc with a ring of short rounded folded paper rays, gentle smile and dot eyes, facing the viewer, floating.'],
    ['prop-butterfly', 'One small paper butterfly with four rounded wings of layered sky-blue and lemon-yellow paper, tiny dark body, two short curled antennae, wings half open, seen from the front.'],
    ['prop-bookmound', 'A small grassy hill made of layered green paper with a few closed paper books (blank covers, no text) half tucked into its slope, seen from the front.'],
  ].map(([id, c]) => ({ id, batch: 'G', file: `G/${id}.png`, prompt: obj(c) })),
  // 3차 지시 §2 — 화면에 남은 평면 조각(홈 무지개 · 이름 꼬리표 · 「지금」 고리 · 활동 진행 띠)을 같은 재료로
  ...[
    ['prop-rainbow', 'One small paper rainbow arch made of five thick curved cardstock bands (red, orange, yellow, green, blue) glued edge to edge, each band showing its paper thickness, with a small fluffy paper cloud at each foot, standing upright, front view.'],
    ['prop-tag', 'One blank cream cardstock gift tag with rounded corners and a punched hole on the left threaded with a short loop of red string, lying slightly tilted, completely blank (no writing).'],
    ['prop-ring', 'A flat oval ring of small cut-paper leaves and tiny yellow paper flowers lying on the ground like a garland, seen from slightly above, the middle of the ring empty.'],
    ['prop-ribbon', 'One long horizontal strip of torn cream paper tape with ragged ends, gently wavy, lying flat, completely blank (no marks).'],
    ['prop-bookblank', 'One thick papercraft hardcover picture book standing upright facing the viewer straight on (no tilt, no perspective on the front), its front cover a completely plain flat light-cream rectangle with no picture and no text, a red cloth spine edge on the left and thick cream page edges visible on the right side and top, standing on a small round grassy paper mound.'],
    ['prop-fruit', 'One single round shiny-free paper fruit like a small red apple made of folded red cardstock with a tiny green paper leaf on a short stem.'],
    ['prop-gull', 'One small white paper seagull with grey-tipped folded wings spread wide in flight, small yellow beak, simple dot eye, seen from the side slightly below.'],
    ['prop-crab', 'One small friendly coral-red paper crab standing on the sand, one big claw raised high as if waving hello, the other claw down, simple dot eyes on short stalks, front view.'],
  ].map(([id, c]) => ({ id, batch: 'R3', file: `R3/${id}.png`, prompt: obj(c) })),
  // 종이 결(생성이 아니라 판정 통과 그림 R3/prop-tag.png 에서 오린 것(r1 은 리본) — tools/grain-crop.cjs)
  { id: 'paper-grain', batch: 'R3', file: 'R3/paper-grain.png', prompt: '[derived: tools/grain-crop.cjs from R3/prop-tag.png (r2; r1 came from prop-ribbon) — no new generation]', derived: 'R3/prop-tag.png' },
  ...[1, 2, 3, 4, 5, 6].map((n) => ({ id: `tree-stage-${n}`, batch: 'R3', file: `R3/tree-stage-${n}.png`, prompt: `${TREE_SHEET} [cut: stage ${n} of R3/tree-sheet.png]`, sheet: 'R3/tree-sheet.png' })),
  ...['friends', 'room', 'garden', 'market'].map((h) => ({ id: `house-${h}`, batch: 'R3', file: `R3/house-${h}.png`, prompt: `${HOUSE_SHEET} [cut: ${h} of R3/house-sheet.png]`, sheet: 'R3/house-sheet.png' })),
  ...[
    ['pip-eyes-closed', 'standing relaxed, both eyes gently closed as curved lines (a blink), small smile'],
    ['pip-mouth-o', 'standing relaxed, mouth a small round open O as if saying "oo"'],
    ['pip-mouth-a', 'standing relaxed, mouth wide open as if saying "ah"'],
    ['pip-mouth-e', 'standing relaxed, mouth wide flat smile showing no teeth as if saying "ee"'],
  ].map(([id, pose]) => ({ id, batch: 'G', file: `G/${id}.png`, prompt: pip(pose) })),
]

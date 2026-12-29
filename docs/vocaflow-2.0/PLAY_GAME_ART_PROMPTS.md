# everyEn Play — 게임 그래픽 프롬프트 묶음 (ChatGPT 이미지 생성용)

설계: `PLAY_GAME_ART_DESIGN.md`. 프롬프트는 영어로 넣는다. 차례대로 만든다.

## 쓰는 법

1. 새 대화를 하나 열고 **공통 스타일 문단**을 먼저 붙여 넣은 뒤 「이 스타일을 이 대화의 모든 그림에 쓴다」고 말한다.
2. **A. 기준 그림 석 장**을 만든다. 마음에 들 때까지 고친다. 확정본 석 장을 저장한다.
3. 그 뒤의 모든 요청에 확정본 석 장을 **첨부**하고, 프롬프트 맨 앞에 `Use the attached three images as the exact style, material, lighting and camera reference.`를 붙인다.
4. 한 번에 한 장씩 만든다. 여러 자세를 한 장에 모으지 않는다.
5. 투명 바탕이 필요한 그림은 `transparent background`를 요청한다. 도구가 투명을 못 내면 `plain flat #00FF00 background, no shadow on the background`로 받아 나중에 지운다.
6. 크기: 정사각은 1024×1024, 가로는 1536×1024.
7. 받은 파일은 이름표대로 저장한다(각 프롬프트 위의 파일 이름).

## 공통 스타일 문단 (모든 프롬프트 앞에)

```
STYLE: A handcrafted papercraft diorama world, rendered like a high-end stylized video game. Everything is made of thick matte colored paper, cardstock and corrugated cardboard: cut, folded, curled and glued by hand. Visible paper thickness on every edge (1–2 mm), soft fold creases, tiny imperfections, a few stitched-thread and button details. No plastic, no clay, no metal, no glass, no glossy highlights.
SHAPES: chunky, rounded, friendly. Nothing sharp. No rectangles except books.
LIGHT: one warm sun from the upper left plus soft sky fill; crisp soft-edged contact shadows; gentle ambient occlusion in the folds; miniature tilt-shift feeling with shallow depth of field only in the far background.
COLOR: saturated colored-paper palette, clean and bright, never muddy, never pastel-only.
FACES: simple dot eyes, tiny mouth, round paper-sticker cheeks. No realistic eyes or teeth.
NEVER include: any text, letters, numbers, logos, signatures, watermarks, UI, borders, humans, or anything resembling an existing game, cartoon or brand character.
```

---

## A. 기준 그림 석 장

### A1 `ref-pip.png` — 핍 (1024×1024)
```
[STYLE paragraph]
A character turnaround hero shot, front three-quarter view, full body, standing on a small round cardboard base. The character is PIP: a cute pink axolotl child explorer, about 2.5 heads tall, built from rolled and folded pink paper. Three pairs of feathery external gills on the sides of the head made of folded darker-pink paper fronds. A green knitted-look beanie made of paper with two white stripes and a tiny yellow paper seashell on top. Yellow sleeveless top, dark navy shorts, a small round compass pendant on a yellow ribbon around the neck, a thick rounded pink tail. Dot eyes, small happy smile, round coral cheek stickers. Friendly, curious pose with one hand slightly raised.
Plain soft cream paper backdrop, subtle floor shadow. Centered, generous margin.
```

### A2 `ref-island1.png` — 섬 1 디오라마 (1536×1024)
```
[STYLE paragraph]
A single small floating island diorama seen from a 35-degree top-down three-quarter game camera, sitting on a calm paper sea. Dawn light, peach-to-cream sky. The island has layered cardboard cliffs, rolling bright-green paper grass hills, a winding cream paper path that spirals from a little beach dock up to the island's landmark: a giant coral-pink paper conch seashell on the hilltop. A few curled-paper trees with tiny paper bells hanging from them, paper flowers, a folded paper boat at the dock. Stepping-stone discs along the path. Cozy, inviting, readable at a glance like a world-map level of a top-tier family video game.
No characters. Sea made of overlapping translucent teal paper waves.
```

### A3 `ref-props.png` — 물건 묶음 (1536×1024)
```
[STYLE paragraph]
A neat lineup of five separate papercraft props on a plain cream paper backdrop, evenly spaced, each with its own soft contact shadow, same camera height (slightly above eye level):
1) an orange round bird whose beak is a small golden paper trumpet,
2) a chunky purple crayon standing upright with a wrapped paper label (blank, no text),
3) a striped orange-and-pink conch seashell,
4) a blue paper megaphone on a small stand,
5) a small open picture book with blank cream pages and a red cover.
All clearly made of cut and folded paper.
```

---

## B. 핍 자세 (각 1024×1024, 투명 바탕)

모든 자세 프롬프트의 틀:
```
Use the attached three images as the exact style, material, lighting and camera reference.
[STYLE paragraph]
PIP, exactly the same character as in the reference (pink axolotl, three pairs of side gills, green striped beanie with a tiny yellow seashell on top, yellow sleeveless top, navy shorts, compass pendant, thick tail). Full body, front three-quarter view, same proportions and colors. Transparent background, only a small soft contact shadow under the feet. Centered with 8% margin.
POSE: <아래에서 하나>
```

| 파일 | POSE |
| --- | --- |
| `pip-pose-idle.png` | standing relaxed, arms at sides, gentle smile |
| `pip-pose-wave.png` | waving hello with the right hand, big smile |
| `pip-pose-point.png` | pointing forward-right with the right arm, looking where it points, encouraging |
| `pip-pose-listen.png` | leaning slightly, one hand cupped behind the head gills as if listening carefully, eyes wide |
| `pip-pose-think.png` | one finger on chin, looking up, small curious mouth |
| `pip-pose-cheer.png` | jumping with both arms up, eyes closed happily, gills flared |
| `pip-pose-nope.png` | gentle friendly head tilt with a small "try again" shrug, still smiling, not sad |
| `pip-pose-walk-a.png` | mid-step walking to the right, left foot forward, arms swinging |
| `pip-pose-walk-b.png` | mid-step walking to the right, right foot forward, arms swinging the other way |
| `pip-pose-sleepy.png` | sitting, eyes half closed, tiny yawn, beanie slightly tilted |
| `pip-pose-read.png` | sitting cross-legged holding an open red picture book with blank pages, delighted |

---

## C. 바다 지도

### C1 `map-sea-bg.png` (1536×1024, 불투명)
```
Use the attached three images as the exact style reference.
[STYLE paragraph]
A wide top-down three-quarter view of a huge open pop-up book lying on a wooden desk; the two pages are covered by a papercraft sea made of layered teal and turquoise paper waves. The sky strip at the top of the pages shifts smoothly from peach dawn on the far left, through bright morning blue and midday, to golden afternoon, orange sunset and deep starry indigo on the far right, blended with layered paper clouds so there are no hard stripes. A stitched dotted thread route curves across the sea from lower left to upper right with seven empty circular clearings in the water where islands will be placed later. Beyond the right page edge, faint aurora-colored paper ribbons over dark water. No islands, no boats, no characters.
```

### C2 섬 일곱 (각 1024×1024, 투명 바탕)
틀:
```
Use the attached three images as the exact style reference.
[STYLE paragraph]
One small island diorama only, 35-degree top-down three-quarter game camera, transparent background, with a thin ring of paper water foam around its base and a soft contact shadow. Centered, 8% margin. A cream paper path winds from a tiny dock to the landmark. TIME OF DAY LIGHT: <빛>. ISLAND: <내용>
```

| 파일 | 빛 | 내용 |
| --- | --- | --- |
| `map-island-1.png` | soft peach dawn | green hills, bell trees, landmark: a giant coral-pink conch seashell |
| `map-island-2.png` | fresh bright morning | a forest of giant colored pencils standing like trees, landmark: a tall tower of stacked blank toy blocks (no letters on them) |
| `map-island-3.png` | clear midday | paper waterfall and stream, landmark: a rainbow xylophone bridge across the stream |
| `map-island-4.png` | golden afternoon | wheat-yellow paper fields and tiny market stalls, landmark: a big paper windmill with patterned sails |
| `map-island-5.png` | orange sunset | a curved paper railway looping the island with a small paper train, landmark: a little train station with a clock tower with a blank clock face |
| `map-island-6.png` | deep blue starry night with warm lanterns | a lantern-lit path, landmark: a castle built from giant stacked books |
| `map-island-open-sea.png` | aurora night | several tiny floating book-shaped islets around a striped paper lighthouse with a warm beam |

### C3 그 밖 (각 1024×1024, 투명 바탕)
- `map-cloud-a.png`, `-b`, `-c`: `A fluffy pile of cotton-and-paper clouds, big enough to cover a small island, three different arrangements, transparent background.` (한 장씩, 모양을 다르게)
- `map-boat.png`: `A folded origami paper boat in magenta and white on a tiny patch of paper waves, three-quarter view, transparent background.`

---

## D. 섬 1 안 지도와 자리

### D1 `island1-level-map.png` (1536×1024, 불투명)
```
Use the attached three images as the exact style reference.
[STYLE paragraph]
A close game-level-map view of the Sound Island from A2, 35-degree camera, filling the frame. One continuous cream paper path starts at the beach dock in the lower left and winds upward through FIVE visually distinct zones to the giant conch shell at the top right: (1) sandy beach with shells, (2) flower meadow, (3) bell-tree grove, (4) little pond with a paper bridge, (5) hilltop terrace under the conch. Along the path leave 30 evenly spaced empty round clearings (six per zone) where stepping stones will be placed later. A small paper gate arch stands at the end of each zone. Dawn light. No characters, no flags.
```

### D2 자리와 문 (각 1024×1024, 투명 바탕)
틀: `Use the attached three images as the exact style reference. [STYLE paragraph] A single small game map node, three-quarter top-down view, transparent background, soft contact shadow, centered. NODE: <내용>`

| 파일 | 내용 |
| --- | --- |
| `node-done.png` | a round stone-colored cardboard stepping disc with small paper flowers blooming around it |
| `node-now.png` | the same stepping disc glowing with a warm golden paper halo ring and tiny sparkles made of folded paper |
| `node-next.png` | a plain clean cream paper stepping disc |
| `node-locked.png` | a grey folded-shut paper disc with a small paper ribbon tied around it (no padlock symbol) |
| `node-gate.png` | a small friendly paper archway gate with a blank round medallion on top |
| `flag-a.png` `flag-b.png` `flag-c.png` | a little paper flag on a wooden stick with a blank cloth, cloth color coral / teal / yellow, slightly waving |

---

## E. 섬 1 홈 장면 (각 1536×1024)

- `home1-far.png` (불투명): `Far background layer only: dawn peach sky, soft paper clouds, distant sea horizon with one tiny hazy island silhouette, slightly out of focus. Lower 55% of the image left as plain sky gradient.`
- `home1-mid.png` (투명): `Middle layer only on transparent background: rolling bright-green paper hills with cardboard edges filling the lower two thirds, a cream path curving from lower left to a small hilltop at the right, a strip of teal paper sea on the far right edge. No buildings, no characters.`
- `home1-front.png` (투명): `Foreground layer only on transparent background: tufts of curled paper grass, a few paper flowers, a small bush with berries and two rounded hill corners along the very bottom edge and lower corners; the center and top fully transparent.`
- 건물(각 1024×1024, 투명): 
  - `home-bookhouse.png`: `A cozy treehouse library: a round paper tree with a little blue house built among the leaves, the roof is an open red book, a paper ladder leaning on the trunk.`
  - `home-playground.png`: `A tiny playground by a round blue paper pond: a small slide, a swing, lily pads.`
  - `home-piphouse.png`: `A small cottage with a magenta folded-paper roof, yellow walls, round windows and a round door, a tiny mailbox with a blank flag.`
  - `home-bookstand.png`: `A small grassy mound with a wooden book stand on top, empty, ready to hold a picture book.`

모든 E 프롬프트 앞에 첨부 안내와 `[STYLE paragraph]`를 붙인다.

---

## F. 활동 무대 (각 1536×1024, 불투명, 섬 1 새벽 빛)

틀: `Use the attached three images as the exact style reference. [STYLE paragraph] A game activity stage, camera slightly above eye level, the playing area in the center clearly empty and uncluttered so objects can be placed on it later, scenery framing the left and right edges, dawn light. STAGE: <내용>`

| 파일 | 내용 |
| --- | --- |
| `stage-stump-island1.png` | a wide tree-stump table in a meadow, the flat top empty |
| `stage-line-island1.png` | a clothesline strung between two paper trees with empty wooden clothespins, meadow below |
| `stage-desk-island1.png` | a cozy wooden desk top seen from above at an angle with a big blank cream sheet of paper in the center, crayons in a cup at the side |
| `stage-pond-island1.png` | a round pond with six empty lily pads arranged in two rows |
| `stage-cave-island1.png` | the mouth of a friendly paper cave with soft echo rings made of layered paper arcs inside, an empty flat rock in front |
| `stage-book-island1.png` | a calm reading nook: a big cushion and a low table with empty space in the center, soft plain backdrop |

---

## G. 다시 만들 때 쓰는 고침 문장

- 플라스틱처럼 보일 때: `Make it look like matte cut paper and cardboard, remove all gloss and specular highlights, show the paper thickness at the edges.`
- 핍이 달라졌을 때: `Keep the character identical to the attached reference: three pairs of side gills, green beanie with two white stripes and a tiny yellow seashell on top, yellow top, navy shorts, compass pendant.`
- 글자가 들어갔을 때: `Remove all text, letters and numbers; leave those surfaces blank.`
- 너무 옅을 때: `Increase color saturation; use bold colored-paper tones, keep only the sky soft.`
- 빛이 다를 때: `Light must come from the upper left, warm, with soft contact shadows, matching the reference.`
- 다른 캐릭터와 닮았을 때: `Redesign to be clearly original: change the silhouette, head shape and color scheme; it must not resemble any existing game or cartoon character.`

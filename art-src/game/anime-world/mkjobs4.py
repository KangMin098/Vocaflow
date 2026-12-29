# art-src/game/anime-world/mkjobs4.py — 12-29 16:00 묶음: 옛 그림 남은 것(성·증기차·기차 칸·편지·문 놀이) · 부엌/시장/기계방 제 그림 · 섬 2~6 가게 꾸밈 30 · 선실 벽 그림 자리 3 · 창밖 풍경 6 · 지닌 것 16. 출력 jobs-v4.json
import json
from mkjobs import COVE, STUDY, LOOK, DET
from mkjobs2 import flat, REF
from mkjobs3 import item

J = []
# ---- 3) 놀이의 옛 그림 → 애니 결 ----
J += [
    flat('flat-kitchen', 2, 'warm morning window light', 'A cozy storybook KITCHEN seen from the front as the backdrop of a cooking game: tiled wall, a big window with curtains, hanging copper pots and ladles, shelves of jars (blank labels), a wooden counter whose top line is at y 74%. The counter and the middle floor stay clear.', (10, 90, 25, 74), 74),
    flat('flat-market', 2, 'bright lively daylight', 'A cheerful open-air MARKET square seen from the front as a game backdrop: striped awnings of several stalls at the far back, hanging flags, crates of fruit at the far sides, cobblestones, blank wooden price boards. The middle foreground stays clear.', (10, 90, 25, 85), 82),
    flat('flat-machine-room', 3, 'bright industrial morning', 'A whimsical MACHINE ROOM seen from the front as a game backdrop: big colorful gears and pipes along the back wall, small valves and gauges (no numerals), steam puffs, a clear flat floor. The middle floor stays clear.', (10, 90, 25, 85), 82),
]
J += [
    item('prop-castle', 'A fairy-tale castle with several round towers, cone roofs, flags and a small gate, seen from the front, cream stone and teal roofs, glowing windows.', '3:2'),
    item('prop-castle-bridge', 'A short arched stone drawbridge with chains, seen from the side, horizontal.', '3:2'),
    item('prop-castle-moat', 'A horizontal band of castle moat water with gentle ripples and a couple of lily pads, seen from the front.', '3:2'),
    item('prop-steamtrain', 'A cheerful little steam locomotive with a round boiler, red wheels and a smoke puff, seen from the side, no number plates.', '3:2'),
    item('prop-traincar', 'A cozy passenger train carriage with big round windows and a wooden door, seen from the side, blank windows showing sky, no writing.', '3:2'),
    item('prop-letter', 'One sealed cream letter envelope with a red wax seal, tilted slightly, no writing.'),
    item('prop-letterbox', 'A round-topped red mailbox post with a small flag and a slot, standing on a short stand, no writing.'),
    item('prop-door-bird', 'A small cute round bluebird with spread wings flying, seen from the side.'),
    item('prop-door-butterfly', 'One large glowing butterfly with pink and gold wings, wings open, seen from above.'),
]
# ---- 4) 섬 2~6 가게 꾸밈 여섯씩 ----
SHOP = {
    2: ['a tidy tower of colorful toy building blocks', 'a small wooden counting frame (abacus) with round beads', 'a pencil cup with colored pencils', 'a paper lantern with a pastel pattern', 'a rolled blank scroll with a ribbon', 'a table lamp built from toy blocks'],
    3: ['a hanging set of glass wind chimes', 'a small music box with a crank', 'a glowing resonance stone shaped like a bell', 'a small round hand drum with colored ropes', 'a lamp that shows soft sound ripple rings', 'a pair of brass cymbal flowers on a stand'],
    4: ['a miniature striped market stall awning on a stand', 'a small crate of shiny fruit', 'a string of festival lanterns', 'a roll of patterned cloth on a wooden spool', 'a brass balance scale', 'a woven shopping basket with flowers'],
    5: ['a coil of rope with a wooden pulley', 'a tiny arched bridge model made of wood', 'a small toolbox with a hammer handle showing', 'a rolled blueprint tied with string (no drawings visible)', 'a decorative hanging gear wheel clock with no numerals', 'a stack of wooden planks tied with ribbon'],
    6: ['a small floating glowing book with sparkles', 'a crystal lamp glowing violet-gold', 'a brass moon-phase dial without numerals', 'a short stack of ornate books with blank spines', 'a little star-shaped globe on a stand', 'a velvet cushion with golden tassels'],
}
for n, L in SHOP.items():
    for k, t in enumerate(L, 1):
        J.append(item(f'shopdeco-i{n}-{k}', f'A ship-cabin decoration for island {n}, a shop collectible: {t}. Detail level tier {n}: ' + DET[n]))
# ---- 선실 벽 그림 자리 셋(배의 세 단계) ----
for s, t in {1: 'a plain small wall-picture spot: a pale wooden panel with a thin brass frame outline, blank inside', 2: 'a medium wall-picture spot: a pale painted panel with a carved wooden frame and a small brass lamp above, blank inside', 3: 'a grand wall-picture spot: a pale velvet panel with a golden carved frame and star ornaments, blank inside'}.items():
    J.append(item(f'prop-wallslot-{s}', f'A cabin wall-picture slot, stage {s}: {t}. Nothing drawn in the blank area, no text.', '3:2'))
# ---- 창밖 풍경(섬마다 한 장) ----
VIEW = {1: 'a small shell-shaped island with a paint-colored cliff', 2: 'an island with a tower of toy blocks and a study dome', 3: 'an island with a rainbow bridge and bell-shaped rocks', 4: 'an island with a lively harbor town and a windmill', 5: 'an island with great arch bridges and a clock tower', 6: 'an island with a starry castle and a glowing library dome'}
for n, t in VIEW.items():
    J.append({'id': f'flat-window-isl{n}', 'kind': 'flat', 'size': '16:10', 'refs': [COVE, STUDY], 'ref_note': REF,
              'text': f'Single complete opaque picture "flat-window-isl{n}", no characters: the view seen OUT of a ship cabin window across calm sea toward {t}, mid-distance, with sky and clouds; the horizon at y 55%. Amount of detail: {DET[n]}. ' + LOOK})
# ---- 5) 옷걸이: 지닌 것 · 지은 말(가정: 지닌 것 12 + 지은 말 소품 4) ----
CARRY = ['a red knitted hat', 'a long striped scarf', 'a small round satchel bag', 'a thick yellow pencil', 'a polka-dot umbrella', 'a small glowing lantern', 'a little picture book with a blank cover', 'a single bright flower', 'a bunch of balloons', 'a shiny brass key', 'a star-tipped magic wand', 'a small brass telescope',
         'a wooden flute', 'a folded treasure map with no writing', 'a big satin hair ribbon', 'round red-framed glasses']
for k, t in enumerate(CARRY, 1):
    J.append(item(f'carry-{k:02d}-' + t.split()[-1], f'A character\'s accessory for a wardrobe picker: {t}, shown alone, neat, front view.'))
json.dump(J, open('jobs-v4.json', 'w', encoding='utf8'), ensure_ascii=False, indent=1)
print('v4', len(J))

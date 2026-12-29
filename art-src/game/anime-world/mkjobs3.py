# art-src/game/anime-world/mkjobs3.py — 12-29 09:20 묶음: 선실 3 · 항구 가게 · 꾸밈 18 · 게시판 §112 에서 종이로 남은 소품과 방. 출력 jobs-v3.json (id 접두: flat- 는 한 장짜리, item-/prop-/deco- 는 투명 낱개)
import json
from mkjobs import COVE, STUDY, LOOK, DET, IT
from mkjobs2 import flat, REF

J = []
# ---- 한 장짜리 배경 ----
J += [
    flat('flat-cabin1', 1, 'warm soft lamp light, small round porthole showing the sea', 'INSIDE the small humble wooden sailing boat cabin (first ship stage): plain plank walls, a round porthole, THREE empty wooden wall shelves stacked in three tiers on the left half of the back wall (clearly empty, for display), a smooth plank floor.', (30, 90, 45, 92), 86),
    flat('flat-cabin2', 3, 'warm lantern light, two portholes showing a sunny sea', 'INSIDE the medium sailing ship cabin (second ship stage): richer wood paneling, two portholes, a hanging lantern, THREE tiers of empty display shelves along both side walls and the back wall (wider than before, all clearly empty), a smooth plank floor.', (25, 90, 45, 92), 86),
    flat('flat-cabin3', 6, 'warm golden lamp light and soft starlight through a big arched window of stars', 'INSIDE the grand star ship cabin (third ship stage): carved golden woodwork, a big arched star-window, glowing lamps, THREE tiers of empty ornate display shelves lining the whole back wall and both sides (the widest set, all clearly empty), a smooth polished plank floor.', (20, 90, 45, 92), 86),
    flat('flat-harbor-shop', 4, 'bright cheerful early evening', 'A harbor souvenir SHOP seen from the front: a wooden counter whose upper surface line is at y 72%, six empty display stands on the shelves behind it, striped awning, hanging lanterns, shells and ropes as decoration, blank price boards (no writing).', (10, 90, 25, 72), 72),
    flat('flat-back-kitchen', 2, 'warm morning window light', 'A calm kitchen backdrop to sit behind game elements: soft-focus cupboards, a window, hanging pots; the middle is plain and uncluttered.', (10, 90, 25, 85), 80),
    flat('flat-back-market', 2, 'bright lively daylight', 'A calm market backdrop to sit behind game elements: soft-focus striped awnings and crates at the far back, the middle plain and uncluttered.', (10, 90, 25, 85), 80),
    flat('flat-back-machine', 3, 'bright industrial morning', 'A calm machine-room backdrop to sit behind game elements: soft-focus pipes, gears and boxes at the far back, the middle plain and uncluttered.', (10, 90, 25, 85), 80),
    flat('flat-between-cloth', 2, 'soft warm light', 'A plain soft cloth backdrop between activities: a gently draped pastel cloth with fold shadows and sparkles, a small flower tuft at each lower corner, nothing in the middle.', (10, 90, 25, 90), 85),
    flat('flat-between-meadow', 2, 'bright sunny day', 'A meadow backdrop between activities: flat soft grass with tiny flowers, a few clouds and far hills, nothing in the middle.', (10, 90, 25, 90), 78),
    flat('flat-room-door', 2, 'warm daylight from a window', 'A bright simple INDOOR room for the words bed and door: a bed at the left, a door on the right wall, a window, a rug, plain pastel walls; the middle floor is empty.', (25, 75, 45, 92), 82),
]


def item(i, t, size='1:1'):
    j = IT(i, t); j['size'] = size
    j['text'] = j['text'] + ' ' + LOOK.replace('copy the way images 1 and 2 are painted, NOT their composition', 'consistent with the whole world')
    return j


# ---- 종이로 남은 소품 ----
ISL_ICON = ['a tiny conch-shell island', 'a tiny island with a tower of toy blocks', 'a tiny island with a rainbow xylophone bridge',
            'a tiny island with a windmill', 'a tiny island with a railway station and clock tower', 'a tiny island with a fairy-tale paper castle']
for n, t in enumerate(ISL_ICON, 1):
    J.append(item(f'prop-mapisl{n}', f'A sea-map island marker: {t}, seen slightly from above like a map pin, with a small grass base.'))
J += [
    item('prop-paperboat', 'A small folded paper boat, white-cream, floating, with a tiny sail, gentle shadow.'),
    item('prop-waves', 'A decorative strip of blue wave curls with white foam tips and sparkles, horizontal band.', '3:2'),
    item('prop-flag', 'A small triangular flag on a wooden pole planted in a little mound of earth, blank cloth (no writing), golden tip.'),
    item('prop-bridge', 'A small arched wooden plank bridge with rope rails, short, seen from the side.', '3:2'),
    item('prop-tree', 'One friendly leafy tree with a thick brown trunk and a round green crown, a few small flowers on it.'),
    item('prop-chair', 'A cozy small wooden chair with a cushion, seen from the front at a slight angle.'),
    item('prop-balloon', 'One shiny round red party balloon with a long thin string and a highlight.'),
    item('prop-raincloud', 'A fluffy gray-blue rain cloud with a few falling raindrops, soft rim light.'),
    item('prop-umbrella', 'An open round umbrella in red and cream panels with a wooden handle.'),
    item('prop-sailboat-a', 'A little harbor sailboat seen from the side, white sail, red hull, tiny flag.', '3:2'),
    item('prop-sailboat-b', 'A little harbor sailboat seen from the side, cream sail with a star shape, teal hull.', '3:2'),
    item('prop-sailboat-c', 'A little harbor sailboat seen from the side, striped yellow sail, navy hull.', '3:2'),
    item('prop-tower-brick', 'One glossy tower-building block: a chunky cream stone brick with golden edge, slightly beveled.'),
    item('prop-tower-roof', 'One conical tower roof piece in teal tiles with a small gold finial.'),
    item('prop-tower-window', 'One tower wall piece with a round arched window glowing warm, stone surround.'),
]
# ---- 선실 꾸밈 열여덟 ----
J += [
    item('deco-shelf-wood', 'A wall display shelf of warm wood with two brackets, empty.', '3:2'),
    item('deco-shelf-shell', 'A wall display shelf shaped with seashell carvings and pearl-white edge, empty.', '3:2'),
    item('deco-shelf-glass', 'A wall display shelf of glass-fronted cabinet style with a gold frame, empty.', '3:2'),
    item('deco-shelf-star', 'A wall display shelf of midnight blue wood with small inlaid gold stars, empty.', '3:2'),
    item('deco-rug-round', 'A round woven rug seen from above at an angle, cream with a teal border.', '3:2'),
    item('deco-rug-striped', 'A rectangular rug with warm red and cream stripes and tassels, seen at an angle.', '3:2'),
    item('deco-rug-wave', 'A rug patterned with blue wave curls, rounded rectangle, seen at an angle.', '3:2'),
    item('deco-rug-star', 'A deep-violet rug with golden star pattern and fringe, seen at an angle.', '3:2'),
    item('deco-lamp-lantern', 'A hanging brass ship lantern with a warm glowing flame.'),
    item('deco-lamp-shell', 'A table lamp whose shade is a glowing pink scallop shell on a small brass stand.'),
    item('deco-lamp-star', 'A hanging lamp shaped like a glowing golden star with a chain.'),
    item('deco-lamp-moon', 'A wall lamp shaped like a glowing crescent moon with a soft halo.'),
    item('deco-plant', 'A leafy green potted plant in a small clay pot with a tiny flower.'),
    item('deco-clock', 'A round wall clock with a wooden rim, tick dots only and no numerals.'),
    item('deco-curtain', 'A pair of tied-back pastel curtains with a gold rod, simple plain cloth.'),
    item('deco-porthole', 'A round brass porthole frame with sea-blue glass and a sunbeam glint.'),
    item('deco-frame', 'An empty ornate golden picture frame with a plain pale blank canvas (nothing drawn inside).'),
    item('deco-globe', 'A small desk globe on a wooden stand, painted only as colored continents shapes with no text.'),
]
json.dump(J, open('jobs-v3.json', 'w', encoding='utf8'), ensure_ascii=False, indent=1)
print('v3', len(J), sum(1 for j in J if j['id'].startswith('deco')))

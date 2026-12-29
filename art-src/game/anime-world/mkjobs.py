# art-src/game/anime-world/mkjobs.py — 일본 애니풍 배경 16곳 × 3겹(뒤·가운데·앞) + 아이템 + 화면 부품의 작업표 jobs-*.json 을 만든다
import json
BG = 'D:/workspace/projects/vocaflow/play-codex-out/anime/background.jpg'
COVE = 'D:/workspace/projects/vocaflow/play-codex-out/hero1-motion/bgcove.jpg'
STUDY = 'D:/workspace/projects/vocaflow/play-codex-out/hero1-motion/bgstudy.jpg'
# 12-29 06:50 결 기준: 모든 배경은 bgcove · bgstudy 를 참조로 받고 같은 그리는 결을 쓴다(주제 · 때는 섬마다 다르다)
LOOK = ('RENDERING LOOK (identical in every place of this world; copy the way images 1 and 2 are painted, NOT their composition): '
        'one thin soft plum-brown outline only on key objects, exactly three shading steps (light, base, shadow) plus a soft painterly glow, very saturated candy-bright color, '
        'a pink-violet-gold sky bias even at other times of day, big sculpted fluffy cumulus clouds with glowing sunlit rims, several long soft god-ray beams from one light source, '
        'glittering sparkle dots on water and glossy surfaces, lush flowers and leaves as framing. ')
DET = {1: 'THREE depth planes, about 4 small props, ONE light layer (sun glow only)',
       2: 'FOUR depth planes, about 8 small props, TWO light layers (sun glow, sparkles)',
       3: 'FOUR depth planes, about 12 small props, TWO light layers plus drifting sparkles',
       4: 'FIVE depth planes, about 18 small props, THREE light layers (sun glow, god rays, warm window or lamp light)',
       5: 'FIVE depth planes, about 24 small props, THREE light layers plus glowing lamps and window light',
       6: 'SIX depth planes, about 32 small props, FOUR light layers (sun or star glow, god rays, lamp light, magic particles)'}
LINE = 'D:/workspace/projects/vocaflow/play-codex-out/cast-anime/lineup.jpg'
TIER = {
    1: 'very simple, a few big readable shapes, soft and gentle, little detail',
    2: 'simple with a bit more detail: small props, some texture on stone and wood',
    3: 'moderate detail: layered rooftops, fences, hanging decorations, textured plants',
    4: 'rich detail: many small buildings and props, patterned roofs, flowers, ropes, lanterns, flags',
    5: 'very rich detail: intricate architecture, glowing lamps, windows with warm light, dense plants, ornaments',
    6: 'the most intricate and grand: ornate towers and arches, delicate filigree, glowing magical particles, layered terraces, dense luminous detail everywhere',
}
# (tier, palette/time, back extra, mid subject, front extra)
P = {
    'isl1': (1, 'warm golden-hour sunset, coral and lavender clouds, turquoise sea', 'a tiny far islet or two',
             'a small friendly grassy island with a big spiral conch-shell shaped rock arch as its landmark, yellow wildflowers, tidepools, a wide smooth pale sand beach',
             'a few big soft leaves and flower tufts at the bottom-left and bottom-right corners only'),
    'isl2': (2, 'bright clear morning, peach and sky-blue gradient, light cumulus clouds, aquamarine sea', 'a couple of far islets with wisps of mist',
             'a sunny island shore with a tower of colorful plain toy blocks (blank faces, absolutely no letters) as the landmark, blank wooden signposts, floating plain stone tablets, flower beds, a smooth sandy plaza',
             'toy-block pieces and grass tufts at the bottom corners only'),
    'isl3': (3, 'breezy bright midday, pale blue sky with feathery clouds drifting in curls, sparkling teal sea, light musical sparkles in the air', 'distant hills and small islets under curling wind-clouds',
             'an island with two green hills joined by a rainbow-colored xylophone-bar bridge (wooden bars of graded colors), wind chimes, bells hanging from trees, a smooth clearing at the foot',
             'wind chimes and reeds at the bottom corners only'),
    'isl4': (4, 'warm afternoon, honey-gold sky with orange-tinged clouds, deep turquoise sea', 'a far coastline of hills with tiny houses',
             'a cozy hill island village with an ivory windmill with terracotta roof as the landmark, blank pennant flags on strings, patterned rooftops, gardens, a winding stone path ending in an open cobblestone square',
             'garden flowers and a wooden fence post at the bottom corners only'),
    'isl5': (5, 'dusk, teal and tangerine gradient sky with long streaky clouds and first stars, calm deep-blue sea with warm lamp reflections', 'far lights of a distant harbor town',
             'an island with a charming small railway station (clock tower with no numerals, platform canopy, a little steam train waiting on curved tracks, bunting of blank flags) as the landmark, lit lamps and windows, an open flat platform area in the center foreground',
             'lamp posts, tall grass and rail sleepers at the bottom corners only'),
    'isl6': (6, 'magic-hour twilight, deep violet and rose sky filled with soft stars and aurora ribbons, glowing midnight-blue sea', 'faint floating islets with tiny lights and shooting stars',
             'a grand fairy-tale castle whose towers and roofs look like folded paper and open storybooks, glowing windows, banners with no writing, a bridge of stacked books, terraced gardens, an open smooth courtyard at the front',
             'glowing flowers, floating petals and ornate balustrade corners at the bottom corners only'),
    'ship1': (1, 'soft dawn, pale pink and gold sky, calm light-blue sea', 'a few far silhouettes of islands',
              'the deck and hull of a small humble wooden sailing boat seen from the side, one little sail on the far left, simple rope and barrel, a broad level open deck at center',
              'rope coils and a few water splashes at the bottom corners only'),
    'ship2': (3, 'bright midday, blue sky with white clouds, sparkling sea', 'a far island on the horizon',
              'a medium-size sailing ship seen from the side with a small cabin on the left, two masts with sails, lanterns, a wooden figurehead, a broad level open deck at center',
              'rope rails and waves at the bottom corners only'),
    'ship3': (6, 'glorious golden sunset with a sky full of colored clouds and sparkles', 'a distant archipelago',
              'a grand adventure ship seen from the side: carved hull with gold ornaments, glowing sails with star patterns, a lantern-lit library cabin on the left, banners without writing, a broad level open deck at center',
              'golden railings and sea spray at the bottom corners only'),
    'harbor': (4, 'bright early evening, apricot sky, calm turquoise harbor water', 'six far lighthouse silhouettes along the horizon, tiny, at different distances',
               'a lively harbor quay seen from the front: a wooden pier, stone quay with small colorful buildings, moored little boats, crates, lanterns, a broad open stone plaza at the center bottom',
               'mooring ropes, barrels and wave foam at the bottom corners only'),
}
LH = {
    1: 'a short, plain white-and-red striped lighthouse tower on a small grassy rock, its lamp room lit, a gentle beam of light',
    2: 'a lighthouse built of stacked colored blocks with a block-shaped lantern room, a beam of light',
    3: 'a slender lighthouse with a bell on its gallery and wind chimes, curved balcony, a beam of light',
    4: 'a stout lighthouse with a small windmill vane on the roof, blank pennant flags, a warm beam of light',
    5: 'a tall lighthouse with a clock (no numerals) and a railway-signal lantern, track rails along the cliff, a bright beam of light',
    6: 'the tallest, most ornate lighthouse like a crystal star tower with spiral stairs and an opening-storybook lantern room, a brilliant beam of light fanning through the sky',
}
LHP = {1: 'soft dawn', 2: 'bright morning', 3: 'blue midday', 4: 'golden afternoon', 5: 'teal dusk with first stars', 6: 'deep violet starry twilight'}


def layers(key, tier, pal, back_x, mid_s, front_x):
    t = TIER[tier]
    base = f'Parallax background layer set for the place "{key}". Time and light: {pal}. Detail level: {t}; amount of detail: {DET[tier]}. ' + LOOK
    ref = {'refs': [COVE, STUDY], 'ref_note': 'images 1 and 2 = the target painting look (outline weight, shading steps, saturation, god rays, cloud shapes)'}
    return [
        {'id': f'bg-{key}-back', 'kind': 'bg', 'size': '16:10', **ref,
         'text': base + f'BACK layer, opaque, nothing else: the sky and the sea (or far land) only, with brilliant light rays through the sky; far away: {back_x}. No main landmark, no foreground objects, no characters. Keep the lower middle open and calm.'},
        {'id': f'bg-{key}-mid', 'kind': 'bg', 'size': '16:10', 'transparent': True, **ref,
         'text': base + f'MIDDLE layer on a transparent background (no sky, no sea): {mid_s}. The landmark sits in the upper right two thirds; the ground reaches the bottom edge, and the center-bottom area (x 30%-70%, y 62%-100%) must be a broad, flat, uncluttered open space for a character to stand later. Rim light and cast light consistent with the palette.'},
        {'id': f'bg-{key}-front', 'kind': 'bg', 'size': '16:10', 'transparent': True, **ref,
         'text': base + f'FRONT layer on a transparent background: only close-up foreground framing elements, softly out of focus: {front_x}. Must NOT cover the center: the middle 50% of the width and the lower 40% of the height stay fully transparent. Everything else transparent.'},
    ]


jobs = []
for k, (tier, pal, bx, ms, fx) in P.items():
    jobs += layers(k, tier, pal, bx, ms, fx)
for n in range(1, 7):
    jobs += layers(f'lh{n}', n, f'{LHP[n]}, matching the island {n} mood', 'a far horizon and sea with light rays',
                   f'{LH[n]}, standing on a rocky cliff island with grass, stone steps leading to the door, the beam of light visible',
                   'distant rocks and sea grass at the bottom corners only')
json.dump(jobs, open('jobs-bg.json', 'w', encoding='utf8'), ensure_ascii=False, indent=1)
REDO5 = [j for j in jobs if j['id'].split('-')[1] in ('isl2', 'isl3', 'isl6', 'lh5', 'lh6')]
json.dump(REDO5, open('jobs-redo5.json', 'w', encoding='utf8'), ensure_ascii=False, indent=1)
json.dump([j for j in jobs if j['id'].split('-')[1] not in ('isl2', 'isl3', 'isl6', 'lh5', 'lh6')], open('jobs-redo-rest.json', 'w', encoding='utf8'), ensure_ascii=False, indent=1)


def IT(i, t):
    return {'id': i, 'kind': 'item', 'size': '1:1', 'transparent': True, 'refs': [LINE],
            'ref_note': 'image 1 = style of the characters (match the anime line weight and color richness; do not copy the characters)',
            'text': t + ' Centered, fully visible with clear margin, one object only, soft golden rim light, tiny sparkles allowed.'}


items = [
    IT('item-conch', 'Island One symbol: a magical spiral conch shell, ivory with golden rim, coral and turquoise inside, a faint glowing sound-wave swirl.'),
    IT('item-blocktower', 'Island Two symbol: a charming tower of stacked plain colorful wooden toy blocks (round, arch and square shapes, glossy, blank faces with NO letters or numbers), slightly leaning, tiny star sparkle on top.'),
    IT('item-xylophone', 'Island Three symbol: a short xylophone bridge arch of graded rainbow-colored wooden bars hung on golden ropes, with a small mallet and music-note sparkles (no written notation).'),
    IT('item-windmill', 'Island Four symbol: a small ivory windmill with terracotta roof and four golden timber blades, round blue window, wooden door, on a tiny grass mound.'),
    IT('item-station', 'Island Five symbol: a small railway station with a clock tower, platform canopy, a tiny steam train, a lit lamp; the clock has no numerals (just tick dots).'),
    IT('item-papercastle', 'Island Six symbol: a small fairy-tale castle whose towers and roofs look like folded paper and open storybooks, glowing windows, banners without writing, magical twinkles.'),
    IT('prop-book', 'A magical open storybook with golden corner guards and pages that glow softly, completely blank pages (no writing).'),
    IT('prop-bag', 'A rugged brown leather adventurer shoulder bag with a golden shell-shaped clasp and a stitched flap, slightly open, a leaf peeking out.'),
    IT('prop-map', 'A rolled and partly opened sea treasure map with simple colored island shapes and a dotted route, a compass rose drawn only as shapes, no text or letters.'),
    IT('prop-net', 'The magic dragonfly net: a long wooden handle with a golden shell ornament and a round net hoop with a glowing silvery fine mesh, soft sparkles around it.'),
    IT('prop-lantern', 'A small brass storm lantern with a glowing warm flame, a glass shell and tiny star charms.'),
    IT('prop-compass', 'A brass pocket compass with a turquoise gem on the lid, open, face with simple tick marks and a needle, no letters.'),
]
json.dump(items, open('jobs-items.json', 'w', encoding='utf8'), ensure_ascii=False, indent=1)

SLICE = (' Perfectly symmetric left-right and top-bottom, centered, filling about 80% of the width, no text, no icons inside. Straight, uniform edges: the four sides are plain constant-width rims with ornament ONLY in the four corners, '
         'and the whole inner area is one plain flat tone (no gradient, no pattern), so the piece can be cut into nine stretchable slices.')


def U(i, t):
    return {'id': i, 'kind': 'ui', 'size': '3:2', 'transparent': True, 'refs': [LINE],
            'ref_note': 'image 1 = style of the characters (anime line, rich cel color)', 'text': t + SLICE}


ui = [
    U('ui-button-primary', 'A game button base plate (wide rounded rectangle): glossy warm gold-orange enamel with a thin cream inner highlight line, darker amber rim, small sparkle on the top-left corner, soft drop shadow beneath it.'),
    U('ui-button-secondary', 'A game button base plate (wide rounded rectangle): glossy sea-teal enamel with a thin pale-aqua inner highlight line, deep teal rim, small sparkle on the top-left corner, soft drop shadow.'),
    U('ui-button-pressed', 'A pressed-in game button base plate (wide rounded rectangle): warm gold-orange enamel sunk slightly, darker flatter look, inner shadow along the top edge, shorter drop shadow.'),
    U('ui-panel-parchment', 'A dialogue and menu panel: cream parchment inner area (plain flat tone) framed by a golden rim with small shell-and-star ornaments at the four corners.'),
    U('ui-panel-night', 'A dark panel: deep navy-violet inner area (plain flat tone) framed by a thin silver-gold rim with tiny star ornaments at the four corners.'),
    U('ui-ribbon', 'A wide horizontal ribbon band: sea-blue silk with a gold edge line and little swallow-tail ends on both sides, plain flat center area.'),
    U('ui-bubble', 'A speech bubble base: a rounded rectangle in warm white with a thin warm-gray rim and a soft shadow, with a small pointed tail at the bottom-left; plain flat inner area.'),
]
json.dump(ui, open('jobs-ui.json', 'w', encoding='utf8'), ensure_ascii=False, indent=1)
print(len(jobs), len(items), len(ui))

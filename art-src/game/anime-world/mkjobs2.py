# art-src/game/anime-world/mkjobs2.py — 게시판 §110 의 「한 장짜리 배경」 목록 가운데 아직 없는 것의 작업표(jobs-flat.json · jobs-v2.json)
import json
from mkjobs import COVE, STUDY, LOOK, DET, REDO5

CARD = (' Keep the top center (x 34-66%, y 3-16%) a calm empty area and the bottom-right corner (x 88-98%, y 82-98%) calm and empty; '
        'everything important lies inside x 10%-90% because the sides are cropped on tablets.')
REF = 'images 1 and 2 = the target painting look (outline weight, shading steps, saturation, god rays, cloud shapes)'


def flat(i, tier, time, scene, free, ground):
    return {'id': i, 'kind': 'flat', 'size': '16:10', 'refs': [COVE, STUDY], 'ref_note': REF,
            'text': f'Single complete opaque background picture "{i}", no characters. Time and light: {time}. Amount of detail: {DET[tier]}. ' + LOOK + scene
            + f' The flat standing ground line is at about y {ground}% from the top. An EMPTY, flat, uncluttered open area for characters and cards must be kept at x {free[0]}%-{free[1]}%, y {free[2]}%-{free[3]}%: nothing stands there.' + CARD}


F = [
    flat('flat-home1', 1, 'soft golden morning', 'The HOME, first stage: an empty seaside clearing with a wide smooth pale sand and grass area, a turquoise sea on the left, a tiny wooden jetty post, a few flowers and shells, a far green hill behind, nothing built yet.', (12, 70, 45, 92), 84),
    flat('flat-home2', 2, 'bright warm late morning', 'The HOME, second stage: EXACTLY the same place and the same hill and sea horizon lines as the first stage, now with a small cozy cottage with a round door on the right and a stone path leading to it, a little garden fence, flower beds.', (12, 70, 45, 92), 84),
    flat('flat-home3', 3, 'golden afternoon', 'The HOME, third stage: EXACTLY the same place and the same hill and sea horizon lines as the first stage, now a small village: several cozy cottages on the slope, a cobbled path, hanging lanterns on strings, a little market stall, flower boxes, a lighthouse far away.', (12, 70, 45, 92), 84),
    flat('flat-home3-night', 3, 'starry night with a big soft moon, deep violet-blue sky, warm glowing windows and lanterns', 'The HOME, third stage at NIGHT: EXACTLY the same village, hill and sea lines as the day picture, windows and string lanterns glowing, fireflies, moonlight on the water.', (12, 70, 45, 92), 84),
]
GLOW = ['', 'warm magical glow', 'bright daylight through windows', 'resonant blue-violet glow', 'warm afternoon lantern light', 'warm lamp and wood light', 'deep violet starlight with golden lamps']
INSIDE = {
    1: 'a paint-grotto: a cave interior whose walls are streaked with glowing rainbow pigment, pools of colored paint, crystals, soft light from a hole in the ceiling, a smooth cave floor',
    2: 'a cozy study room with big wooden desks, shelves of books with blank spines, a round window, floating blank paper sheets, a smooth wooden floor; absolutely no readable letters',
    3: 'an echo valley inside a huge stone canyon bowl with resonant bell-shaped stones, hanging chimes, glowing sound-ripple rings, a smooth stone floor',
    4: 'a market street with striped awnings, blank wooden name boards, crates of fruit and fabric, hanging lanterns, cobblestones, houses on both sides',
    5: 'a bridge workshop with wooden beams, ropes, planks and pulleys, blueprints drawn only as plain shapes, half-built arch bridges, a smooth workshop floor',
    6: 'a starlight library with soaring bookshelves, a glass dome showing stars, floating glowing books, spiral stairs, warm reading lamps, a smooth rug floor',
}
for n, sc in INSIDE.items():
    F.append(flat(f'flat-isl{n}-in', n, GLOW[n], f'INSIDE view of island {n}: {sc}.', (15, 85, 40, 92), 86))
F += [
    flat('flat-meaning-field', 2, 'bright daytime', 'A wide sunny meadow with soft rolling hills, a few trees and flower patches at the sides, a clear sky with big clouds. The middle must be an open flat meadow.', (8, 92, 38, 92), 78),
    flat('flat-meaning-road', 2, 'bright daytime', 'A country road running left to right across the picture, gentle hills and fields on both sides, the scene continues seamlessly to the left and right edges so vehicles can pass horizontally; fence and trees only far in the distance.', (0, 100, 58, 92), 80),
    flat('flat-meaning-room', 2, 'warm indoor daylight from a window', 'A bright simple room: mostly plain pastel walls with a window and a rug, a small shelf, a bed corner at the far left; the walls are nearly empty.', (8, 92, 30, 92), 80),
    flat('flat-meaning-kitchen', 2, 'warm morning light through a window', 'A kitchen seen from the front with a big counter whose upper surface line is at y 72%; cupboards, hanging pots and a window behind it. The counter is clear for food to be placed on it.', (10, 90, 25, 72), 72),
    flat('flat-meaning-shop', 2, 'bright lively daylight', 'A shop seen from the front with a counter whose upper surface line is at y 72%; shelves and a striped awning behind it, blank price boards (no writing). The counter is clear.', (10, 90, 25, 72), 72),
    flat('flat-meaning-water', 2, 'bright sunny day', 'A sunny waterside: a lake or sea with the water line at y 58%, a sandy bank and reeds at the near edge, a gentle far shore. Open water so swimming and boats can be shown.', (5, 95, 50, 95), 58),
    flat('flat-machine-yard', 3, 'bright industrial morning', 'A whimsical machine yard (a toy-like factory): conveyor belts, gears, pipes and chutes at the top where items drop from above, a clear flat yard floor, big colorful machine boxes at the sides.', (30, 80, 20, 82), 82),
    flat('flat-harbor-night', 4, 'starry night, a soft moon, warm lantern glow, calm dark-teal water', 'A lively harbor quay at NIGHT seen from the front: a wooden pier and stone quay with small buildings, ten little boat slots on the water, lanterns glowing, crates.', (25, 95, 30, 72), 86),
    flat('flat-lighthouse-off', 3, 'dusk, deep blue-violet, first stars', 'A tall lighthouse on a rocky cliff at the right (x 70%-88%) with its lamp room DARK and unlit, calm sea on the left, a grassy clifftop clearing.', (10, 55, 45, 92), 84),
    flat('flat-lighthouse-on', 3, 'dusk, deep blue-violet, first stars', 'The same lighthouse at the right (x 70%-88%) on the same cliff, now with its lamp room brilliantly LIT and a wide golden beam fanning across the sky and sea, sparkling water.', (10, 55, 45, 92), 84),
    {'id': 'flat-sea-sky', 'kind': 'flat', 'size': '16:10', 'refs': [COVE, STUDY], 'ref_note': REF,
     'text': 'BACK layer, opaque: only the sky and the distant sea horizon (horizon line exactly at y 48%), glorious clouds and god rays, tiny far islets. Time and light: bright afternoon. ' + LOOK},
    {'id': 'flat-sea-water', 'kind': 'flat', 'size': '16:10', 'transparent': True, 'refs': [COVE, STUDY], 'ref_note': REF,
     'text': 'FRONT layer on a transparent background: only the water, from the horizon line at y 48% down to the bottom edge, with turquoise waves, foam, sparkles; the area above y 48% is fully transparent. An open calm water band at y 40%-90% for boats. Time and light: bright afternoon. ' + LOOK},
]
json.dump(F, open('jobs-flat.json', 'w', encoding='utf8'), ensure_ascii=False, indent=1)
json.dump(REDO5 + F, open('jobs-v2.json', 'w', encoding='utf8'), ensure_ascii=False, indent=1)
print('flat', len(F), 'v2', len(REDO5 + F))

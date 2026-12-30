# art-src/game/anime-world/mkjobs7.py — 12-30 07:30 묶음: ① 이야기 장면용 넓은 배경(섬마다 세 겹 · 가로 두 화면) ② 등대 안 여섯(승급 장면) ③ 여섯 섬이 색을 되찾은 바다(세 겹). 출력 jobs-v7.json
import json
from mkjobs import COVE, STUDY, LOOK, DET, P, LH, LHP
REF = 'images 1 and 2 = the target painting look (outline weight, shading steps, saturation, god rays, cloud shapes)'
ref = {'refs': [COVE, STUDY], 'ref_note': REF}
J = []
for k, (tier, pal, bx, ms, fx) in P.items():
    n = k[3:]
    base = f'Wide story-scene backdrop for island {n}, one of three parallax layers that scroll sideways across TWO screens. Time and light: {pal}. Amount of detail: {DET[tier]}. ' + LOOK
    J.append({'id': f'story-{k}-back', 'kind': 'bg', 'size': '2:1', **ref,
              'text': base + f'BACK layer, opaque, the sky and the sea (or far land) only, seamless across the whole width with soft light rays; far away: {bx}. No main landmark, no foreground, no characters. The lower middle stays calm and open.'})
    J.append({'id': f'story-{k}-mid', 'kind': 'bg', 'size': '2:1', 'transparent': True, **ref,
              'text': base + f'MIDDLE layer on a transparent background (no sky, no sea): the island scenery spread over the full two-screen width: {ms}. Put one landmark in the left screen and a second smaller scenic group in the right screen. The whole ground strip from y 58% to the bottom edge, across the entire width, is a broad flat uncluttered open ground where a character walks and stands (nothing tall stands on it).'})
    J.append({'id': f'story-{k}-front', 'kind': 'bg', 'size': '2:1', 'transparent': True, **ref,
              'text': base + f'FRONT layer on a transparent background: only low foreground decoration, softly out of focus: {fx}. The decoration must stay inside the bottom 20% of the height and at the extreme left and right edges only; everything above y 80% and the whole middle of the width is fully transparent so no face is ever covered.'})
for n in range(1, 7):
    J.append({'id': f'flat-lh{n}-inside', 'kind': 'flat', 'size': '16:10', **ref,
              'text': f'Single complete opaque picture, no characters: the INSIDE of the island {n} lighthouse, the place of a promotion ceremony. {LH[n].split(",")[0]} seen from inside: a round stone room with a spiral staircase along the wall, big arched windows with the sea and sky beyond, a great glowing lamp at the top center spilling soft light rays, shelves with blank-spined books and sea charts (no writing), a broad flat clear floor at y 70-100% with a rug where a character can stand. Time and mood: {LHP[n]}. Amount of detail: {DET[n]}. ' + LOOK})
base = 'The restored-colors sea: all six islands and their six lighthouses are fully colorful again after the story ended. ' + LOOK
J.append({'id': 'story-sea-all-back', 'kind': 'bg', 'size': '16:10', **ref,
          'text': base + 'BACK layer, opaque: a luminous sunrise-bright sky of rose, gold and violet with sculpted clouds and many god rays, and a calm sparkling sea of turquoise to violet; far haze at the horizon. No islands, no characters.'})
J.append({'id': 'story-sea-all-mid', 'kind': 'bg', 'size': '16:10', 'transparent': True, **ref,
          'text': base + 'MIDDLE layer on a transparent background (no sky, no sea): SIX different islands in a gentle arc from near-left to far-right, each with its own lighthouse beaming light, in order island 1 (small grassy sand island with a short red-and-white lighthouse), island 2 (toy-block tower island), island 3 (xylophone-bridge hills with a chime lighthouse), island 4 (windmill village island), island 5 (railway-station island with a clock lighthouse), island 6 (the grand storybook castle island with the crystal star lighthouse, the tallest, farthest). All six clearly visible in one screen, rich colors, everything lit and alive. Leave the bottom 25% fully transparent.'})
J.append({'id': 'story-sea-all-front', 'kind': 'bg', 'size': '16:10', 'transparent': True, **ref,
          'text': base + 'FRONT layer on a transparent background: only a few soft sparkling wave crests and drifting flower petals in the bottom 15% of the image and at the extreme corners. The rest fully transparent.'})
json.dump(J, open('jobs-v7.json', 'w', encoding='utf8'), ensure_ascii=False, indent=1)
print('v7', len(J))

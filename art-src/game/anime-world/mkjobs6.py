# art-src/game/anime-world/mkjobs6.py — 23:20 묶음: ① 섬 5·6 낱말 판 words-01..07 의 낱말 100(칸마다 한 장, 투명 1:1) ② 낱말 장면의 낱장(탈것·옷·먹을 것·악기·동물 + 외양간·개집·굴·그루터기·덤불). 출력 jobs-v6.json
import json
from mkjobs import LOOK
from mkjobs3 import item

S = json.load(open('D:/workspace/projects/vocaflow/play-raw/d3/words57.json', encoding='utf8'))
HINT = {  # 뜻이 갈리는 낱말만 그림으로 풀어 준다
    'fur': 'a patch of soft fluffy animal fur, tufted', 'wing': 'one large feathered bird wing, spread', 'cage': 'an empty golden bird cage with a door', 'lamb': 'a cute fluffy baby sheep (lamb)',
    'cinema': 'a small cinema building with a big screen sign shape (blank, no letters) and a popcorn bucket', 'museum': 'a grand museum building with columns and steps', 'dentist': 'a friendly dentist tool set: a big tooth with a toothbrush and a mirror',
    'triangle': 'one big colorful triangle shape with a gloss', 'calendar': 'a wall calendar page with a grid of blank day squares (no numerals)', 'menu': 'an open restaurant menu card with blank lines and small food pictures (no letters)', 'gate': 'a garden gate of wood and iron, closed',
    'sign': 'a roadside signpost with a blank arrow board (no letters)', 'toilet': 'a cute simple bathroom toilet seen from the front', 'laugh': 'a laughing round smiley face (no human face: a simple cartoon sun with a wide laughing mouth)', 'tool': 'a hammer and a wrench crossed',
    'shell': 'a pretty spiral seashell', 'station': 'a small railway station building with a platform', 'machine': 'a toy-like friendly machine with gears and a lever', 'throw': 'a ball flying through the air with motion arcs (no person)', 'block': 'one big colorful building block cube', 'ride': 'a child-size bicycle with a bell',
    'feed': 'a bowl of feed with a spoon beside a hungry bird', 'hide': 'a bunny hiding behind a bush with only its ears showing', 'plane': 'a small friendly propeller airplane', 'blow': 'a puff of wind blowing leaves, with a dandelion being blown', 'shake': 'a maraca shaking with motion lines', 'hole': 'a round hole in the ground with soil rim',
    'thin': 'a very thin tall stick next to a thick one, thin highlighted', 'thick': 'a very thick fat log next to a thin one, thick highlighted', 'dig': 'a shovel stuck in a pile of soil', 'rat': 'a cute gray rat sitting up', 'plant': 'a green sprout plant in a pot', 'target': 'an archery target with an arrow in the center',
    'pull': 'a rope being pulled tight with arrows showing pulling', 'mix': 'a mixing bowl with a spoon stirring colorful batter', 'wave': 'a curling blue sea wave with foam', 'roll': 'a round log rolling downhill with motion lines',
    'net': 'a butterfly net with a long handle', 'scale': 'a balance weighing scale with two pans', 'path': 'a winding garden path of stepping stones', 'branch': 'a tree branch with leaves', 'root': 'plant roots under the soil, cut-away', 'empty': 'an empty open box, clearly empty inside', 'lock': 'a golden padlock with a key', 'knock': 'a door with a hand-shaped brass knocker and impact marks',
    'slide': 'a playground slide', 'pour': 'a jug pouring blue water into a glass', 'raw': 'raw uncooked red meat cut next to a cooked one (just the raw piece, plain)', 'leader': 'a flag-bearing duckling leading a line of ducklings', 'shark': 'a cute friendly shark fin and body', 'thunder': 'a dark cloud with a thunderbolt and bang shapes',
    'mosquito': 'a small mosquito insect seen from the side', 'thief': 'a masked raccoon with a loot bag sneaking', 'noisy': 'many loud things: a drum, a horn and bang symbols', 'neighbour': 'two cozy houses next to each other with a shared fence', 'grumpy': 'a grumpy angry-faced round cartoon cat with crossed arms', 'chameleon': 'a colorful chameleon on a branch',
    'metre': 'a long wooden ruler measuring stick with blank tick marks (no numerals)', 'fibre': 'a bundle of colorful natural plant fibres and threads', 'colourful': 'a bright rainbow of paint blobs', 'healthy': 'a bowl of fresh vegetables and fruit with a heart shape', 'march': 'a line of toy soldiers marching with a drum', 'cave': 'a rocky cave entrance',
    'monster': 'a cute friendly green fuzzy monster with horns (not scary)', 'army': 'a line of toy soldiers with flags', 'kite': 'a diamond-shaped kite with a tail and string', 'thread': 'a spool of colorful thread with a needle', 'guava': 'a ripe guava fruit cut in half', 'fabric': 'folded rolls of patterned fabric cloth',
    'feast': 'a big table with a roast, fruits and cakes', 'soap': 'a bar of soap with bubbles', 'lizard': 'a green lizard on a rock', 'petal': 'one pink flower petal falling', 'peanut': 'peanuts in their shells', 'frighten': 'a cute startled bunny with wide eyes and exclamation marks', 'juicy': 'a juicy orange slice dripping with juice', 'sleepy': 'a sleepy cartoon bear yawning with ZZ shaped sparkles (no letters)',
    'laughter': 'musical laughing notes bursting from a happy cartoon cloud', 'parrot': 'a colorful parrot on a perch', 'donkey': 'a cute gray donkey', 'beam': 'a bright beam of sunlight shining through a window', 'cabbage': 'a big green cabbage', 'web': 'a spider web with dew drops and a tiny spider', 'lightning': 'a bright yellow lightning bolt in a stormy cloud', 'cattle': 'a cow and a calf, cattle',
    'worm': 'a pink earthworm wiggling in soil', 'chicks': 'three fluffy yellow baby chicks', 'seller': 'a market stall with a striped awning and goods, no person visible (an owl shopkeeper)', 'germ': 'a cute tiny germ microbe with a magnifying glass, green and spiky (not scary)',
    'brain': 'a pink brain with a lightbulb', 'pepper': 'a red bell pepper and a pepper mill', 'airport': 'a small airport terminal with a control tower and a plane', 'hotel': 'a tall cozy hotel building with a star and a bed sign shape', 'mushroom': 'a red mushroom with white dots', 'village': 'a small cluster of cottages in a village', 'cottage': 'a thatched cottage with a chimney', 'flag': 'a waving flag on a pole (blank, no emblem)', 'bench': 'a wooden park bench', 'rope': 'a coil of rope',
    'station': 'a small railway station building with a platform', 'station ': '',
}
J = []
for sheet, cells in sorted(S.items()):
    sn = sheet.split('words-')[1][:2]
    for c in cells:
        w = c['w']
        t = HINT.get(w, f'a clear picture of "{w}"')
        J.append(item(f'word-{sn}-{c["y"]*4+c["x"]:02d}-{w}', f'A vocabulary card picture for the English word "{w}": {t}. One single clear subject centered, easy for a child to recognize, no text, no human faces, no background scenery.'))
# ② 낱말 장면의 낱장 — 같은 이름 · 같은 종류. 크기는 쓰는 쪽(make-inked)이 맞춘다
THING = {
    'ride': {'van': 'a small delivery van', 'boat': 'a small sailboat', 'train': 'a cheerful train engine with one car', 'taxi': 'a yellow taxi car', 'truck': 'a big red truck', 'bike': 'a bicycle', 'bus': 'a big school bus'},
    'wear': {'medal': 'a gold medal on a ribbon', 'sock': 'a pair of striped socks', 'dress': 'a pretty party dress', 'helmet': 'a bicycle helmet', 'coat': 'a warm winter coat', 'jacket': 'a zip jacket', 'cap': 'a baseball cap', 'helmetOn': 'a bicycle helmet with chin strap fastened, seen from the front', 'belt': 'a leather belt with a buckle'},
    'meal': {'juice': 'a glass of orange juice with a straw', 'jam': 'a jar of strawberry jam with a spoon', 'soup': 'a steaming bowl of soup', 'salad': 'a bowl of fresh salad', 'glass': 'an empty drinking glass', 'bottle': 'a milk bottle'},
    'snack': {'banana': 'a banana', 'carrot': 'a carrot with leaves', 'apple': 'a red apple', 'pizza': 'a pizza slice', 'cookie': 'a chocolate chip cookie', 'candy': 'a wrapped swirl candy', 'hamburger': 'a hamburger', 'grape': 'a bunch of grapes', 'potato': 'a potato', 'doughnut': 'a glazed doughnut with sprinkles', 'meat': 'a piece of cooked meat on a bone'},
    'tune': {'bell': 'a golden hand bell', 'radio': 'a retro radio', 'guitar': 'an acoustic guitar', 'violin': 'a violin', 'drum': 'a snare drum with sticks', 'piano': 'a small upright piano', 'bow': 'a violin bow'},
    'beast': {'bee': 'a bee', 'duck': 'a duck', 'lion': 'a lion', 'fox': 'a fox', 'pig': 'a pig', 'puppy': 'a puppy', 'tiger': 'a tiger', 'rabbit': 'a rabbit', 'monkey': 'a monkey', 'elephant': 'an elephant', 'bat': 'a bat with spread wings'},
    'home': {'barn': 'a red barn', 'doghouse': 'a wooden doghouse', 'burrow': 'a round animal burrow hole in a mound', 'stump': 'a tree stump', 'bush': 'a leafy bush'},
}
for k, d in THING.items():
    for n, t in d.items():
        J.append(item(f'thing-{k}-{n}', f'A scene piece: {t}. Draw only this one object (animals as cute standing/side-view creatures, not scary), side or three-quarter view, fills the square canvas, no ground shadow plate, no text.'))
json.dump(J, open('jobs-v6.json', 'w', encoding='utf8'), ensure_ascii=False, indent=1)
print('v6', len(J), sum(1 for j in J if j['id'].startswith('word-')))

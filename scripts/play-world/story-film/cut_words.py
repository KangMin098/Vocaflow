# cut_words.py <public/kids> <조각 폴더> <쪽 그림 요청 json> — 섬 4~6 이야기 영상의 조각을 앱의 낱말 그림에서 모은다(쪽 그림이 아직 없다).
# 새로 그리는 것은 눈덩이 하나뿐이다. 글은 콘텐츠의 요청 파일에서 그대로 옮겨 plan-isl4-6.json 에 둔다. sec 는 녹음이 없어 낱말 수로 어림한 값이다(est).
import sys, os, json, re, numpy as np
from PIL import Image
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '../grow'))
PUB, OUT, REQ = sys.argv[1:4]; os.makedirs(OUT, exist_ok=True); HERE = os.path.dirname(os.path.abspath(__file__)); MO = f'{HERE}/../../../apps/web/src/components/kids/papercut/motion'
DIRS = ['papercut/words', 'media/word-island/pics', 'media/story-island/pics', 'media/sentence-island/pics', 'media/phonics-island/pics']
def find(w): return next(p for p in (f'{PUB}/{d}/{w}.webp' for d in DIRS) if os.path.exists(p))
def atlas(sheet, table, name): t = json.load(open(f'{MO}/{table}.json')); f = t['frames'][name]; return Image.open(f'{PUB}/papercut/{sheet}.webp').convert('RGBA').crop((f['x'], f['y'], f['x'] + f['w'], f['y'] + f['h']))
meta = json.load(open(f'{OUT}/meta.json')) if os.path.exists(f'{OUT}/meta.json') else {}
def save(n, im):
    a = np.array(im.convert('RGBA')); ys, xs = np.where(a[..., 3] > 24); im = Image.fromarray(a[ys.min():ys.max() + 1, xs.min():xs.max() + 1]); im.save(f'{OUT}/{n}.webp', quality=93); meta[n] = {**({'eyes': meta[n]['eyes']} if 'eyes' in meta.get(n, {}) else {}), 'size': list(im.size)}
KEEP = {'cat', 'dog', 'bear', 'bird', 'bag', 'book', 'cup', 'box', 'hat', 'fish', 'shoe', 'sun', 'milk', 'rice'} # 섬 1 영상에서 쪽 그림을 오린 것이 있으면 그것을 쓴다(눈을 깜박인다)
for w in 'cat dog bear bird bag book cup box hat fish shoe sun crayon deer alien gift cake jar squirrel picture rat mouse ghost balloon ant frog log stream hand boot shirt iron tank leaf rain seed tree rainbow fruit strawberry lemon melon tomato snake building milk rice'.split():
    if w in KEEP and w in meta: continue
    save(w, Image.open(find(w)))
save('apple', atlas('life/life-atlas', 'life/life-atlas', 'apple0')); save('juice', atlas('thing/meal-atlas', 'thing/meal-atlas', 'juice')); k = np.array(atlas('thing/wear-atlas', 'thing/wear-atlas', 'sock')).astype(float); k[..., :3] *= np.array([120, 178, 255]) / 255; save('sock', Image.fromarray(k.astype('uint8')))  # 글이 blue sock 이다
import stage_art as S; S.LEVEL = 3; p = S.Part(0, 0, 420, 400); t = np.linspace(0, 6.283, 60)[:-1]; p.lay(p.poly(np.c_[210 + 180 * np.cos(t) * (1 + .02 * np.sin(5 * t)), 200 + 178 * np.sin(t) * (1 + .02 * np.cos(7 * t))]), (236, 243, 252), 26, 0, round_=.1); save('snowball', Image.fromarray(p.out()))
# 물고기 어항: 낱말 그림 tank 는 쇠 물통이라 「a fish … in a nice tank」의 뜻과 어긋난다. 유리 상자와 물을 따로 그린다
import cairocffi as C
sf = C.ImageSurface(C.FORMAT_ARGB32, 900, 620); g = C.Context(sf); rr = lambda x, y, w, h, r: (g.new_path(), g.arc(x + w - r, y + r, r, -1.5708, 0), g.arc(x + w - r, y + h - r, r, 0, 1.5708), g.arc(x + r, y + h - r, r, 1.5708, 3.1416), g.arc(x + r, y + r, r, 3.1416, 4.7124), g.close_path())
rr(20, 20, 860, 560, 34); g.set_source_rgba(.86, .95, 1, .55); g.fill()
w = C.LinearGradient(0, 120, 0, 570); w.add_color_stop_rgba(0, .45, .80, .95, .72); w.add_color_stop_rgba(1, .20, .56, .82, .8); g.new_path(); g.move_to(34, 130)
for i in range(8): g.curve_to(34 + 104 * i + 35, 112 if i % 2 else 148, 34 + 104 * i + 69, 112 if i % 2 else 148, 34 + 104 * (i + 1), 130)
g.line_to(866, 566); g.line_to(34, 566); g.close_path(); g.set_source(w); g.fill()
for x, y, r, c in [(60 + 44 * i, 548 + 7 * (i % 3), 26 + 5 * (i % 2), (.93, .80, .58) if i % 3 else (.85, .68, .45)) for i in range(19)]: g.arc(x, y, r, 0, 6.2832); g.set_source_rgb(*c); g.fill()
for x, h in ((110, 250), (150, 180), (780, 280), (740, 190)): g.set_line_width(20); g.set_line_cap(C.LINE_CAP_ROUND); g.set_source_rgb(.22, .58, .32); g.move_to(x, 530); g.curve_to(x - 34, 530 - h * .35, x + 34, 530 - h * .65, x, 530 - h); g.stroke()
rr(20, 20, 860, 560, 34); g.set_line_width(24); g.set_source_rgba(.95, .98, 1, .96); g.stroke(); rr(8, 566, 884, 46, 18); g.set_source_rgb(.30, .42, .62); g.fill()
g.set_line_width(18); g.set_source_rgba(1, 1, 1, .5); g.move_to(70, 90); g.line_to(70, 330); g.stroke()
a = np.frombuffer(bytes(sf.get_data()), 'uint8').reshape(620, 900, 4).astype(float); al = np.maximum(a[..., 3:], 1); save('aquarium', Image.fromarray(np.dstack([np.clip(a[..., 2::-1] * 255 / al, 0, 255), a[..., 3]]).astype('uint8')))
json.dump(meta, open(f'{OUT}/meta.json', 'w'))
req = {s['unit']: s for s in json.load(open(REQ))['stories']}; plan = {}
for u in ('i4-l16-u1', 'i4-l18-u2', 'i5-l22-u3', 'i5-l24-u3', 'i6-l29-u2', 'i6-l28-u2'):
    s = req[u]; plan[u] = {'story': s['story_id'], 'book': s['book_id'], 'title': s['title'], 'est': True, 'sentences': [{'t': q['text'], 'sec': round(.55 + .33 * len(q['text'].split()) + .25 * (len(re.findall(r'[.!?]', q['text'])) - 1), 2)} for q in s['page_list']]}
json.dump(plan, open(f'{HERE}/plan-isl4-6.json', 'w'), ensure_ascii=False, indent=1); print({k: round(sum(q['sec'] for q in v['sentences']), 1) for k, v in plan.items()})

# scripts/play/open-books/reviews/r58-isl36-pages/mk.py — 58차: 섬 6(주인공 Ren · story-isl6) 30편 · 섬 3 뒤 절반(story-isl3b) 10편의 새 쪽 그림을
#   쪽마다 그림 판정(art-src/.../judge — 만들지 않은 Codex 모델) 결과와 함께 pages.json 으로 모은다. D: 에는 webp 를 쓰지 않는다(scratch).
#   섬 6: 저장소 webp(1536x1024 · manifest.json 의 webp_sha256 과 대조) 그대로 · 판정은 그 편의 마지막 시도(t 최대 — 접촉 시트에 그때의 모든 쪽).
#   섬 3: pN.png → webp quality 82 · 1536x1024(r57 mk.py · deliver.py 와 같은 규칙) · 판정은 마지막 시도.
#         단 판정 접촉 시트의 1쪽은 ref/<id>.p1.png(D1 기준 쪽)였다 — 폴더의 새 p1.png 와 sha 가 다르면 그 1쪽은 「판정 없음」.
#   파일 커밋 시각이 마지막 판정 커밋보다 늦으면 그 쪽도 「판정 없음」(판정 뒤 다시 그린 쪽).
# 실행: python -X utf8 mk.py <scratch 폴더>   → <이 폴더>/pages.json · <scratch>/webp/<id>/<sha>.webp
import cv2, json, os, glob, hashlib, re, subprocess, sys, numpy as np
ROOT = 'D:/workspace/projects/vocaflow/worktrees/Vocaflow-play-integration'
ART = f'{ROOT}/art-src/game'
OUT = os.path.dirname(os.path.abspath(__file__))
SCR = sys.argv[1]
sha = lambda b: hashlib.sha256(b).hexdigest()
num = lambda f, pat: int(re.search(pat, os.path.basename(f)).group(1))

def ctime(p):
    o = subprocess.run(['git', '-C', ROOT, 'log', '-1', '--format=%ct', '--', os.path.relpath(p, ROOT).replace('\\', '/')], capture_output=True, text=True).stdout.strip()
    return int(o) if o else None

def last_judge(folder, short):
    tries = sorted(glob.glob(f'{folder}/judge/{short}.t*.json'), key=lambda f: num(f, r'\.t(\d+)\.json$'))
    tries = [t for t in tries if not t.endswith('.raw.txt')]
    if not tries: return None, {}, None
    j = json.load(open(tries[-1], encoding='utf8'))
    return os.path.basename(tries[-1]), {c['n']: c for c in (j.get('cells') or [])}, (j.get('model'), ctime(tries[-1]))

def verdict(cells, n, jinfo, file_ct, extra_block=None):
    if extra_block: return {'pass': False, 'why': extra_block}
    c = cells.get(n)
    if not c: return {'pass': False, 'why': '판정 칸 없음'}
    if file_ct and jinfo[1] and file_ct > jinfo[1] + 60: return {'pass': False, 'why': '판정 뒤 다시 커밋된 쪽'}
    return {'pass': c.get('pass') is True, 'why': c.get('fix') or ''}

man = {}
# 섬 6
req = json.load(open(f'{ROOT}/docs/vocaflow-2.0/PLAY_PAGE_ART_REQUEST_ISL2-6.json', encoding='utf8'))
texts6 = {'unit-fit6-' + s['unit']: {p['page']: p['text'] for p in s['page_list']} for s in req['stories'] if s['island'] == 6}
H6 = f'{ART}/story-isl6'; m6 = json.load(open(f'{H6}/manifest.json', encoding='utf8'))
for d in sorted(glob.glob(f'{H6}/unit-fit6-*')):
    sid = os.path.basename(d); short = sid[len('unit-fit6-'):]
    jf, cells, jinfo = last_judge(H6, short)
    rows = []
    for f in sorted(glob.glob(f'{d}/p*.webp'), key=lambda f: num(f, r'p(\d+)\.webp$')):
        n = num(f, r'p(\d+)\.webp$'); b = open(f, 'rb').read(); h = sha(b); mk = m6.get(f'{sid}/p{n}', {})
        block = None if mk.get('webp_sha256') == h else 'manifest webp sha 다름'
        im = cv2.imdecode(np.frombuffer(b, np.uint8), cv2.IMREAD_COLOR)
        if im is None or im.shape[:2] != (1024, 1536): block = block or f'크기 {None if im is None else im.shape[:2]}'
        rows.append({'page': n, 'text': texts6[sid][n], 'webp': f.replace('\\', '/'), 'webp_sha256': h, 'bytes': len(b), 'png_sha256': mk.get('png_sha256'),
                     'source': 'art-src/game/story-isl6 (hero Ren)', 'judge': {'file': jf, 'model': jinfo[0] if jinfo else None, **verdict(cells, n, jinfo or (None, None), ctime(f), block)}})
    man[sid] = rows; print(sid, len(rows), sum(r['judge']['pass'] for r in rows))
# 섬 3 뒤 절반
H3 = f'{ART}/story-isl3b'
sys.path.insert(0, H3)
from stories import load  # noqa: E402
texts3 = {k: {p['n']: p['text'] for p in v['pages']} for k, v in load().items()}
for d in sorted(glob.glob(f'{H3}/unit-fit3-i3-*')):
    sid = os.path.basename(d); short = sid[len('unit-fit3-i3-'):]
    jf, cells, jinfo = last_judge(H3, short)
    ref = f'{H3}/ref/{short}.p1.png'; ref_sha = sha(open(ref, 'rb').read()) if os.path.exists(ref) else None
    os.makedirs(f'{SCR}/webp/{sid}', exist_ok=True)
    rows = []
    for f in sorted([f for f in glob.glob(f'{d}/p*.png') if re.match(r'p\d+\.png$', os.path.basename(f))], key=lambda f: num(f, r'p(\d+)\.png$')):
        n = num(f, r'p(\d+)\.png$'); png = open(f, 'rb').read()
        im = cv2.imdecode(np.frombuffer(png, np.uint8), cv2.IMREAD_COLOR)
        if im.shape[:2] != (1024, 1536): im = cv2.resize(im, (1536, 1024), interpolation=cv2.INTER_AREA)
        ok, buf = cv2.imencode('.webp', im, [cv2.IMWRITE_WEBP_QUALITY, 82]); assert ok
        b = buf.tobytes(); h = sha(b); wp = f'{SCR}/webp/{sid}/{h}.webp'
        if not os.path.exists(wp): open(wp, 'wb').write(b)
        block = '판정 접촉 시트의 1쪽은 ref/ 의 D1 기준 쪽 — 이 새 1쪽은 판정 안 됨' if n == 1 and sha(png) != ref_sha else None
        rows.append({'page': n, 'text': texts3[sid][n], 'webp': wp.replace('\\', '/'), 'webp_sha256': h, 'bytes': len(b), 'png_sha256': sha(png),
                     'source': 'art-src/game/story-isl3b (hero Pip)', 'judge': {'file': jf, 'model': jinfo[0] if jinfo else None, **verdict(cells, n, jinfo or (None, None), ctime(f), block)}})
    man[sid] = rows; print(sid, len(rows), sum(r['judge']['pass'] for r in rows))
json.dump(man, open(f'{OUT}/pages.json', 'w', encoding='utf8'), ensure_ascii=False, indent=1)
print('stories', len(man), 'pages', sum(len(v) for v in man.values()), 'judge pass', sum(r['judge']['pass'] for v in man.values() for r in v))

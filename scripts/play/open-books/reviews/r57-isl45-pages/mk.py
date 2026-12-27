# pages57/mk.py — 섬 4·5 최종 쪽(pN.png, .r1 제외)을 webp(quality 82 · 1536x1024 · deliver.py 와 같은 규칙)로 바꾸고 검수용 장표를 만든다. D: 에는 쓰지 않는다.
import cv2, json, os, glob, hashlib, re, textwrap, numpy as np
SRC = 'D:/workspace/projects/vocaflow/worktrees/Vocaflow-play-integration/art-src/game/story-isl45'
OUT = os.path.dirname(os.path.abspath(__file__))
texts = json.load(open(f'{SRC}/texts.json', encoding='utf8'))
ids = [l.strip() for l in open(f'{SRC}/ids.txt', encoding='utf8') if l.strip()]
fixes = json.load(open(f'{SRC}/fixes.json', encoding='utf8'))
man = {}
os.makedirs(f'{OUT}/sheets', exist_ok=True)
for sid in ids:
    pages = texts[sid]
    files = {int(re.match(r'p(\d+)\.png$', os.path.basename(f)).group(1)): f for f in glob.glob(f'{SRC}/{sid}/p*.png') if re.match(r'p\d+\.png$', os.path.basename(f))}
    assert sorted(files) == [p[0] for p in pages], (sid, sorted(files), len(pages))
    for n in fixes.get(sid, {}): assert os.path.exists(f'{SRC}/{sid}/p{n}.r1.png'), (sid, n)
    os.makedirs(f'{OUT}/webp/{sid}', exist_ok=True)
    rows, thumbs = [], []
    for n, text, words in pages:
        png = open(files[n], 'rb').read()
        im = cv2.imdecode(np.frombuffer(png, np.uint8), cv2.IMREAD_COLOR)
        if im.shape[:2] != (1024, 1536): im = cv2.resize(im, (1536, 1024), interpolation=cv2.INTER_AREA)
        ok, buf = cv2.imencode('.webp', im, [cv2.IMWRITE_WEBP_QUALITY, 82]); assert ok
        b = buf.tobytes(); h = hashlib.sha256(b).hexdigest()
        wp = f'{OUT}/webp/{sid}/{h}.webp'
        if not os.path.exists(wp): open(wp, 'wb').write(b)
        rows.append({'page': n, 'text': text, 'words': words, 'webp': wp, 'webp_sha256': h, 'bytes': len(b), 'png_sha256': hashlib.sha256(png).hexdigest(), 'fixed': str(n) in fixes.get(sid, {})})
        t = cv2.resize(im, (480, 320), interpolation=cv2.INTER_AREA)
        cap = np.full((70, 480, 3), 255, np.uint8)
        for i, line in enumerate(textwrap.wrap(f'p{n}: {text}', 52)[:3]):
            cv2.putText(cap, line, (6, 20 + i * 22), cv2.FONT_HERSHEY_SIMPLEX, 0.5, (0, 0, 0), 1, cv2.LINE_AA)
        thumbs.append(np.vstack([t, cap]))
    while len(thumbs) % 3: thumbs.append(np.full_like(thumbs[0], 230))
    grid = np.vstack([np.hstack(thumbs[i:i + 3]) for i in range(0, len(thumbs), 3)])
    cv2.imwrite(f'{OUT}/sheets/{sid}.jpg', grid, [cv2.IMWRITE_JPEG_QUALITY, 82])
    man[sid] = rows
    print(sid, len(rows))
json.dump(man, open(f'{OUT}/pages.json', 'w', encoding='utf8'), ensure_ascii=False, indent=1)
print('stories', len(man), 'pages', sum(len(v) for v in man.values()), 'bytes', sum(r['bytes'] for v in man.values() for r in v))

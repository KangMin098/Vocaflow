# scripts/play/open-books/reviews/r58-isl36-pages/sheets.py — review-input.json(swap-isl36.mts 계획이 씀)으로 검수 장표를 만든다.
#   편마다 바뀐 뒤 책 그대로(새 쪽 NEW · 옛 쪽 OLD) 3열 장표 + 질문(보기 쪽 · 정답 쪽). 옛 쪽은 공개 Storage 주소에서 읽기만. 쓰기는 <scratch>/sheets 만.
# 실행: python -X utf8 sheets.py <scratch 폴더>
import cv2, json, os, sys, textwrap, urllib.request, hashlib, numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); SCR = sys.argv[1]
os.makedirs(f'{SCR}/sheets', exist_ok=True); os.makedirs(f'{SCR}/old', exist_ok=True)
W, Hh = 480, 320
def old(url):
    p = f'{SCR}/old/{hashlib.sha256(url.encode()).hexdigest()[:20]}.webp'
    if not os.path.exists(p): open(p, 'wb').write(urllib.request.urlopen(url, timeout=60).read())
    return p
for s in json.load(open(f'{HERE}/review-input.json', encoding='utf8')):
    thumbs = []
    for p in s['pages']:
        f = p['file'] if p['new'] else old(p['url'])
        im = cv2.imdecode(np.fromfile(f, np.uint8), cv2.IMREAD_COLOR)
        t = cv2.resize(im, (W, Hh), interpolation=cv2.INTER_AREA)
        cap = np.full((74, W, 3), 255, np.uint8)
        tag = f"p{p['page']} {'NEW ' + p['sha256'][:8] if p['new'] else 'OLD (kept)'}: {p['text']}"
        for i, line in enumerate(textwrap.wrap(tag, 54)[:3]):
            cv2.putText(cap, line, (6, 20 + i * 22), cv2.FONT_HERSHEY_SIMPLEX, 0.48, (0, 0, 160) if p['new'] else (90, 90, 90), 1, cv2.LINE_AA)
        thumbs.append(np.vstack([t, cap]))
    while len(thumbs) % 3: thumbs.append(np.full_like(thumbs[0], 230))
    grid = np.vstack([np.hstack(thumbs[i:i + 3]) for i in range(0, len(thumbs), 3)])
    qs = []
    for q in s['questions']:
        ch = [c + 1 for c in q['choices']]
        qs.append(f"Q choices pages {ch} answer page {ch[q['answer']]}")
    bar = np.full((34 * max(1, len(qs)), grid.shape[1], 3), 255, np.uint8)
    for i, line in enumerate(qs): cv2.putText(bar, line, (8, 24 + i * 34), cv2.FONT_HERSHEY_SIMPLEX, 0.7, (0, 0, 0), 2, cv2.LINE_AA)
    cv2.imwrite(f"{SCR}/sheets/{s['id']}.jpg", np.vstack([grid, bar]), [cv2.IMWRITE_JPEG_QUALITY, 80])
    print(s['id'], len(s['pages']), sum(p['new'] for p in s['pages']))

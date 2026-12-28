# art-src/game/story-isl1b/mkfix4.py — 새 판에서 빠진 31쪽: 마지막 판정의 고침 문장을 모아 fixes-r4.json 을 만든다
import json,glob,os,re
miss="animal-homes/p5 animal-sounds/p6 animal-sounds/p7 body-friends/p1 body-friends/p2 body-friends/p3 body-friends/p4 body-friends/p5 body-friends/p6 body-friends/p7 color-room/p7 family-trip/p4 family-trip/p6 family-trip/p7 feelings/p4 feelings/p6 first-picnic/p6 garden-trip/p3 garden-trip/p6 island-review/p3 look-listen/p3 look-listen/p4 look-listen/p5 look-listen/p6 look-listen/p7 move-together/p6 opposite-play/p2 outside-review/p1 sky-things/p8 warm-cold/p2 warm-cold/p6".split()
out={}
for k in miss:
    s,p=k.split('/'); n=int(p[1:]); best=None
    for f in glob.glob(f'judge/{s}.t*.json'):
        t=int(re.search(r'\.t(\d+)\.json',f).group(1))
        try: c=json.load(open(f,encoding='utf8'))['cells'] or []
        except Exception: continue
        for x in c:
            if x['n']==n and (best is None or t>best[0]): best=(t,x)
    fx=(best[1].get('fix') or '').strip() if best else ''
    out.setdefault(s,{})[str(n)]=(fx+' ' if fx else '')+'Keep exactly the same stage and palette as page 1; Pip wears the green striped beanie, yellow vest and navy shorts, all clearly visible (shorts included). Paint exactly what the sentence says.'
    print(k,best[0] if best else None,fx[:90])
json.dump(out,open('fixes-r4.json','w',encoding='utf8'),ensure_ascii=False,indent=1)

# art-src/game/words-isl3/make-binding.py — 섬 3 빈 칸 낱말 그림 → reviewed-phonics-pictures-r58.generated.json (구현 가지가 합친다)
# 사용: python make-binding.py  (r58-scenes.txt 의 낱말 + know)  · 그림은 media/phonics-island/reviewed-r58/<낱말>.webp 로 복사
import json,os,shutil,sys
sys.stdout.reconfigure(encoding='utf8')
ROOT='../../../'
audit=json.load(open('../stage/phonics-cell-audit-r31.json',encoding='utf8'))
orig={r['word']:r['picture'] for r in audit['rows']}
b=json.load(open('../../../../Vocaflow-play-integration/scripts/kids/phonics-island/phonics-island-release.bundle.json',encoding='utf8'))
ko={}
def walk(x):
    if isinstance(x,dict):
        if isinstance(x.get('word'),str) and isinstance(x.get('ko'),str): ko.setdefault(x['word'],[])
        if isinstance(x.get('word'),str) and isinstance(x.get('ko'),str) and x['ko'] not in ko[x['word']]: ko[x['word']].append(x['ko'])
        for v in x.values(): walk(v)
    elif isinstance(x,list):
        for v in x: walk(v)
walk(b)
words=[l.split('|')[0] for l in open('r58-scenes.txt',encoding='utf8') if '|' in l]+['know']
SKIP={'believe','money'}  # 두 번째 탈락(다른 모델 판정) — PLAY_LATER
words=[w for w in words if w not in SKIP]
out=[];dst=ROOT+'apps/web/public/kids/media/phonics-island/reviewed-r58';os.makedirs(dst,exist_ok=True)
for w in words:
    src=ROOT+f'apps/web/public/kids/papercut/phonics-island/pics/{w}.webp'
    if not os.path.exists(src) or w not in orig or not ko.get(w): print('skip',w,os.path.exists(src),w in orig,bool(ko.get(w))); continue
    shutil.copyfile(src,f'{dst}/{w}.webp')
    out.append({'word':w,'meanings':ko[w],'original':orig[w],'picture':{'src':f'/kids/media/phonics-island/reviewed-r58/{w}.webp','x':0,'y':0,'columns':1,'rows':1}})
json.dump(out,open('reviewed-phonics-pictures-r58.generated.json','w',encoding='utf8'),ensure_ascii=False,indent=2)
print(len(out))

# art-src/game/story-own-s4/mkfix_r2.py — 두 번 탈락 중 「글과 다름」(matches_text) 쪽만 fixes-r2.json 으로 모은다(취향·cast_ok 만인 쪽·검사표에 안 보인 쪽은 둔다)
import json
skip={'own4-c-2:16','own4-d-2:2'}; out={}
for l in open('stillfail.txt').read().split():
    if l in skip: continue
    b,n=l.rsplit(':',1)
    for x in json.load(open(f'judge/{b}.t2.json',encoding='utf8'))['cells'] or []:
        if x['n']==int(n) and x.get('matches_text') is False:
            out.setdefault(b,{})[n]=(x.get('fix') or '').strip()+' Every person, animal and object named in the sentence must be clearly visible in this picture; keep the stage, palette and cast designs of page 1.'
json.dump(out,open('fixes-r2.json','w',encoding='utf8'),ensure_ascii=False,indent=1)
print(sum(len(v) for v in out.values()),list(out))

# art-src/game/covers-56/mk.py — 홈 표지 40권 가운데 섬 5·6 과 열린 바다(새 책 단계 4 열둘) 몫의 「표지 = 첫 장면 그림 쪽」 대응표를 만든다(covers.json).
# 새로 그리지 않고 이미 있는 1쪽 그림을 가리킨다: 섬 6 = world-b story-isl6 p1(webp) · 섬 5 = D1 story-isl45 p1(읽기만, 그 폴더) · 열린 바다 = story-own-s4 p1(webp).
import json,os
W='D:/workspace/projects/vocaflow/worktrees/'
c=json.load(open(W+'Vocaflow-play-method-admin/docs/vocaflow-2.0/PLAY_HOME_COVER_R36.json',encoding='utf8'))['items']
out=[]
for x in c:
    if x['island'] not in (5,6) or x.get('first_scene_page') is not None: continue
    s=x['story']
    if x['island']==6: p=f'art-src/game/story-isl6/{s}/p1.webp'; own='D3 world-b'; ok=os.path.exists(W+'Vocaflow-play-world-b/'+p)
    else: p=f'art-src/game/story-isl45/{s}/p1.png'; own='D1 papercut(읽기만)'; ok=os.path.exists(W+'Vocaflow-play-papercut/'+p)
    out.append({'island':x['island'],'story':s,'book':x['book'],'cover':p,'branch':own,'exists':ok})
d=json.load(open(W+'Vocaflow-play-world-b/art-src/game/story-own-s4/request.json',encoding='utf8'))['books']
for b in d:
    if b['id'].startswith('own4'):
        p=f"art-src/game/story-own-s4/{b['id']}/p1.webp"; out.append({'island':'open-sea','story':b['id'],'title':b['title'],'cover':p,'branch':'D3 world-b','exists':os.path.exists(W+'Vocaflow-play-world-b/'+p)})
json.dump({'rule':'표지 = 그 책의 첫 장면 그림 쪽(글자 없음) — 새로 그리지 않고 1쪽 그림을 가리킨다','items':out},open(os.path.dirname(os.path.abspath(__file__))+'/covers.json','w',encoding='utf8'),ensure_ascii=False,indent=1)
print(len(out),sum(1 for o in out if o['exists']),'exist')

# art-src/game/story-anime-b/oldlook.py <lane> <lanes> — 섬 4~6 쪽 가운데 다시 그리지 않은 쪽(redraw=only_if_friend_drawn · 배경 확인/카메오) 99장이 옛 종이 결인지 여섯 장씩 접촉표로 묻는다. 결과 oldlook/<n>.json
import json,os,re,subprocess,sys
from PIL import Image,ImageDraw
H=os.path.dirname(os.path.abspath(__file__)); lane=int(sys.argv[1]); lanes=int(sys.argv[2])
REQ='D:/workspace/projects/vocaflow/worktrees/Vocaflow-play-method-admin/docs/vocaflow-2.0/PLAY_WORD_FRIENDS_PAGE_REDRAW.json'
ANIME=os.path.abspath(f'{H}/../../../apps/web/public/kids/papercut/story-anime')
OLD='D:/workspace/projects/vocaflow/worktrees/Vocaflow-play-papercut/apps/web/public/kids/papercut/story'
RAW='D:/workspace/projects/vocaflow/play-raw/d3/judge-sheets'; os.makedirs(f'{H}/oldlook',exist_ok=True); os.makedirs(RAW,exist_ok=True)
rows=[x for x in json.load(open(REQ,encoding='utf8'))['rows'] if x['island'] in (4,5,6) and x['redraw']!='yes']
rows.sort(key=lambda x:(x['island'],x['source_id'],x['page']))
def src(x):
    sid=x['source_id']; p=f'{ANIME}/{sid}/p{x["page"]}.webp'
    if os.path.exists(p): return p
    return f'{OLD}/unit-fit{sid[len("own-unitfit"):]}/p{x["page"]}.webp'
rows=[x for x in rows if os.path.exists(src(x))]; T=(512,341); json.dump([[x['source_id'],x['page']] for x in rows],open(f'{H}/oldlook/rows.json','w'))
for s in range(0,len(rows),6):
    k=s//6
    if k%lanes!=lane: continue
    out=f'{H}/oldlook/{k}.json'
    if os.path.exists(out) and os.path.getsize(out)>20: continue
    ch=rows[s:s+6]; im=Image.new('RGB',(T[0]*3,T[1]*((len(ch)+2)//3)),'white'); d=ImageDraw.Draw(im)
    for i,x in enumerate(ch):
        px=(i%3)*T[0]; py=(i//3)*T[1]; im.paste(Image.open(src(x)).convert('RGB').resize(T),(px,py)); d.rectangle([px,py,px+50,py+30],fill='black'); d.text((px+8,py+8),f'T{i+1}',fill='white')
    f=f'{RAW}/oldlook-{k}.jpg'; im.save(f,quality=88)
    prompt=('Contact sheet of up to 6 tiles T1..T6 from a children picture-book. The target look is BRIGHT JAPANESE ANIME: thin outline, three-step cel shading, candy-saturated color, glow and sparkle. The OLD look to detect is PAPER-CRAFT: cut-paper pieces, visible paper texture or flat collage layers, muted flat colors, or a plain old-fashioned illustration unlike the anime look. For EACH tile answer old_look yes/no (yes = clearly old paper-craft/plain look that should be redrawn), and note (<=10 words). Reply ONLY JSON {"tiles":[{"t":1,"old_look":"yes","note":""}]}')
    pf=f'{H}/oldlook/{k}.prompt.txt'; open(pf,'w',encoding='utf8').write(prompt); tmp=f'{H}/oldlook/{k}.raw.txt'
    with open(pf,'rb') as fh: subprocess.run(['codex','exec','--skip-git-repo-check','-s','read-only','-m','gpt-6-luna','-i',f,'-o',tmp,'-'],stdin=fh,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL,shell=True)
    try:
        j=json.loads(re.search(r'\{.*\}',open(tmp,encoding='utf8').read(),re.S).group(0)); json.dump(j,open(out,'w',encoding='utf8'),ensure_ascii=False); print('ok',k,flush=True)
    except Exception as e: print('FAIL',k,e,flush=True)

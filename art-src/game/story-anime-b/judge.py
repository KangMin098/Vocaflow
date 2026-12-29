# art-src/game/story-anime-b/judge.py <lane> <lanes> — 섬 4·5·6 쪽 그림을 권(source_id)마다 한 번 다른 모델에게 묻는다. 결과 judge/<sid>.json, 재실행 안전.
# 한 권의 쪽을 접촉표(3열)로 모아 글 · 친구 모습과 함께 준다. 묻는 것: 글-그림 일치 · 같은 인물 같은 모습 · 그림 속 글자 · 알려진 캐릭터 연상.
import json,os,subprocess,sys,glob,re
from PIL import Image,ImageDraw
HERE=os.path.dirname(os.path.abspath(__file__)); lane=int(sys.argv[1]); lanes=int(sys.argv[2])
REQ='D:/workspace/projects/vocaflow/worktrees/Vocaflow-play-method-admin/docs/vocaflow-2.0/PLAY_WORD_FRIENDS_PAGE_REDRAW.json'
PG=os.path.abspath(f'{HERE}/../../../apps/web/public/kids/papercut/story-anime')
R=json.load(open(REQ,encoding='utf8'))['rows']
by={}
for x in R:
    if x['island'] in (4,5,6) and x['redraw']=='yes': by.setdefault(x['source_id'],[]).append(x)
os.makedirs(f'{HERE}/judge',exist_ok=True); os.makedirs('D:/workspace/projects/vocaflow/play-raw/d3/judge-sheets',exist_ok=True)
for k,sid in enumerate(sorted(by)):
    if k%lanes!=lane: continue
    out=f'{HERE}/judge/{sid}.json'
    if os.path.exists(out) and os.path.getsize(out)>20: continue
    rows=sorted(by[sid],key=lambda x:x['page']); rows=[x for x in rows if os.path.exists(f'{PG}/{sid}/p{x["page"]}.webp')]
    if not rows: continue
    T=(512,341); sheets=[]
    for s in range(0,len(rows),6):
        ch=rows[s:s+6]; im=Image.new('RGB',(T[0]*3,(T[1]+0)*((len(ch)+2)//3)),'white'); d=ImageDraw.Draw(im)
        for i,x in enumerate(ch):
            t=Image.open(f'{PG}/{sid}/p{x["page"]}.webp').convert('RGB').resize(T); px=(i%3)*T[0]; py=(i//3)*T[1]; im.paste(t,(px,py))
            d.rectangle([px,py,px+60,py+34],fill='black'); d.text((px+8,py+8),f'P{x["page"]}',fill='white')
        f=f'D:/workspace/projects/vocaflow/play-raw/d3/judge-sheets/{sid}-{s//6}.jpg'; im.save(f,quality=88); sheets.append(f)
    names=[]
    for x in rows:
        for fr in x['friends']:
            if fr['name'] not in names: names.append(fr['name'])
    refs=[f'D:/workspace/projects/vocaflow/play-raw/d3/friend-ref/{n.lower()}-a.png' for n in names if os.path.exists(f'D:/workspace/projects/vocaflow/play-raw/d3/friend-ref/{n.lower()}-a.png')][:3]
    looks='; '.join(f"{fr['name']}: {fr.get('looks','')}" for x in rows[:1] for fr in x['friends'])
    texts='\n'.join(f'P{x["page"]}: "{x["text"]}"  (characters: {", ".join(f["name"] for f in x["friends"])})' for x in rows)
    prompt=('You are a strict picture-book QA reviewer. Images: first the page contact sheet(s) (each tile labelled P<number>), then reference portraits of the recurring characters ('+', '.join(names[:3])+').\n'
    f'Page sentences:\n{texts}\n\nFor EVERY page answer: sentence_match (does the picture show what the sentence says: yes/no), same_character (is each named character drawn the same as the reference and as on the other pages: yes/no), letters (is any readable text, number or logo drawn in the picture: yes/no), lookalike (does a character or prop strongly resemble a famous existing game/anime/film/brand character: yes/no), human_face (a realistic human face present: yes/no), note (<=15 words, only if any answer is bad).\n'
    'Reply with ONLY compact JSON: {"pages":[{"p":1,"sentence_match":"yes","same_character":"yes","letters":"no","lookalike":"no","human_face":"no","note":""}]}')
    pf=f'{HERE}/judge/{sid}.prompt.txt'; open(pf,'w',encoding='utf8').write(prompt)
    tmp=f'{HERE}/judge/{sid}.raw.txt'
    with open(pf,'rb') as f: subprocess.run(['codex','exec','--skip-git-repo-check','-s','read-only','-m','gpt-6-luna']+sum([['-i',r] for r in sheets+refs],[])+['-o',tmp,'-'],stdin=f,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL,shell=True)
    try:
        txt=open(tmp,encoding='utf8').read(); m=re.search(r'\{.*\}',txt,re.S); j=json.loads(m.group(0)); json.dump(j,open(out,'w',encoding='utf8'),ensure_ascii=False); print('ok',sid,flush=True)
    except Exception as e: print('FAIL',sid,e,flush=True)

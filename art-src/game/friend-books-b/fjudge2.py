# art-src/game/friend-books-b/fjudge2.py (둘째 책 「자란 뒤 이야기」 판정)  원본 fjudge.py: <lane> <lanes> — 섬 5·6 친구 책 열 권을 권마다 한 번 다른 모델에게 묻는다(글-그림 · 같은 인물 · 글자 · 연상 · 주인공 얼굴). 결과 judge/i<섬>-<이름>.json
import json,os,subprocess,sys,re
from PIL import Image,ImageDraw
HERE=os.path.dirname(os.path.abspath(__file__)); lane=int(sys.argv[1]); lanes=int(sys.argv[2]); tag=sys.argv[3] if len(sys.argv)>3 else ''
D='D:/workspace/projects/vocaflow/worktrees/Vocaflow-play-method-admin/docs/vocaflow-2.0/'
PG=os.path.abspath(f'{HERE}/../../../apps/web/public/kids/papercut/friend-book2'); os.makedirs(f'{HERE}/judge2',exist_ok=True); os.makedirs('D:/workspace/projects/vocaflow/play-raw/d3/judge-sheets',exist_ok=True)
bs=[(n,b) for n in (5,6) for b in json.load(open(f'{D}PLAY_FRIEND_BOOKS2_ISL{n}.json',encoding='utf8'))['books']]
for k,(isl,b) in enumerate(bs):
    if k%lanes!=lane: continue
    nm=b['friend'].lower(); out=f'{HERE}/judge2/i{isl}-{nm}{tag}.json'
    if os.path.exists(out) and os.path.getsize(out)>20: continue
    pages=[p for p in b['pages'] if os.path.exists(f'{PG}/i{isl}/{nm}/p{p["n"]}.webp')]; T=(480,320); sheets=[]
    for s in range(0,len(pages),8):
        ch=pages[s:s+8]; im=Image.new('RGB',(T[0]*4,T[1]*((len(ch)+3)//4)),'white'); d=ImageDraw.Draw(im)
        for i,p in enumerate(ch):
            px=(i%4)*T[0]; py=(i//4)*T[1]; im.paste(Image.open(f'{PG}/i{isl}/{nm}/p{p["n"]}.webp').convert('RGB').resize(T),(px,py)); d.rectangle([px,py,px+60,py+34],fill='black'); d.text((px+8,py+8),f'P{p["n"]}',fill='white')
        f=f'D:/workspace/projects/vocaflow/play-raw/d3/judge-sheets/b2-i{isl}-{nm}-{s//8}.jpg'; im.save(f,quality=88); sheets.append(f)
    ref=f'D:/workspace/projects/vocaflow/play-raw/d3/friend-ref/{nm}-b.png'
    texts='\n'.join(f'P{p["n"]}: scene="{p["scene"]}"' for p in pages)
    prompt=(f'You are a strict picture-book QA reviewer. Images: the page contact sheet(s) (tiles labelled P<number>), then the reference portrait of the recurring character {b["friend"]}.\nPage scenes:\n{texts}\n\n'
    'For EVERY page answer: sentence_match (does the picture show the scene: yes/no), same_character (is the character drawn like the reference and consistent across pages: yes/no), letters (readable text/number/logo drawn: yes/no), lookalike (strongly resembles a famous existing game/anime/film/brand character: yes/no), human_face (a visible face of a human/hero: yes/no), note (<=15 words if any answer is bad).\n'
    'Reply ONLY JSON: {"pages":[{"p":1,"sentence_match":"yes","same_character":"yes","letters":"no","lookalike":"no","human_face":"no","note":""}]}')
    pf=f'{HERE}/judge2/i{isl}-{nm}.prompt.txt'; open(pf,'w',encoding='utf8').write(prompt); tmp=f'{HERE}/judge2/i{isl}-{nm}.raw.txt'
    with open(pf,'rb') as f: subprocess.run(['codex','exec','--skip-git-repo-check','-s','read-only','-m','gpt-6-luna']+sum([['-i',r] for r in sheets+[ref]],[])+['-o',tmp,'-'],stdin=f,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL,shell=True)
    try:
        j=json.loads(re.search(r'\{.*\}',open(tmp,encoding='utf8').read(),re.S).group(0)); json.dump(j,open(out,'w',encoding='utf8'),ensure_ascii=False); print('ok',nm,flush=True)
    except Exception as e: print('FAIL',nm,e,flush=True)

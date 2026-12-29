# art-src/game/anime-world/judge-v6.py <lane> <lanes> — 23:20 묶음 판정: 낱말 판 7장(칸의 낱말과 그림) · 낱장 56(이름과 그림) · 단계 4 c·d 여섯 권(글-그림 · 같은 인물 · 글자 · 사람 얼굴). 결과 judge-v6/<이름>.json (다른 모델 한 번씩)
import json,os,re,subprocess,sys,glob
from PIL import Image,ImageDraw
H=os.path.dirname(os.path.abspath(__file__)); lane=int(sys.argv[1]); lanes=int(sys.argv[2])
APP=os.path.abspath(f'{H}/../../../apps/web/public/kids'); RAW='D:/workspace/projects/vocaflow/play-raw/d3'; os.makedirs(f'{H}/judge-v6',exist_ok=True); os.makedirs(f'{RAW}/judge-sheets',exist_ok=True)
S=json.load(open(f'{RAW}/words57.json',encoding='utf8')); jobs=[]
for sh,cells in sorted(S.items()):
    sn=sh.split('words-')[1][:2]; f=f'{APP}/media/sentence-island/words-{sn}.webp'
    names='\n'.join(f'cell column {c["x"]+1} row {c["y"]+1}: "{c["w"]}"' for c in sorted(cells,key=lambda c:(c['y'],c['x'])))
    jobs.append((f'words-{sn}',[('sheet',f)],f'This is a 4x4 vocabulary picture sheet for children (transparent background shown on a grey checker). Each cell should show the English word below. For EVERY cell answer: picture_matches_word (yes/no, would a child recognise the word), letters (any readable text/numbers: yes/no), human_face (a realistic human face: yes/no), lookalike (resembles a famous existing character: yes/no), note.\n{names}\nReply ONLY JSON {{"cells":[{{"word":"x","picture_matches_word":"yes","letters":"no","human_face":"no","lookalike":"no","note":""}}]}}'))
items=sorted(glob.glob(f'{H}/items/thing-*.webp'))
T=(256,256); sheet=Image.new('RGB',(T[0]*8,T[1]*((len(items)+7)//8)),(200,200,200)); d=ImageDraw.Draw(sheet)
for i,f in enumerate(items):
    im=Image.open(f).convert('RGBA'); im.thumbnail(T); x=(i%8)*T[0]; y=(i//8)*T[1]; sheet.paste(im,(x,y),im); d.text((x+4,y+4),f'{i+1}',fill='black')
sheet.save(f'{RAW}/judge-sheets/things.jpg',quality=88)
nm='\n'.join(f'{i+1}: {os.path.basename(f)[6:-5]}' for i,f in enumerate(items))
jobs.append(('things',[('sheet',f'{RAW}/judge-sheets/things.jpg')],f'Contact sheet of 56 numbered scene pieces (tile number top-left). Names:\n{nm}\nFor EVERY tile answer: matches_name (yes/no), letters (yes/no), human_face (yes/no), lookalike (yes/no), note. Reply ONLY JSON {{"items":[{{"n":1,"matches_name":"yes","letters":"no","human_face":"no","lookalike":"no","note":""}}]}}'))
R={b['id']:b for b in json.load(open(f'{H}/../story-own4-b/request.json',encoding='utf8'))['books']}
for bid in ['own4-c-1','own4-c-2','own4-c-3','own4-d-1','own4-d-2','own4-d-3']:
    b=R[bid]; sheets=[]; PG=f'{APP}/papercut/story-anime/{bid}'; pg=[p for p in b['page_list'] if os.path.exists(f'{PG}/p{p["page"]}.webp')]; T2=(512,341)
    for s in range(0,len(pg),6):
        ch=pg[s:s+6]; im=Image.new('RGB',(T2[0]*3,T2[1]*((len(ch)+2)//3)),'white'); dd=ImageDraw.Draw(im)
        for i,p in enumerate(ch):
            px=(i%3)*T2[0]; py=(i//3)*T2[1]; im.paste(Image.open(f'{PG}/p{p["page"]}.webp').convert('RGB').resize(T2),(px,py)); dd.rectangle([px,py,px+60,py+34],fill='black'); dd.text((px+8,py+8),f'P{p["page"]}',fill='white')
        f=f'{RAW}/judge-sheets/{bid}-{s//6}.jpg'; im.save(f,quality=88); sheets.append(('sheet',f))
    txt='\n'.join(f'P{p["page"]}: "{p["text"]}"' for p in pg)
    jobs.append((bid,sheets,f'Strict picture-book QA. Cast (all people are these animals): {b["cast_line"]}\nPage sentences:\n{txt}\nFor EVERY page answer: sentence_match (yes/no), same_character (characters consistent across pages: yes/no), letters (yes/no), human_face (a human face present: yes/no), lookalike (yes/no), note. Reply ONLY JSON {{"pages":[{{"p":1,"sentence_match":"yes","same_character":"yes","letters":"no","human_face":"no","lookalike":"no","note":""}}]}}'))
for k,(name,imgs,prompt) in enumerate(jobs):
    if k%lanes!=lane: continue
    out=f'{H}/judge-v6/{name}.json'
    if os.path.exists(out) and os.path.getsize(out)>20: continue
    pf=f'{H}/judge-v6/{name}.prompt.txt'; open(pf,'w',encoding='utf8').write(prompt); tmp=f'{H}/judge-v6/{name}.raw.txt'
    with open(pf,'rb') as f: subprocess.run(['codex','exec','--skip-git-repo-check','-s','read-only','-m','gpt-6-luna']+sum([['-i',p] for _,p in imgs],[])+['-o',tmp,'-'],stdin=f,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL,shell=True)
    try:
        j=json.loads(re.search(r'\{.*\}',open(tmp,encoding='utf8').read(),re.S).group(0)); json.dump(j,open(out,'w',encoding='utf8'),ensure_ascii=False); print('ok',name,flush=True)
    except Exception as e: print('FAIL',name,e,flush=True)

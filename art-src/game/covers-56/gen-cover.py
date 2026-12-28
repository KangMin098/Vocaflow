# art-src/game/covers-56/gen-cover.py — 홈 표지 새로 그리기(글자 없음). 사용: python gen-cover.py <키>[,...]  키 = own4-a-1 … | i6-l27-u1 … | i5-l25-u4
# 열린 바다 책: 그 책의 1쪽·가운데 쪽·끝 쪽 그림을 참조로 「주인공들이 함께 있는 가장 반가운 한 장면」. 섬 6/5: 주인공(Ren/Bix) 시트 + 그 편 1쪽을 참조로 주인공이 있는 표지.
import json,os,subprocess,sys,shutil,glob,re
HERE=os.path.dirname(os.path.abspath(__file__)); GAME=os.path.dirname(HERE); cx=os.environ.get('CODEX_HOME') or os.path.expanduser('~/.codex')
PNG='C:/Users/kille/art-archive-world-b/live/covers-56'; os.makedirs(PNG,exist_ok=True)
ARC='C:/Users/kille/art-archive-world-b'; PAPER='D:/workspace/projects/vocaflow/worktrees/Vocaflow-play-papercut/art-src/game'
S4=json.load(open(f'{GAME}/story-own-s4/request.json',encoding='utf8'))['books']
ISL=json.load(open('D:/workspace/projects/vocaflow/worktrees/Vocaflow-play-integration/docs/vocaflow-2.0/PLAY_PAGE_ART_REQUEST_ISL2-6.json',encoding='utf8'))['stories']
CRAFT=('Level-3 felt craft: visible felt fibres and cut-paper layers, woven and quilted textures, stitched patterns, layered clothing with folds, TWO light layers (warm key light upper left plus soft cool rim light from the right), contact shadows. Calm, uncluttered, inviting.')
FX=json.load(open(f'{HERE}/fixes.json',encoding='utf8')) if os.path.exists(f'{HERE}/fixes.json') else {}
def first(*c):
    for f in c:
        if os.path.exists(f): return f
for key in sys.argv[1].split(','):
    dst=f'{PNG}/{key}.png'
    if os.path.exists(dst) and os.path.getsize(dst)>1000: continue
    if key.startswith('own4'):
        b=next(x for x in S4 if x['id']==key); n=len(b['page_list']); src=f'{ARC}/live/story-own-s4/{key}'
        refs=[f'{src}/p{i}.png' for i in (1,max(2,n//2),n-1)]; refs=[r for r in refs if os.path.exists(r)]
        cast=', '.join(f"{c['role']} = {c['animal']}" for c in (b.get('animal_cast') or []))
        names=f'images 1-{len(refs)} = pages of this same picture book (same cast, stage, palette and style)'
        what=(f'Cover of the picture book "{b["title"]}". The main animal characters of the book together in the single most inviting, story-defining moment of the book, big and clear, seen from the front or three-quarter, calm composition. Cast (people are drawn as these animals): {cast}.')
    else:
        st=next(x for x in ISL if x['unit']==key); sid=st['story_id']; isl=st['island']
        if isl==6:
            R=f'{GAME}/story-isl6/ref/ren'; hero=[f'{R}/cast-ren.jpg',f'{R}/ref-ren-turn.jpg',f'{R}/ref-ren-poses.jpg']
            look='REN, the calm snow-leopard storyteller of the character sheets'
        else:
            R=f'{PAPER}/ref/bix'; hero=[f'{R}/cast-bix.jpg',f'{R}/ref-bix-poses.jpg',f'{R}/ref-bix-turn.jpg']
            look='BIX, the purple tapir explorer of the character sheets'
        p1=first(f'{GAME}/story-isl6/{sid}/p1.png',f'{ARC}/story-isl6/{sid}/p1.png',f'{PAPER}/story-isl45/{sid}/p1.png')
        refs=hero+([p1] if p1 else []); names='images 1-3 = the character sheets of the hero'+('; image 4 = page 1 of this same picture book (stage, palette and style)' if p1 else '')
        words=', '.join(w for p in st['page_list'][:4] for w in p['words'][:2])
        what=(f'Cover of the picture book "{st["title"]}". The hero {look} stands big and clear in the foreground in a welcoming pose, in the stage of the book, together with the book\'s key things ({words}). Exactly the hero\'s designs from the sheets. Any person is a faceless needle-felt doll figure seen from behind.')
    fx=FX.get(key,'')
    prompt=(f'You MUST call the image_generation tool (do not just answer) exactly ONCE to paint a children\'s picture book COVER. Do not write code, do not run shell commands, do not create or edit files. After the image is generated reply with the single word DONE.\n\nThe attached references, in order: {names}.\n{what}\n'
      'One clear opaque landscape picture (1536x1024), hero or main characters centered with calm space around. '+CRAFT+'\n'+(f'FIX THIS TIME: {fx}\n' if fx else '')+
      'No text, letters, numbers or logos anywhere (no title, no banner). No human faces. No frame, border or white strip; the whole canvas is the scene. Do not copy any existing character or brand.')
    os.makedirs(f'{HERE}/logs',exist_ok=True); pf=f'{HERE}/logs/{key}.prompt.txt'; open(pf,'w',encoding='utf8').write(prompt); log=f'{HERE}/logs/{key}.log'
    with open(pf,'rb') as f, open(log,'wb') as l: subprocess.run(['codex','exec','--skip-git-repo-check','-s','read-only']+sum([['-i',r] for r in refs],[])+['-'],stdin=f,stdout=l,stderr=subprocess.STDOUT,shell=True)
    t=open(log,encoding='utf8',errors='replace').read(); m=re.search(r'session id: (\S+)',t)
    img=sorted(glob.glob(f'{cx}/generated_images/{m.group(1)}/*.png')) if m else []
    if img: shutil.copy(img[-1],dst)
    print('ok' if img else 'FAIL',key,flush=True)

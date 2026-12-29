# art-src/game/story-anime/gen.py <source_id> [첫 쪽] — 애니풍 이야기 쪽 그림 다시(PLAY_WORD_FRIENDS_PAGE_REDRAW.json 의 redraw=yes 쪽). 친구 낱장 참조 + 옛 쪽(구도만) → C:/vf-raw/story-anime/<source_id>/pN.png (저장소 밖). deliver.py 가 webp 로.
import json,os,subprocess,sys,shutil,glob,re
HERE=os.path.dirname(os.path.abspath(__file__)); sid=sys.argv[1]; first=int(sys.argv[2]) if len(sys.argv)>2 else 1
APP=os.path.abspath(f'{HERE}/../../../apps/web/public/kids/papercut/story')
R=json.load(open('D:/workspace/projects/vocaflow/worktrees/Vocaflow-play-method-admin/docs/vocaflow-2.0/PLAY_WORD_FRIENDS_PAGE_REDRAW.json',encoding='utf8'))['rows']
rows=sorted([x for x in R if x['source_id']==sid and x['redraw']=='yes' and x['page']>=first],key=lambda x:x['page'])
slug=re.sub(r'^own-(island1-island-one-|island1-curriculum-|island1-|unitfit-)','',sid)
old=f'{APP}/unit-fit-{slug}'
OUT=f'C:/vf-raw/story-anime/{sid}'; os.makedirs(OUT,exist_ok=True); os.makedirs(f'{HERE}/logs',exist_ok=True)
cx=os.environ.get('CODEX_HOME') or os.path.expanduser('~/.codex')
fx=json.load(open(f'{HERE}/fixes.json',encoding='utf8')) if os.path.exists(f'{HERE}/fixes.json') else {}
for x in rows:
    n=x['page']; dst=f'{OUT}/p{n}.png'; key=f'{sid}/{n}'
    if os.path.exists(dst) and os.path.getsize(dst)>0 and not fx.get(key): continue
    names=[f['name'].lower() for f in x['friends']]
    refs=[f'C:/vf-raw/friend-ref/{m}-a.png' for m in names if os.path.exists(f'C:/vf-raw/friend-ref/{m}-a.png')]
    oldp=f'{old}/p{n}.webp'; use_old=os.path.exists(oldp)
    if use_old:
        import cv2; cv2.imwrite(f'{OUT}/_old{n}.png',cv2.imread(oldp)); refs.append(f'{OUT}/_old{n}.png')
    fxt=fx.get(key,''); mm=re.match(r'REFPAGE=(\d+);',fxt)
    if mm:
        refs.append(f'{OUT}/p{mm.group(1)}.png'); fx[key]=fxt[mm.end():]+' The LAST reference image is another page of this same book: draw the same recurring non-hero character (same animal, colours and outfit) exactly as shown there.'
    who='; '.join(f"{f['name']} = reference image {i+1}: {f.get('looks','')}" for i,f in enumerate(x['friends']))
    prompt=('You MUST call the image_generation tool (do not just answer) exactly ONCE to paint one page of a children\'s picture book. Do not write code, do not run shell commands, do not create or edit files. After the image is generated reply with the single word DONE.\n\n'
    f'PAGE SENTENCE: "{x["text"]}"\n'
    f'CHARACTERS (draw each exactly like its reference image: same face, colours, props and proportions; they are bright anime-style fantasy creatures, NOT human): {who}.\n'
    +('The LAST reference image is the old version of this page: use it ONLY as a guide for what happens in the scene and the rough composition; completely discard its paper-craft look and its old characters, and repaint the page in the new style with the character(s) above. ' if use_old else '')
    +'STYLE: bright Japanese-anime picture-book illustration, clean confident outlines, stepped cel shading with soft highlights, vivid warm colours, simple clear backgrounds with a few lovely details, level-1 simplicity (few objects, big readable shapes), warm light from the upper left. '
    'Paint ONLY what the sentence says, as one clear opaque landscape scene (1536x1024), the character large enough to read the expression. No text, letters, numbers or logos anywhere, no buttons or press targets, no frame or border. No human faces or people (any person in the sentence is drawn as a plain cute animal). Do not copy or resemble any existing game, anime, film or brand character.\n'
    +(f'FIX THIS TIME: {fx[key]}\n' if fx.get(key) else ''))
    pf=f'{HERE}/logs/{sid}-p{n}.prompt.txt'; open(pf,'w',encoding='utf8').write(prompt); log=f'{HERE}/logs/{sid}-p{n}.log'
    with open(pf,'rb') as f, open(log,'wb') as l: subprocess.run(['codex','exec','--skip-git-repo-check','-s','read-only']+sum([['-i',r] for r in refs],[])+['-'],stdin=f,stdout=l,stderr=subprocess.STDOUT,shell=True)
    m=re.search(r'session id: (\S+)',open(log,encoding='utf8',errors='replace').read())
    img=sorted(glob.glob(f'{cx}/generated_images/{m.group(1)}/*.png')) if m else []
    if img: shutil.copy(img[-1],dst); print('ok',sid,n,flush=True)
    else: print('FAIL',sid,n,flush=True)

# art-src/game/friend-books/gen-diary.py <주인공> [쪽 ...] — 주인공의 항해 일기 그림(섬마다 한 쪽 × 주인공 넷). PLAY_HERO_VOYAGE_DIARY.json 의 scene + 그 섬 때 모습(섬 1~3=1 · 4~5=2 · 6=3) 참조 play-codex-out/heroes/<이름>-<모습>/poses/front.png. 섬 1·2 는 그 섬 친구 다섯의 첫 모습 참조도 덧붙인다.
# 출력 play-raw/d1/hero-diary/i<섬>/<주인공>.png (저장소 밖) → deliver-diary.py 가 papercut/hero-diary/i<섬>/<주인공>.webp. 여기서는 주인공의 얼굴이 나온다(아이가 고른 주인공의 것만 보임). 환경 FIXES=fixes-diary.json ONLY=1.
import json,os,subprocess,sys,shutil,glob,re
HERE=os.path.dirname(os.path.abspath(__file__)); RAW=os.environ.get('RAW','D:/workspace/projects/vocaflow/play-raw/d1'); hero=sys.argv[1].lower(); only=[int(x) for x in sys.argv[2:]]
D=json.load(open('D:/workspace/projects/vocaflow/worktrees/Vocaflow-play-method-admin/docs/vocaflow-2.0/PLAY_HERO_VOYAGE_DIARY.json',encoding='utf8'))['pages']
HER='D:/workspace/projects/vocaflow/play-codex-out/heroes'
FR={1:['pip','tug','mip','tav','dov'],2:['fen','gub','mub','rup','nok'],6:['pip','fen','zig','bix','jot','ren','tug','vox']}
LOOK={'kit':'a boy','jun':'a boy','ari':'a girl','mo':'a girl'}
cx=os.environ.get('CODEX_HOME') or os.path.expanduser('~/.codex'); os.makedirs(f'{HERE}/logs',exist_ok=True)
fxf=f"{HERE}/{os.environ.get('FIXES','fixes-diary.json')}"; fx=json.load(open(fxf,encoding='utf8')) if os.path.exists(fxf) else {}; ONLY=os.environ.get('ONLY')=='1'
for p in D:
    isl=p['island']
    if only and isl not in only: continue
    key=f'{hero}/{isl}'
    if ONLY and key not in fx: continue
    OUT=f'{RAW}/hero-diary/i{isl}'; os.makedirs(OUT,exist_ok=True); dst=f'{OUT}/{hero}.png'
    if os.path.exists(dst) and os.path.getsize(dst)>0 and not fx.get(key): continue
    form=1 if isl<=3 else (2 if isl<=5 else 3)
    refs=[f'{HER}/{hero}-{form}/poses/front.png']; txt=f'CHARACTER: THE HERO = reference image 1 (draw the hero exactly like the reference: same face, hair, clothes, bag and colours; the hero\'s face IS visible in this picture, a friendly anime child).\n'
    for nm in FR.get(isl,[]):
        fp=f'{RAW}/friend-ref/{nm}-a.png'
        if os.path.exists(fp): refs.append(fp)
    if len(refs)>1: txt+=f'Reference images 2-{len(refs)} are named friends the hero met (draw each exactly like its reference, ALL of them appear, small, friendly, clearly the named friends and NOT ordinary animals; the hero is the captain at the wheel).\n'
    prompt=('You MUST call the image_generation tool (do not just answer) exactly ONCE to paint one illustrated diary page of a children\'s picture book. Do not write code, do not run shell commands, do not create or edit files. After the image is generated reply with the single word DONE.\n\n'
    f'SCENE (paint exactly this, nothing else): {p["scene"]}\n'+txt+
    'STYLE: bright Japanese-anime picture-book illustration, clean confident outlines, stepped cel shading with soft highlights, vivid warm colours, a simple clear background with a few lovely details, level-1 simplicity. Cosy and gentle. '
    'One clear opaque landscape scene (1536x1024), the hero large enough to read its smiling face. The diary page shows only drawings or blank lines, NO text, letters, numbers, signs or logos anywhere, no buttons or press targets, no frame or border. Any other people-like beings are friendly animals or sea creatures, no other human faces. Do not copy or resemble any existing game, anime, film or brand character.\n'
    +(f'FIX THIS TIME: {fx[key]}\n' if fx.get(key) else ''))
    pf=f'{HERE}/logs/diary-{hero}-i{isl}.prompt.txt'; open(pf,'w',encoding='utf8').write(prompt); log=pf.replace('.prompt.txt','.log')
    for _t in range(3):
        with open(pf,'rb') as f, open(log,'wb') as l: subprocess.run(['codex','exec','--skip-git-repo-check','-s','read-only']+sum([['-i',r] for r in refs],[])+['-'],stdin=f,stdout=l,stderr=subprocess.STDOUT,shell=True)
        m=re.search(r'session id: (\S+)',open(log,encoding='utf8',errors='replace').read())
        img=sorted(glob.glob(f'{cx}/generated_images/{m.group(1)}/*.png')) if m else []
        if img: shutil.copy(img[-1],dst); print('ok',key,flush=True); break
    else: print('FAIL',key,flush=True)

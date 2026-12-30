# art-src/game/story-anime-b/gen.py <lane> <lanes> — 애니풍 쪽 그림 다시(섬 4 · 5 · 6 의 redraw=yes 쪽, Ren 쪽은 닮음 고친 참조가 나온 뒤라 건너뜀).
# D1 의 story-anime/gen.py 와 같은 방식: 친구 첫 모습 참조(D:/workspace/projects/vocaflow/play-raw/d3/friend-ref/<이름>-a.png) + 옛 쪽(구도만, papercut 가지의 story/unit-fit4-… 쪽) → 원본 PNG 는 D:/workspace/projects/vocaflow/play-raw/d3/story-anime/<source_id>/pN.png(저장소 밖).
# 재실행 안전(있으면 건너뜀). fixes.json({"<source_id>/<쪽>": "고칠 문장"})이 있으면 그 쪽만 다시 그린다. deliver.py 가 webp 로.
import json,os,subprocess,sys,shutil,glob,re
HERE=os.path.dirname(os.path.abspath(__file__)); lane=int(sys.argv[1]); lanes=int(sys.argv[2])
REQ='D:/workspace/projects/vocaflow/worktrees/Vocaflow-play-method-admin/docs/vocaflow-2.0/PLAY_WORD_FRIENDS_PAGE_REDRAW.json'
OLD='D:/workspace/projects/vocaflow/worktrees/Vocaflow-play-papercut/apps/web/public/kids/papercut/story'
R=json.load(open(REQ,encoding='utf8'))['rows']
ISL=[int(x) for x in os.environ.get('ISL','4,5,6').split(',')]
FL=[tuple(v) for v in json.load(open(f'{HERE}/oldlook/flag.json'))] if os.environ.get('FLAG') else None
rows=[x for x in R if x['island'] in ISL and ((FL is None and x['redraw']=='yes') or (FL is not None and (x['source_id'],x['page']) in FL))]  # FLAG=1 이면 옛 종이 결로 판정된 36쪽(oldlook.py)
rows.sort(key=lambda x:(x['island'],x['source_id'],x['page']))
if os.environ.get('REV'): rows.reverse()  # 뒤에서부터(앞에서부터 도는 레인과 만나면 건너뜀)
DETAIL={4:'rich: layered rooftops, patterned cloth, small props, flowers, hanging flags, two light layers',5:'very rich: intricate architecture, lamp and window glow, dense plants and ornaments, three light layers',6:'the most intricate: ornate arches, delicate filigree, glowing magical particles, layered terraces, four light layers'}
cx=os.environ.get('CODEX_HOME') or os.path.expanduser('~/.codex')
fx=json.load(open(f'{HERE}/fixes.json',encoding='utf8')) if os.path.exists(f'{HERE}/fixes.json') else {}
os.makedirs(f'{HERE}/logs',exist_ok=True)
for k,x in enumerate(rows):
    if k%lanes!=lane: continue
    sid=x['source_id']; n=x['page']; key=f'{sid}/{n}'
    OUT=f'D:/workspace/projects/vocaflow/play-raw/d3/story-anime/{sid}'; os.makedirs(OUT,exist_ok=True); dst=f'{OUT}/p{n}.png'
    if os.path.exists(dst) and os.path.getsize(dst)>0 and not fx.get(key): continue
    names=[f['name'].lower() for f in x['friends']]
    refs=[f'D:/workspace/projects/vocaflow/play-raw/d3/friend-ref/{m}-a.png' for m in names if os.path.exists(f'D:/workspace/projects/vocaflow/play-raw/d3/friend-ref/{m}-a.png')]
    oldp=f'{OLD}/unit-fit{sid[len("own-unitfit"):]}/p{n}.webp'; use_old=os.path.exists(oldp)
    if use_old:
        from PIL import Image
        Image.open(oldp).convert('RGB').save(f'{OUT}/_old{n}.png'); refs.append(f'{OUT}/_old{n}.png')
    who='; '.join(f"{f['name']} = reference image {i+1}: {f.get('looks','')}" for i,f in enumerate(x['friends']))
    prompt=('You MUST call the image_generation tool (do not just answer) exactly ONCE to paint one page of a children\'s picture book. Do not write code, do not run shell commands, do not create or edit files. After the image is generated reply with the single word DONE.\n\n'
    f'PAGE SENTENCE: "{x["text"]}"\n'
    f'CHARACTERS (draw each exactly like its reference image: same face, colours, props and proportions; they are bright anime-style fantasy creatures, NOT human): {who}.\n'
    +('The LAST reference image is the old version of this page: use it ONLY as a guide for what happens in the scene and the rough composition; completely discard its paper-craft look and its old characters, and repaint the page in the new style with the character(s) above. ' if use_old else '')
    +f'STYLE: bright Japanese-anime picture-book illustration, clean confident thin outlines, exactly three shading steps plus a soft glow, very saturated candy-bright colour, a pink-violet-gold light bias, soft god-ray beams and sparkle dots, simple clear backgrounds. Detail level of this island: {DETAIL[x["island"]]}. '
    'Paint ONLY what the sentence says, as one clear opaque landscape scene (1536x1024), the character large enough to read the expression. No text, letters, numbers or logos anywhere, no buttons or press targets, no frame or border. No human faces or people (any person in the sentence is drawn as a plain cute animal). Do not copy or resemble any existing game, anime, film or brand character.\n'
    +(f'FIX THIS TIME: {fx[key]}\n' if fx.get(key) else ''))
    pf=f'{HERE}/logs/{sid}-p{n}.prompt.txt'; open(pf,'w',encoding='utf8').write(prompt); log=f'{HERE}/logs/{sid}-p{n}.log'
    with open(pf,'rb') as f, open(log,'wb') as l: subprocess.run(['codex','exec','--skip-git-repo-check','-s','read-only']+sum([['-i',r] for r in refs],[])+['-'],stdin=f,stdout=l,stderr=subprocess.STDOUT,shell=True)
    m=re.search(r'session id: (\S+)',open(log,encoding='utf8',errors='replace').read())
    img=sorted(glob.glob(f'{cx}/generated_images/{m.group(1)}/*.png')) if m else []
    if img: shutil.copy(img[-1],dst); print('ok',sid,n,flush=True)
    else: print('FAIL',sid,n,flush=True)
    open(f'{HERE}/gen-runs.jsonl','a',encoding='utf8').write(json.dumps({'sid':sid,'page':n,'ok':bool(img)})+'\n')

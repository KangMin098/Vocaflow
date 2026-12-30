# art-src/game/friend-books-b/gen2.py <섬> <친구>... — 둘째 책 「자란 뒤 이야기」(자란 모습 b 참고). 첫째 책 gen.py 와 같은 방식. D1 의 friend-books/gen.py 와 같은 방식(섬 5 · 6 열 권). 원본 PNG 는 D:/workspace/projects/vocaflow/play-raw/d3/friend-books/i<섬>/<이름>/pN.png.
import json,os,subprocess,sys,shutil,glob,re
HERE=os.path.dirname(os.path.abspath(__file__)); isl=sys.argv[1]; names=[x.lower() for x in sys.argv[2:]]
J=json.load(open(f'D:/workspace/projects/vocaflow/worktrees/Vocaflow-play-method-admin/docs/vocaflow-2.0/PLAY_FRIEND_BOOKS2_ISL{isl}.json',encoding='utf8'))
KIT='D:/workspace/projects/vocaflow/play-codex-out/heroes/kit-1/poses/air.png'
cx=os.environ.get('CODEX_HOME') or os.path.expanduser('~/.codex'); os.makedirs(f'{HERE}/logs',exist_ok=True)
fx=json.load(open(f'{HERE}/fixes2.json',encoding='utf8')) if os.path.exists(f'{HERE}/fixes2.json') else {}
for b in J['books']:
    nm=b['friend'].lower()
    if nm not in names: continue
    OUT=f'D:/workspace/projects/vocaflow/play-raw/d3/friend-books2/i{isl}/{nm}'; os.makedirs(OUT,exist_ok=True)
    for p in b['pages']:
        n=p['n']; dst=f'{OUT}/p{n}.png'; key=f'{nm}/{n}'
        if os.environ.get('ONLY') and key not in os.environ['ONLY'].split(','): continue
        if not os.path.exists(f'{OUT}/p1.png'):
            _w=f'D:/workspace/projects/vocaflow/worktrees/Vocaflow-play-world-b/apps/web/public/kids/papercut/friend-book2/i{isl}/{nm}/p1.webp'
            if os.path.exists(_w):
                from PIL import Image; Image.open(_w).convert('RGB').save(f'{OUT}/p1.png')
        if os.path.exists(dst) and os.path.getsize(dst)>0 and not fx.get(key): continue
        refs=[f'D:/workspace/projects/vocaflow/play-raw/d3/friend-ref/{nm}-b.png']; hero=bool(re.search(r'\bhero\b',p['scene'],re.I)); i=1
        txt=f"CHARACTER: {b['friend']} GROWN-UP form = reference image 1 (draw it exactly like the reference, the bigger grown-up look: same face, colours, props and proportions; a bright anime-style fantasy creature, NOT human).\n"
        if nm=='rok': txt+='Rok wears NO cap and NO ribbon on its head (ignore any cap or ribbon in the reference).'+chr(92)+'n'
        if hero:
            refs.append(KIT); i+=1
            txt+=f"The HERO appears in this scene: reference image {i} shows the hero's clothes, hair and colours ONLY. Draw the hero strictly FROM BEHIND (back view) or show only the hero's hands; the hero's face must NEVER be visible. Keep the hero's outfit and hair colours from that reference.\n"
        if n>1 and os.path.exists(f'{OUT}/p1.png'):
            refs.append(f'{OUT}/p1.png'); i+=1
            txt+=f"Reference image {i} is page 1 of the same book: keep the same world, place, light and art style; the character stays the same.\n"
        prompt=('You MUST call the image_generation tool (do not just answer) exactly ONCE to paint one page of a children\'s picture book. Do not write code, do not run shell commands, do not create or edit files. After the image is generated reply with the single word DONE.\n\n'
        f'SCENE (paint exactly this, nothing else): {p["scene"]}\n'+txt+
        'STYLE: bright Japanese-anime picture-book illustration, clean confident outlines, stepped cel shading with soft highlights, vivid warm colours, simple clear background with a few lovely details, level-1 simplicity. Cosy and gentle, nothing scary: anything dark or frightening is drawn soft and snug. '
        'One clear opaque landscape scene (1536x1024), the main character large enough to read its expression. No text, letters, numbers, signs or logos anywhere, no buttons or press targets, no frame or border. Do not copy or resemble any existing game, anime, film or brand character.\n'
        +(f'FIX THIS TIME: {fx[key]}\n' if fx.get(key) else ''))
        pf=f'{HERE}/logs/i{isl}-{nm}-p{n}.prompt.txt'; open(pf,'w',encoding='utf8').write(prompt); log=pf.replace('.prompt.txt','.log')
        for _t in range(3):
            with open(pf,'rb') as f, open(log,'wb') as l: subprocess.run(['codex','exec','--skip-git-repo-check','-s','read-only']+sum([['-i',r] for r in refs],[])+['-'],stdin=f,stdout=l,stderr=subprocess.STDOUT,shell=True)
            m=re.search(r'session id: (\S+)',open(log,encoding='utf8',errors='replace').read())
            img=sorted(glob.glob(f'{cx}/generated_images/{m.group(1)}/*.png')) if m else []
            if img: shutil.copy(img[-1],dst); print('ok',key,flush=True); break
        else: print('FAIL',key,flush=True)

# art-src/game/story-anime/gen-own4.py <own4-a-1>[,...] — 단계 4 책(own4-a·b)의 종이 결 쪽을 애니 결로 다시 그린다. 요청 = PLAY_PAGE_ART_REQUEST_OWN-R35.json(method-admin). 구도 참조 = 옛 종이 결 쪽(integration art-src/game/story-own-s4/<책>/pN.webp). 1쪽은 옛 쪽만, 2쪽부터 애니 1쪽 + 앞 쪽을 덧붙인다.
# 출력 = D:/workspace/projects/vocaflow/play-raw/d1/story-anime/<책>/pN.png (저장소 밖) → deliver-own4.py 가 papercut/story-anime/<책>/pN.webp 로. 환경 FIXES=fixes-own4.json ONLY=1(고침 쪽만) .
import json,os,subprocess,sys,shutil,glob,re
HERE=os.path.dirname(os.path.abspath(__file__)); RAW=os.environ.get('RAW','D:/workspace/projects/vocaflow/play-raw/d1')
REQ='D:/workspace/projects/vocaflow/worktrees/Vocaflow-play-method-admin/docs/vocaflow-2.0/PLAY_PAGE_ART_REQUEST_OWN-R35.json'
OLD='D:/workspace/projects/vocaflow/worktrees/Vocaflow-play-integration/art-src/game/story-own-s4'
B={b['id']:b for b in json.load(open(REQ,encoding='utf8'))['books']}
cx=os.environ.get('CODEX_HOME') or os.path.expanduser('~/.codex'); os.makedirs(f'{HERE}/logs',exist_ok=True)
fxf=f"{HERE}/{os.environ.get('FIXES','fixes-own4.json')}"; fx=json.load(open(fxf,encoding='utf8')) if os.path.exists(fxf) else {}
ONLY=os.environ.get('ONLY')=='1'
from PIL import Image
for bid in sys.argv[1].split(','):
    b=B[bid]; out=f'{RAW}/story-anime/{bid}'; os.makedirs(out,exist_ok=True)
    for p in b['page_list']:
        n=p['page']; dst=f'{out}/p{n}.png'; key=f'{bid}/{n}'
        if ONLY and key not in fx: continue
        if os.path.exists(dst) and os.path.getsize(dst)>0 and not fx.get(key): continue
        refs=[]; names=[]
        oldp=f'{OLD}/{bid}/p{n}.webp'
        if os.path.exists(oldp):
            Image.open(oldp).convert('RGB').save(f'{out}/_old{n}.png'); refs.append(f'{out}/_old{n}.png'); names.append('image 1 = the OLD paper-craft version of this page: copy ONLY its composition, objects, counts, colours and actions, NOT its material or look')
        else: names.append('no old picture exists; follow the sentence and the note')
        if n>1 and os.path.exists(f'{out}/p1.png'):
            refs.append(f'{out}/p1.png'); names.append(f'image {len(refs)} = page 1 of this same book already redrawn in the target anime style: keep exactly the same animal characters (species, face, colours, outfit), props and world')
        if n>2 and os.path.exists(f'{out}/p{n-1}.png'):
            refs.append(f'{out}/p{n-1}.png'); names.append(f'image {len(refs)} = the previous page, same style')
        prompt=('You MUST call the image_generation tool (do not just answer) exactly ONCE to paint one page of a children\'s picture book. Do not write code, do not run shell commands, do not create or edit files. After the image is generated reply with the single word DONE.\n\n'
        +'The attached references, in order: '+'; '.join(names)+'.\n'
        +f'CAST (every person in this book is drawn as this animal, standing on two legs, dressed as described; never a human): {b["cast_line"]}\n'
        f'PAGE SENTENCE: "{p["text"]}"\nSCENE NOTE (Korean, what to draw): {p["draw"]}\n'
        'STYLE: bright Japanese-anime picture-book illustration, clean confident outlines, stepped cel shading with soft highlights, vivid warm colours, a clear background with a few lovely details, warm light from the upper left. NOT felt, NOT cut paper, NOT a miniature: a smooth anime picture. '
        'Paint ONLY what the sentence and the note say (objects, counts, colours, actions), as one clear opaque landscape scene (1536x1024), the characters large enough to read their expressions. No text, letters, numbers or logos anywhere, no buttons or press targets, no frame or border. No human faces or people. Do not copy or resemble any existing game, anime, film or brand character.\n'
        +(f'FIX THIS TIME: {fx[key]}\n' if fx.get(key) else ''))
        pf=f'{HERE}/logs/{bid}-p{n}.prompt.txt'; open(pf,'w',encoding='utf8').write(prompt); log=pf.replace('.prompt.txt','.log')
        for _t in range(3):
            with open(pf,'rb') as f, open(log,'wb') as l: subprocess.run(['codex','exec','--skip-git-repo-check','-s','read-only']+sum([['-i',r] for r in refs],[])+['-'],stdin=f,stdout=l,stderr=subprocess.STDOUT,shell=True)
            m=re.search(r'session id: (\S+)',open(log,encoding='utf8',errors='replace').read())
            img=sorted(glob.glob(f'{cx}/generated_images/{m.group(1)}/*.png')) if m else []
            if img: shutil.copy(img[-1],dst); print('ok',key,flush=True); break
        else: print('FAIL',key,flush=True)

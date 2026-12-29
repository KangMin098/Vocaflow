# art-src/game/story-own4-b/gen.py — 새 책 단계 4 c·d 여섯 권(own4-c-1 … own4-d-3)을 애니 결로 다시 그린다(원본 PNG 는 play-raw/d3/story-own4/). 요청 = request.json(PLAY_PAGE_ART_REQUEST_OWN-R35.json 사본).
# 사람은 책마다 정해진 동물(animal_cast)로. 1쪽은 글·연출만으로 세우고 2쪽부터 1쪽+앞 쪽 기준. 사용: python gen.py <own4-a-1>[,...]  (환경 FIXES=fixes.json SUF=r1)
import json,os,subprocess,sys,shutil,glob,re,time
HERE=os.path.dirname(os.path.abspath(__file__)); ROOT='D:/workspace/projects/vocaflow/play-raw/d3/story-own4';  # 디스크 부족 — PNG 는 C: 에 둔다(webp 만 저장소로)
cx=os.environ.get('CODEX_HOME') or os.path.expanduser('~/.codex')
B={b['id']:b for b in json.load(open(f'{HERE}/request.json',encoding='utf8'))['books']}
FX=os.environ.get('FIXES','fixes.json'); SUF=os.environ.get('SUF','r1')
fixes=json.load(open(f'{HERE}/{FX}',encoding='utf8')) if os.path.exists(f'{HERE}/{FX}') else {}
CRAFT=('STYLE: bright Japanese-anime picture-book illustration, clean confident thin outlines, exactly three shading steps plus a soft glow, very saturated candy-bright colour, a pink-violet-gold light bias, soft god-ray beams and sparkle dots, rich layered background with small props, two light layers. Calm, uncluttered composition, the animal characters large enough to read their expressions.')
for bid in sys.argv[1].split(','):
    b=B[bid]; out=f'{ROOT}/{bid}'; os.makedirs(out,exist_ok=True)
    for p in b['page_list']:
        n=p['page']; dst=f'{out}/p{n}.png'; fx=fixes.get(bid,{}).get(str(n),'')
        if os.path.exists(dst):
            if fx and not os.path.exists(f'{out}/p{n}.{SUF}.png'): os.replace(dst,f'{out}/p{n}.{SUF}.png')
            else: continue
        p1=f'{out}/p1.png'; prev=f'{out}/p{n-1}.png'
        refs=[]; 
        if n>1 and os.path.exists(p1): refs=[p1]+([prev] if n>2 and os.path.exists(prev) else [])
        names=('image 1 = page 1 of this same book'+('; image 2 = the previous page' if len(refs)==2 else '')) if refs else ''
        prompt=(f'You MUST call the image_generation tool (do not just answer) exactly ONCE to paint page {n} of a children\'s picture book. Do not write code, do not run shell commands, do not create or edit files. After the image is generated reply with the single word DONE.\n\n'
        +(f'The attached references, in order: {names}.\n' if refs else 'No reference images: invent a simple, clear stage that later pages will reuse.\n')
        +f'CAST (every person in this book is this animal, standing on two legs, dressed as described; never a human): {b["cast_line"]}\n'
        f'PAGE SENTENCE: "{p["text"]}"\nSCENE NOTE (Korean, what to draw): {p["draw"]}\n'
        'Paint ONLY what the sentence and the note say (objects, counts, colors, actions), as one clear opaque landscape scene (1536x1024). '+CRAFT+'\n'
        +(f'FIX THIS TIME (the previous attempt failed): {fx}\n' if fx else '')
        +('CONSISTENCY (most important): same stage/backdrop style, colors, light and camera distance as image 1; each animal character keeps exactly the same species, face, colors and outfit as in the references; same object designs. Nothing the sentence does not mention.\n' if refs else '')
        +'No human faces, no humans. No text, letters, numbers or logos anywhere. No frame, no border, no white strip; the whole canvas is the scene. Do not copy any existing character, book scene or brand.')
        pf=f'{HERE}/logs/{bid}-p{n}.prompt.txt'; open(pf,'w',encoding='utf8').write(prompt); log=f'{HERE}/logs/{bid}-p{n}.log'; t0=time.time()
        with open(pf,'rb') as f, open(log,'wb') as l: subprocess.run(['codex','exec','--skip-git-repo-check','-s','read-only']+sum([['-i',r] for r in refs],[])+['-'],stdin=f,stdout=l,stderr=subprocess.STDOUT,shell=True)
        t=open(log,encoding='utf8',errors='replace').read(); m=re.search(r'session id: (\S+)',t)
        img=sorted(glob.glob(f'{cx}/generated_images/{m.group(1)}/*.png')) if m else []
        if img: shutil.copy(img[-1],dst)
        open(f'{HERE}/gen-runs.jsonl','a',encoding='utf8').write(json.dumps({'book':bid,'page':n,'sec':round(time.time()-t0,1),'ok':bool(img),'fix':bool(fx)},ensure_ascii=False)+'\n')
        print('ok' if img else 'FAIL',bid,n,flush=True)
        if not img and n==1: break

# art-src/game/story-isl3b/gen-story.py — 섬 3 레벨 14~15 이야기 열 편의 2쪽~끝쪽을 Codex 로 차례로 그린다(첫 쪽이 무대·빛·재질 기준).
# D1 의 story-isl3/gen-story.py 와 같은 방식(첫 쪽 + 앞 쪽 + 핍 기준 그림). 쓰는 곳은 이 폴더뿐(D1 폴더는 읽지 않고 기준 그림만 ref/ 로 복사해 옴).
# 사용: python gen-story.py <l14-u1|...>[,...] [--fix]    출력 unit-fit3-i3-<id>/p<n>.png · 기록 gen-runs.jsonl
import json,os,subprocess,sys,shutil,glob,re,time
HERE=os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0,HERE); from stories import load
cx=os.environ.get('CODEX_HOME') or os.path.expanduser('~/.codex')
FX=os.environ.get('FIXES','fixes.json'); SUF=os.environ.get('SUF','r1'); P1=os.environ.get('P1')=='1'  # P1=1: 1쪽을 그린다(D1 기준 그림 + 내 2쪽 참조)
S=load(); fixes=json.load(open(f'{HERE}/{FX}',encoding='utf8')) if os.path.exists(f'{HERE}/{FX}') else {}
pip=f'{HERE}/ref/ref-pip.png'
for short in sys.argv[1].split(','):
    sid='unit-fit3-i3-'+short; st=S[sid]; out=f'{HERE}/{sid}'; os.makedirs(out,exist_ok=True)
    p1=f'{HERE}/ref/{short}.p1.png'
    for p in st['pages']:
        n=p['n']
        if n<2 and not P1: continue
        if n>1 and P1: continue
        dst=f'{out}/p{n}.png'; fx=fixes.get(sid,{}).get(str(n),'')
        if os.path.exists(dst):
            if fx and not os.path.exists(f'{out}/p{n}.{SUF}.png'): os.replace(dst,f'{out}/p{n}.{SUF}.png')
            else: continue
        note=(p.get('picture') or {}).get('focus','')
        refs=[p1]+([f'{out}/p{n-1}.png'] if n>2 and os.path.exists(f'{out}/p{n-1}.png') else [])+[pip]
        if n==1:
            refs=[p1]+([f'{out}/p2.png'] if os.path.exists(f'{out}/p2.png') else [])+[pip]
        names=('image 1 = a rough stage reference picture for this book (keep its backdrop, colours, light and materials; add what the sentence says); '+('image 2 = page 2 of this same book (keep the character and style); image 3' if len(refs)==3 else 'image 2')+' = PIP, the pink axolotl character reference') if n==1 else 'image 1 = page 1 of this same book; '+('image 2 = the previous page of this book; image 3' if len(refs)==3 else 'image 2')+' = PIP, the pink axolotl character reference (use Pip only if this page shows a character)'
        prompt=(f'You MUST call the image_generation tool (do not just answer) exactly ONCE to paint page {n} of a children\'s picture book. Do not write code, do not run shell commands, do not create or edit files. After the image is generated reply with the single word DONE.\n\n'
        f'The attached references, in order: {names}.\n'
        f'PAGE SENTENCE: "{p["text"]}"\n'+(f'Intent note (Korean): {note}\n' if note else '')+
        'Paint ONLY what the sentence says (the objects, counts, colors and actions in it), as one clear opaque landscape scene (1536x1024), thick cut-paper and needle-felt papercraft look, warm key light from the upper left.\n'+
        (f'FIX THIS TIME (the previous attempt failed): {fx}\n' if fx else '')+'CONSISTENCY (most important): keep exactly the same stage as image 1 — the same backdrop (sky/hills or table/wall), the same colors, the same light and the same camera distance — and the same character designs, outfits and object designs as in the references. Nothing new that the sentence does not mention.\n'
        'The speaking child "I" in the sentence is Pip, the pink axolotl. No text, letters, numbers or logos anywhere. No human faces or humans. No frame, no border, no white strip; the whole canvas is the scene.')
        pf=f'{HERE}/logs/{sid}-p{n}.prompt.txt'; open(pf,'w',encoding='utf8').write(prompt)
        args=['codex','exec','--skip-git-repo-check','-s','read-only']+sum([['-i',r] for r in refs],[])+['-']
        log=f'{HERE}/logs/{sid}-p{n}.log'; t0=time.time()
        with open(pf,'rb') as f, open(log,'wb') as l: subprocess.run(args,stdin=f,stdout=l,stderr=subprocess.STDOUT,shell=True)
        t=open(log,encoding='utf8',errors='replace').read(); m=re.search(r'session id: (\S+)',t)
        img=sorted(glob.glob(f'{cx}/generated_images/{m.group(1)}/*.png')) if m else []
        if img: shutil.copy(img[-1],dst)
        open(f'{HERE}/gen-runs.jsonl','a',encoding='utf8').write(json.dumps({'story':sid,'page':n,'sec':round(time.time()-t0,1),'ok':bool(img),'fix':bool(fx)},ensure_ascii=False)+'\n')
        print('ok' if img else 'FAIL',sid,n,flush=True)

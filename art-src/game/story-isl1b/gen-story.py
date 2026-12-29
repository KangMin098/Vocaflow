# art-src/game/story-isl1b/gen-story.py — 섬 1 옛 쪽 그림을 지금의 핍으로 다시 그린다(그림 파일만 · 활동·정답·순서는 건드리지 않는다).
# 1쪽: 핍 기준 + 옛 1쪽(장면·물건) · 2쪽~: 새 1쪽 + 앞 쪽 + 핍 + 옛 같은 쪽(장면·물건·수·색을 그대로 가져오는 기준).
# 사용: python gen-story.py <이야기 id(예 sky-things)>[,..]    출력 <id>/p<n>.png · 기록 gen-runs.jsonl
import json,os,subprocess,sys,shutil,glob,re,time
HERE=os.path.dirname(os.path.abspath(__file__)); GAME=os.path.dirname(HERE)
OLD=os.path.normpath(HERE+'/../../../../Vocaflow-play-integration/art-src/game/story')
PAGES=json.load(open(f'{HERE}/pages.json',encoding='utf8')); FX=os.environ.get('FIXES','fixes.json'); SUF=os.environ.get('SUF','r1'); fixes=json.load(open(f'{HERE}/{FX}',encoding='utf8')) if os.path.exists(f'{HERE}/{FX}') else {}
cx=os.environ.get('CODEX_HOME') or os.path.expanduser('~/.codex'); pip=f'{HERE}/ref/ref-pip.png'
PIP='PIP, the current hero design: a pink felt axolotl with six leaf-like gills, rosy cheeks, a green striped beanie with a pink leaf on top, a yellow vest and navy shorts (use exactly this outfit and look; the old pictures show an older blue-shirt version that must NOT be used)'
for sid in sys.argv[1].split(','):
    out=f'{HERE}/{sid}'; os.makedirs(out,exist_ok=True)
    for p in PAGES[sid]:
        n=p['n']; dst=f'{out}/p{n}.png'; fx=fixes.get(sid,{}).get(str(n),'')
        if os.path.exists(dst):
            if fx and not os.path.exists(f'{out}/p{n}.{SUF}.png'): os.replace(dst,f'{out}/p{n}.{SUF}.png')
            else: continue
        old=f'{OLD}/unit-fit-{sid}/p{n}.png'
        if n==1: refs=[pip,old]; names=f'image 1 = {PIP}; image 2 = the OLD page 1 of this book (keep its scene, objects, counts, colours and action; only redo the character design and the look)'
        else:
            prev=f'{out}/p{n-1}.png'; refs=[f'{out}/p1.png']+([prev] if n>2 and os.path.exists(prev) else [])+[pip,old]
            k=len(refs)
            names=('image 1 = NEW page 1 of this book (the stage, light, materials, palette to keep); '+(f'image 2 = the NEW previous page; image 3 = {PIP}; ' if k==4 else f'image 2 = {PIP}; ')+f'image {k} = the OLD version of this page (keep its scene, objects, counts, colours and action; redo only the character design and look to match the new pages)')
        prompt=(f'You MUST call the image_generation tool (do not just answer) exactly ONCE to repaint page {n} of a children\'s picture book. Do not write code, do not run shell commands, do not create or edit files. After the image is generated reply with the single word DONE.\n\n'
        f'The attached references, in order: {names}.\nPAGE SENTENCE: "{p["text"]}"\n'
        'Paint ONLY what the sentence says (the objects, counts, colours and actions in it), as one clear opaque landscape scene (1536x1024), thick cut-paper and needle-felt papercraft look, warm key light from the upper left. If the sentence has a speaker "I" or a character, it is Pip.\n'
        +(f'FIX THIS TIME (the previous attempt failed): {fx}\n' if fx else '')+
        'CONSISTENCY (most important): the same stage, colours, light and camera distance as the new page 1; the same Pip design on every page. Nothing new that the sentence does not mention. No text, letters, numbers or logos anywhere. No human faces or humans. No frame, no border, no white strip; the whole canvas is the scene.')
        pf=f'{HERE}/logs/{sid}-p{n}.prompt.txt'; open(pf,'w',encoding='utf8').write(prompt)
        args=['codex','exec','--skip-git-repo-check','-s','read-only']+sum([['-i',r] for r in refs],[])+['-']
        log=f'{HERE}/logs/{sid}-p{n}.log'; t0=time.time()
        with open(pf,'rb') as f, open(log,'wb') as l: subprocess.run(args,stdin=f,stdout=l,stderr=subprocess.STDOUT,shell=True)
        t=open(log,encoding='utf8',errors='replace').read(); m=re.search(r'session id: (\S+)',t)
        img=sorted(glob.glob(f'{cx}/generated_images/{m.group(1)}/*.png')) if m else []
        if img: shutil.copy(img[-1],dst)
        open(f'{HERE}/gen-runs.jsonl','a',encoding='utf8').write(json.dumps({'story':sid,'page':n,'sec':round(time.time()-t0,1),'ok':bool(img),'fix':bool(fx)},ensure_ascii=False)+'\n')
        print('ok' if img else 'FAIL',sid,n,flush=True)

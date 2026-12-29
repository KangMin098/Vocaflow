# art-src/game/story-isl3/gen-story.py — 한 편의 2쪽~끝쪽을 Codex 로 차례로 그린다(첫 쪽이 무대·빛·재질 기준). 사용: python gen-story.py <id>  (id = 접두 unit-fit- 뺀 것)
import json,os,subprocess,sys,shutil,glob,re
sys.path.insert(0,os.path.dirname(__file__)); from stories import load
sid=sys.argv[1]
if any(x in sid for x in ('-l14-','-l15-')) and not os.environ.get('ALL'): print('skip (D3 몫: 레벨 14~15)',sid); sys.exit(0)
first=int(sys.argv[2]) if len(sys.argv)>2 else 2
S=load()[sid]; HERE=os.path.dirname(os.path.abspath(__file__)); GAME=os.path.dirname(HERE)
out=f'{HERE}/{sid}'; os.makedirs(out,exist_ok=True); os.makedirs(f'{HERE}/logs',exist_ok=True)
p1=f'{GAME}/story/{sid}/p1.png'; pip=f'{GAME}/ref/ref-pip.png'
cx=os.environ.get('CODEX_HOME') or os.path.expanduser('~/.codex')
for p in S['pages']:
    n=p['n']
    if n<first: continue
    dst=f'{out}/p{n}.png'
    fx=(json.load(open(f'{HERE}/fixes.json',encoding='utf8')) if os.path.exists(f'{HERE}/fixes.json') else {}).get(sid,{}).get(str(n),'')
    if os.path.exists(dst):
        if fx and not os.path.exists(f'{out}/p{n}.r1.png'): os.replace(dst,f'{out}/p{n}.r1.png')
        else: continue
    note=(p.get('picture') or {}).get('focus','')
    refs=[p1]+([f'{out}/p{n-1}.png'] if n>2 and os.path.exists(f'{out}/p{n-1}.png') else [])+[pip]
    names='image 1 = page 1 of this same book; '+('image 2 = the previous page of this book; image 3' if len(refs)==3 else 'image 2')+' = PIP, the pink axolotl character reference (use Pip only if this page shows a character)'
    prompt=(f'You MUST call the image_generation tool (do not just answer) exactly ONCE to paint page {n} of a children\'s picture book. Do not write code, do not run shell commands, do not create or edit files. After the image is generated reply with the single word DONE.\n\n'
    f'The attached references, in order: {names}.\n'
    f'PAGE SENTENCE: "{p["text"]}"\n'+(f'Intent note (Korean): {note}\n' if note else '')+
    'Paint ONLY what the sentence says (the objects, counts, colors and actions in it), as one clear opaque landscape scene (1536x1024), thick cut-paper and needle-felt papercraft look, warm key light from the upper left.\n'+
    (f'FIX THIS TIME (the previous attempt failed): {fx}'+chr(10) if fx else '')+'CONSISTENCY (most important): keep exactly the same stage as image 1 — the same backdrop (sky/hills or table/wall), the same colors, the same light and the same camera distance — and the same character designs, outfits and object designs as in the references (same red cup, same bread, same box, same family members). Nothing new that the sentence does not mention.\n'
    'No text, letters, numbers or logos anywhere. No human faces or humans (characters are the felt axolotls and objects). No frame, no border, no white strip; the whole canvas is the scene.')
    pf=f'{HERE}/logs/{sid}-p{n}.prompt.txt'; open(pf,'w',encoding='utf8').write(prompt)
    args=['codex','exec','--skip-git-repo-check','-s','read-only']+sum([['-i',r] for r in refs],[])+['-']
    log=f'{HERE}/logs/{sid}-p{n}.log'
    with open(pf,'rb') as f, open(log,'wb') as l: subprocess.run(args,stdin=f,stdout=l,stderr=subprocess.STDOUT,shell=True)
    t=open(log,encoding='utf8',errors='replace').read(); m=re.search(r'session id: (\S+)',t)
    img=sorted(glob.glob(f'{cx}/generated_images/{m.group(1)}/*.png')) if m else []
    if img: shutil.copy(img[-1],dst); print('ok',sid,n,flush=True)
    else: print('FAIL',sid,n,flush=True)

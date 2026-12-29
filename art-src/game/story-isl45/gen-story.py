# art-src/game/story-isl45/gen-story.py <story_id> [첫 쪽] — 섬 4·5 한 편을 Codex 로 1쪽부터 그린다. 주인공 Bix = ref/bix 참조 그림.
# 1쪽은 참조 그림만으로 세우고, 2쪽부터 1쪽(+앞 쪽)을 기준으로 같은 무대·빛·인물.
import json,os,subprocess,sys,shutil,glob,re
sys.path.insert(0,os.path.dirname(__file__)); from stories import load
sid=sys.argv[1]; first=int(sys.argv[2]) if len(sys.argv)>2 else 1
S=load()[sid]; HERE=os.path.dirname(os.path.abspath(__file__)); GAME=os.path.dirname(HERE)
out=f'{HERE}/{sid}'; os.makedirs(out,exist_ok=True)
cx=os.environ.get('CODEX_HOME') or os.path.expanduser('~/.codex')
R=f'{GAME}/ref/bix'; bix=[f'{R}/cast-bix.jpg',f'{R}/ref-bix-poses.jpg',f'{R}/ref-bix-turn.jpg']
LOOK='BIX: a purple tapir-like explorer (NOT human): long soft snout, goggles worn on the brow, pale cheek patches with pink blush, cream-edged round ears, spiky dark mane, body #986A7A, cream shirt with a green pocket vest and an orange neckerchief, brown shorts, orange-red boots, a small magnifying glass on the belt. Head to body about 1:1.4. Exactly the designs of the character sheet reference images.'
fixes=json.load(open(f'{HERE}/fixes.json',encoding='utf8')) if os.path.exists(f'{HERE}/fixes.json') else {}
for p in S['page_list']:
    n=p['page']
    if n<first: continue
    dst=f'{out}/p{n}.png'; fx=fixes.get(sid,{}).get(str(n),'')
    if os.path.exists(dst):
        if fx and not os.path.exists(f'{out}/p{n}.r1.png'): os.replace(dst,f'{out}/p{n}.r1.png')
        else: continue
    refs=list(bix)
    names='images 1-3 = character sheet and poses of BIX (the hero)'
    if n==1 and os.path.exists(f'{out}/p1.r1.png'):
        refs=[f'{out}/p1.r1.png']+bix; names='image 1 = the CURRENT page 1: keep its stage, Bix, colors and light exactly and only apply the change; images 2-4 = character sheet and poses of BIX'
    if n>1 and os.path.exists(f'{out}/p1.png'):
        refs=[f'{out}/p1.png']+([f'{out}/p{n-1}.png'] if n>2 and os.path.exists(f'{out}/p{n-1}.png') else [])+bix
        k=len(refs)-3
        names=('image 1 = page 1 of this same book'+('; image 2 = the previous page' if k==2 else '')+f'; images {k+1}-{k+3} = character sheet and poses of BIX')
    hero=' Bix (the hero, "I" in the sentence) is in the picture.' if p.get('hero_in_picture') else ' Bix is not necessarily in the picture.'
    prompt=(f'You MUST call the image_generation tool (do not just answer) exactly ONCE to paint page {n} of a children\'s picture book. Do not write code, do not run shell commands, do not create or edit files. After the image is generated reply with the single word DONE.\n\n'
    f'The attached references, in order: {names}.\n{LOOK}\n'
    f'PAGE SENTENCE: "{p["text"]}"  KEY WORDS to show clearly: {", ".join(p["words"])}.{hero}\n'
    'Paint ONLY what the sentence says, as one clear opaque landscape scene (1536x1024). Level-2 craft: thick cut-paper and needle-felt papercraft with layered clothing, small props and one soft layered shadow; warm key light from the upper left.\n'
    +(f'FIX THIS TIME: {fx}\n' if fx else '')
    +('CONSISTENCY (most important): same stage/backdrop, colors, light and camera distance as image 1, same Bix design, same object designs. Nothing the sentence does not mention.\n' if n>1 else 'Set a simple, clear stage that later pages will reuse.\n')
    +'No text, letters, numbers or logos anywhere. No humans or human faces (the hero is the purple tapir Bix, others are animals or objects). No frame, no border; the whole canvas is the scene. Do not copy any existing character or brand.')
    pf=f'{HERE}/logs/{sid}-p{n}.prompt.txt'; open(pf,'w',encoding='utf8').write(prompt)
    log=f'{HERE}/logs/{sid}-p{n}.log'
    with open(pf,'rb') as f, open(log,'wb') as l: subprocess.run(['codex','exec','--skip-git-repo-check','-s','read-only']+sum([['-i',r] for r in refs],[])+['-'],stdin=f,stdout=l,stderr=subprocess.STDOUT,shell=True)
    m=re.search(r'session id: (\S+)',open(log,encoding='utf8',errors='replace').read())
    img=sorted(glob.glob(f'{cx}/generated_images/{m.group(1)}/*.png')) if m else []
    if img: shutil.copy(img[-1],dst); print('ok',sid,n,flush=True)
    else:
        print('FAIL',sid,n,flush=True)
        if n==1: break

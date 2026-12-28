# art-src/game/story-own/gen-book.py <book_id> [첫 쪽] — 새 책 한 권을 Codex 로 1쪽부터 그린다.
# 캐릭터 책: ref/cast 의 그 캐릭터 시트가 주인공. 단계 4 책: 사람 얼굴 없이 이름 없는 둥근 펠트 동물로(1쪽에서 정한 모습을 끝까지).
import json,os,subprocess,sys,shutil,glob,re
sys.path.insert(0,os.path.dirname(__file__)); from stories import load,heroes
sid=sys.argv[1]; first=int(sys.argv[2]) if len(sys.argv)>2 else 1
B=load()[sid]; H=heroes(); HERE=os.path.dirname(os.path.abspath(__file__)); GAME=os.path.dirname(HERE)
out=f'{HERE}/{sid}'; os.makedirs(out,exist_ok=True); os.makedirs(f'{HERE}/logs',exist_ok=True)
cx=os.environ.get('CODEX_HOME') or os.path.expanduser('~/.codex')
LEVEL={1:'Level-1 craft: simple thick felt and cut-paper shapes, one flat color per part, very little detail, soft shadow only under feet.',
2:'Level-2 craft: thick cut-paper and needle-felt with layered clothing, small props and one soft layered shadow.',
3:'Level-3 craft: rich needle-felt, woven cloth, satin and metal-thread materials, small lit details, glowing light sources and soft rim light.'}
fixes=json.load(open(f'{HERE}/fixes.json',encoding='utf8')) if os.path.exists(f'{HERE}/fixes.json') else {}
who=B.get('who'); hero=H.get(who) if who else None
if hero:
    sheet=f'{GAME}/ref/cast/'+os.path.basename(hero['sheet']); grp=hero['group']
    sheets=[sheet]
    LOOK=f'HERO: {hero["look"]} Follow exactly the designs, colors and anchors of the character sheet reference image (the hero is an animal character, NOT human).'
    lvl=LEVEL[grp]; subject='the hero'
else:
    sheets=[]; grp=2; lvl=LEVEL[2]
    LOOK='PEOPLE: this story has human roles, but draw every person as a plain generic round felt animal character (no human faces, no human skin), each with one clearly different species and clothing color. Decide each character on page 1 and keep the same look in every page. Never copy any existing character.'
for p in B['page_list']:
    n=p['page']
    if n<first: continue
    dst=f'{out}/p{n}.png'; fx=fixes.get(sid,{}).get(str(n),'')
    if os.path.exists(dst):
        if fx and not os.path.exists(f'{out}/p{n}.r1.png'): os.replace(dst,f'{out}/p{n}.r1.png')
        else: continue
    pg=[f'{GAME}/ref/cast/'+os.path.basename(r) for r in p.get('refs',[])][:8] or sheets
    pg=[r for r in pg if os.path.exists(r)] or sheets; sheets=pg
    who_names=', '.join(os.path.basename(r).replace('cast-','').replace('pip-stages','pip')[:-4] for r in pg)
    refs=list(sheets); names=f'the character sheets, in order: {who_names} (first = the hero)' if sheets else 'no reference images'
    if n==1 and os.path.exists(f'{out}/p1.r1.png'):
        refs=[f'{out}/p1.r1.png']+sheets; names='image 1 = the CURRENT page 1: keep its stage, characters, colors and light exactly and only apply the change'+(f'; then the character sheets: {who_names}' if sheets else '')
    if n>1 and os.path.exists(f'{out}/p1.png'):
        pre=[f'{out}/p1.png']+([f'{out}/p{n-1}.png'] if n>2 and os.path.exists(f'{out}/p{n-1}.png') else [])
        refs=pre+sheets
        names='image 1 = page 1 of this same book'+('; image 2 = the previous page' if len(pre)==2 else '')+(f'; then the character sheets: {who_names} (first = the hero)' if sheets else '')
    prompt=(f'You MUST call the image_generation tool (do not just answer) exactly ONCE to paint page {n} of a children\'s picture book. Do not write code, do not run shell commands, do not create or edit files. After the image is generated reply with the single word DONE.\n\n'
    f'The attached references, in order: {names}.\n{LOOK}\n'
    f'PAGE SENTENCE: "{p["text"]}"\nPAGE SCENE (Korean notes from the author, follow them): {p["draw"]}\n'
    f'Paint ONLY what the sentence and scene say, as one clear opaque landscape scene (1536x1024). {lvl} Warm key light from the upper left.\n'
    +(f'FIX THIS TIME: {fx}\n' if fx else '')
    +('CONSISTENCY (most important): same stage/backdrop, colors, light and camera distance as image 1, same character designs, same object designs. Nothing the sentence does not mention.\n' if n>1 else 'Set a simple, clear stage that later pages will reuse.\n')
    +'No text, letters, numbers or logos anywhere (clocks and signs stay blank or use plain marks). No human faces. No frame, no border; the whole canvas is the scene. Do not copy any existing character, picture book or brand.')
    pf=f'{HERE}/logs/{sid}-p{n}.prompt.txt'; open(pf,'w',encoding='utf8').write(prompt)
    log=f'{HERE}/logs/{sid}-p{n}.log'
    with open(pf,'rb') as f, open(log,'wb') as l: subprocess.run(['codex','exec','--skip-git-repo-check','-s','read-only']+sum([['-i',r] for r in refs],[])+(['-'] ),stdin=f,stdout=l,stderr=subprocess.STDOUT,shell=True)
    m=re.search(r'session id: (\S+)',open(log,encoding='utf8',errors='replace').read())
    img=sorted(glob.glob(f'{cx}/generated_images/{m.group(1)}/*.png')) if m else []
    if img: shutil.copy(img[-1],dst); print('ok',sid,n,flush=True)
    else:
        print('FAIL',sid,n,flush=True)
        if n==1: break

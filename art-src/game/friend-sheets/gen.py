# art-src/game/friend-sheets/gen.py <isl-k> <a|b>... — 친구 한 명·한 모습의 몸짓 다섯(쉬기·인사·기쁨·말하기·놀람) 시트 한 장(3x2, 투명 바탕). 참조 = C:/vf-raw/friend-ref. 원본 = C:/vf-raw/friend-sheet.
import json,os,subprocess,sys,shutil,glob,re
HERE=os.path.dirname(os.path.abspath(__file__)); OUT='C:/vf-raw/friend-sheet'; os.makedirs(f'{HERE}/logs',exist_ok=True)
cx=os.environ.get('CODEX_HOME') or os.path.expanduser('~/.codex')
fx=json.load(open(f'{HERE}/fixes.json',encoding='utf8')) if os.path.exists(f'{HERE}/fixes.json') else {}
for a in sys.argv[1:]:
    fid,form=a.rsplit(':',1); dst=f'{OUT}/{fid}-{form}.png'; key=f'{fid}-{form}'
    if os.path.exists(dst) and os.path.getsize(dst)>0 and not fx.get(key): continue
    refs=[f'C:/vf-raw/friend-ref/{fid}-{form}.png']+([f'C:/vf-raw/friend-ref/{fid}-{"b" if form=="a" else "a"}.png'])
    prompt=('You MUST call the image_generation tool (do not just answer) exactly ONCE to create the picture described below. Do not write code, do not run shell commands, do not create or edit files. After the image is generated reply with the single word DONE.\n\n'
    'Image 1 is the exact character design to draw (a cute bright anime-style fantasy creature, NOT human). Image 2 is the same creature in its other life stage, only to show it is the same being; draw the stage of image 1.\n'
    'Create ONE landscape image 3:2 containing a 3 columns x 2 rows grid of equal cells. Each of the first FIVE cells shows the SAME creature, whole body, same scale, same camera distance (front three-quarter view), feet or base on the same invisible ground line inside the cell, centred, filling about 75% of the cell height, with generous empty margin on every side so nothing touches a cell edge or another cell. Keep outline, colours, face, props and proportions identical to image 1 in every cell; only the pose and expression change. '
    'CELLS left to right, top to bottom: 1. resting: standing relaxed and calm, small gentle smile 2. greeting: one hand or limb raised in a friendly hello, bright smile 3. joy: happy jump or arms up, eyes sparkling, big open smile 4. talking: facing the viewer mid-speech with open mouth and a small explaining gesture 5. surprise: wide eyes, small open mouth, startled lean back, hands up 6. (leave this cell completely empty). '
    'Same clear line art, stepped cel shading and bright colours as image 1. BACKGROUND: fully transparent (real alpha channel), no white backing, no ground shadow, no shapes in the gutters, nothing crosses between cells. No text, no letters, no numbers, no logos, no human faces. Do not make it resemble any existing game, anime or brand character.\n'
    +(f'FIX THIS TIME: {fx[key]}\n' if fx.get(key) else ''))
    pf=f'{HERE}/logs/{key}.prompt.txt'; open(pf,'w',encoding='utf8').write(prompt); log=f'{HERE}/logs/{key}.log'
    with open(pf,'rb') as f, open(log,'wb') as l: subprocess.run(['codex','exec','--skip-git-repo-check','-s','read-only']+sum([['-i',r] for r in refs],[])+['-'],stdin=f,stdout=l,stderr=subprocess.STDOUT,shell=True)
    m=re.search(r'session id: (\S+)',open(log,encoding='utf8',errors='replace').read())
    img=sorted(glob.glob(f'{cx}/generated_images/{m.group(1)}/*.png')) if m else []
    if img: shutil.copy(img[-1],dst); print('ok',key,flush=True)
    else: print('FAIL',key,flush=True)

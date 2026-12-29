# art-src/game/keepers/sheet.py <이름>... — 등대지기 낱장 시트 한 장(2x2 투명: rest · greet · talk · joy). 참조 = C:/vf-raw/keeper/ref/<이름>.png → 원본 C:/vf-raw/keeper/sheet/<이름>.png (저장소 밖).
import os,subprocess,sys,shutil,glob,re,json
HERE=os.path.dirname(os.path.abspath(__file__)); OUT='C:/vf-raw/keeper/sheet'; os.makedirs(OUT,exist_ok=True)
cx=os.environ.get('CODEX_HOME') or os.path.expanduser('~/.codex')
fx=json.load(open(f'{HERE}/fixes.json',encoding='utf8')) if os.path.exists(f'{HERE}/fixes.json') else {}
for n in sys.argv[1:]:
    dst=f'{OUT}/{n}.png'
    if os.path.exists(dst) and os.path.getsize(dst)>0 and not fx.get(n): continue
    prompt=('You MUST call the image_generation tool (do not just answer) exactly ONCE. Do not write code, run shell commands or create files. After the image is generated reply with the single word DONE.\n\n'
    'Image 1 is the exact character design (a cute bright anime-style fantasy creature, NOT human). Create ONE landscape image 3:2 containing a 2 columns x 2 rows grid of four equal cells. Each cell shows the SAME creature, whole body, same scale, same camera distance (front three-quarter view), centred in its cell with clear empty space around it, nothing touching the cell edges or crossing between cells. '
    'CELLS left to right, top to bottom: '+(os.environ.get('CELLS') or '1. resting: calm and relaxed, gentle smile 2. greeting: a friendly hello with a limb/fin/wing raised, warm smile 3. talking: facing the viewer, mouth open as if explaining something kindly, one limb gesturing 4. joy: delighted, happy open smile, sparkling eyes, a little celebratory lift (feet/body stays near the ground line). ')+''
    'Same clear line art, stepped cel shading and bright colours as image 1; exactly the same design in every cell. BACKGROUND: fully transparent (real alpha channel), no white backing, no ground shadow, no shapes in the gutters. No text, letters, numbers or logos. Do not copy or resemble any existing game, anime, film or brand character.\n'
    +(f'FIX THIS TIME: {fx[n]}\n' if fx.get(n) else ''))
    pf=f'{HERE}/logs/sheet-{n}.prompt.txt'; open(pf,'w',encoding='utf8').write(prompt); log=pf.replace('.prompt.txt','.log')
    for _t in range(3):
        with open(pf,'rb') as f, open(log,'wb') as l: subprocess.run(['codex','exec','--skip-git-repo-check','-s','read-only','-i',f'C:/vf-raw/keeper/ref/{n}.png','-'],stdin=f,stdout=l,stderr=subprocess.STDOUT,shell=True)
        m=re.search(r'session id: (\S+)',open(log,encoding='utf8',errors='replace').read())
        img=sorted(glob.glob(f'{cx}/generated_images/{m.group(1)}/*.png')) if m else []
        if img: shutil.copy(img[-1],dst); print('ok',n,flush=True); break
    else: print('FAIL',n,flush=True)

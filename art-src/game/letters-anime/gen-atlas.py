# art-src/game/letters-anime/gen-atlas.py [cardFront cardBack peg] — 섬 1 글자 카드 아틀라스(papercut/letters/letters-atlas.webp)의 펠트 결 세 조각(cardFront · cardBack · peg)을 애니 결로 다시 그린다. 같은 칸 · 같은 크기(letters-atlas.json 그대로) → deliver-atlas.py.
# 출력 play-raw/d1/letters-anime/<조각>.png(투명) · 옛 아틀라스는 play-raw/d1/letters-anime/letters-atlas.old.webp 에 보관. 환경 FIXES=fixes.json ONLY=1.
import json,os,subprocess,sys,shutil,glob,re
from PIL import Image
HERE=os.path.dirname(os.path.abspath(__file__)); RAW=os.environ.get('RAW','D:/workspace/projects/vocaflow/play-raw/d1'); OUT=f'{RAW}/letters-anime'; os.makedirs(OUT,exist_ok=True); os.makedirs(f'{HERE}/logs',exist_ok=True)
A=os.path.abspath(f'{HERE}/../../../apps/web/public/kids/papercut/letters/letters-atlas.webp')
OLD=f'{OUT}/letters-atlas.old.webp'
if not os.path.exists(OLD): shutil.copy(A,OLD)
FR={'cardFront':(0,0,612,578),'cardBack':(616,0,612,578),'peg':(1232,0,78,142)}
cx=os.environ.get('CODEX_HOME') or os.path.expanduser('~/.codex')
fxf=f"{HERE}/{os.environ.get('FIXES','fixes.json')}"; fx=json.load(open(fxf,encoding='utf8')) if os.path.exists(fxf) else {}
ONLY=os.environ.get('ONLY')=='1'
T={'cardFront':'a blank rounded-square letter card, plain warm cream colour on its face with a thin white rim around it, front side, completely empty (nothing drawn on the face)',
'cardBack':'the back side of a rounded-square letter card: a coral-red outer frame and an inner salmon-pink panel with a neat 4x4 grid of round cream dots (alternating big and small dots)',
'peg':'a small upright wooden peg: a short vertical rounded wooden block with a darker vertical groove and a blue-grey band wrapped around its upper part'}
names=sys.argv[1:] or list(T)
atlas=Image.open(OLD).convert('RGBA')
for k in names:
    if ONLY and k not in fx: continue
    dst=f'{OUT}/{k}.png'
    if os.path.exists(dst) and os.path.getsize(dst)>0 and not fx.get(k): continue
    x,y,w,h=FR[k]; tile=atlas.crop((x,y,x+w,y+h)); bg=Image.new('RGBA',tile.size,(255,255,255,255)); bg.alpha_composite(tile); rp=f'{OUT}/_ref-{k}.png'; bg.convert('RGB').save(rp)
    prompt=('You MUST call the image_generation tool (do not just answer) exactly ONCE. Do not write code, run shell commands or create files. After the image is generated reply with the single word DONE.\n\n'
    f'The reference image is a game prop drawn in an old felt / fuzzy-fabric look: {T[k]}. Redraw EXACTLY the same prop - same shape, proportions, colours and layout - as a smooth glossy bright Japanese-anime sticker-style illustration: clean dark-brown outline, stepped cel shading, a soft highlight, NO fuzzy felt texture. The prop fills the canvas with a small even margin, same aspect ratio as the reference.\n'
    'BACKGROUND: fully transparent (real alpha channel), no ground shadow, nothing else in the frame. No text, letters, numbers or logos anywhere. Do not copy or resemble any existing game, anime, film or brand character.\n'
    +(f'FIX THIS TIME: {fx[k]}\n' if fx.get(k) else ''))
    pf=f'{HERE}/logs/{k}.prompt.txt'; open(pf,'w',encoding='utf8').write(prompt); log=pf.replace('.prompt.txt','.log')
    for _t in range(3):
        with open(pf,'rb') as fh, open(log,'wb') as l: subprocess.run(['codex','exec','--skip-git-repo-check','-s','read-only','-i',rp,'-'],stdin=fh,stdout=l,stderr=subprocess.STDOUT,shell=True)
        m=re.search(r'session id: (\S+)',open(log,encoding='utf8',errors='replace').read())
        img=sorted(glob.glob(f'{cx}/generated_images/{m.group(1)}/*.png')) if m else []
        if img: shutil.copy(img[-1],dst); print('ok',k,flush=True); break
    else: print('FAIL',k,flush=True)

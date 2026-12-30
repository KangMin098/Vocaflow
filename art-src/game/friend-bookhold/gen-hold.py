# art-src/game/friend-bookhold/gen-hold.py <이름>... — 자란 모습(b)의 친구가 「책을 두 손에 들고 내미는」 낱장 한 장(투명 바탕). 참조 = friend/<이름>/b-rest.webp. 출력 play-raw/d1/friend-bookhold/<이름>.png → deliver-hold.py 가 friend/<이름>/b-book.webp 640² (발 y 와 가운데를 b-rest 에 맞춤).
# 환경 FIXES=fixes-hold.json ONLY=1 (키 = 이름).
import json,os,subprocess,sys,shutil,glob,re
from PIL import Image
HERE=os.path.dirname(os.path.abspath(__file__)); RAW=os.environ.get('RAW','D:/workspace/projects/vocaflow/play-raw/d1')
P=os.path.abspath(f'{HERE}/../../../apps/web/public/kids/papercut/friend'); OUT=f'{RAW}/friend-bookhold'; os.makedirs(OUT,exist_ok=True); os.makedirs(f'{HERE}/logs',exist_ok=True)
cx=os.environ.get('CODEX_HOME') or os.path.expanduser('~/.codex')
fxf=f"{HERE}/{os.environ.get('FIXES','fixes-hold.json')}"; fx=json.load(open(fxf,encoding='utf8')) if os.path.exists(fxf) else {}
ONLY=os.environ.get('ONLY')=='1'
for n in [x.lower() for x in sys.argv[1:]]:
    if ONLY and n not in fx: continue
    dst=f'{OUT}/{n}.png'
    if os.path.exists(dst) and os.path.getsize(dst)>0 and not fx.get(n): continue
    im=Image.open(f'{P}/{n}/b-rest.webp').convert('RGBA'); bg=Image.new('RGBA',im.size,(236,232,222,255)); bg.alpha_composite(im); rp=f'{OUT}/_rest-{n}.png'; bg.convert('RGB').save(rp)
    prompt=('You MUST call the image_generation tool (do not just answer) exactly ONCE. Do not write code, run shell commands or create files. After the image is generated reply with the single word DONE.\n\n'
    'The reference image is a children\'s-book creature standing in a resting pose. Redraw EXACTLY the same creature (same face, body, outfit, colours, props, proportions, line style and the same body size and position in the frame, standing on the same ground spot) with ONE change: it holds a closed picture book (plain cover with a small simple star shape, NO text, no letters) with both hands/paws/fins in front of its body and holds it out toward the viewer, a friendly happy smile, as if offering the book. The book is about as wide as the creature\'s head. If the creature has no hands, hold the book with whatever limbs, fins, tentacles or tail it has, keeping its anatomy.\n'
    'BACKGROUND: fully transparent (real alpha channel), no ground shadow, nothing else in the frame. No text, letters, numbers or logos anywhere. Do not copy or resemble any existing game, anime, film or brand character.\n'
    +(f'FIX THIS TIME: {fx[n]}\n' if fx.get(n) else ''))
    pf=f'{HERE}/logs/hold-{n}.prompt.txt'; open(pf,'w',encoding='utf8').write(prompt); log=pf.replace('.prompt.txt','.log')
    for _t in range(3):
        with open(pf,'rb') as fh, open(log,'wb') as l: subprocess.run(['codex','exec','--skip-git-repo-check','-s','read-only','-i',rp,'-'],stdin=fh,stdout=l,stderr=subprocess.STDOUT,shell=True)
        m=re.search(r'session id: (\S+)',open(log,encoding='utf8',errors='replace').read())
        img=sorted(glob.glob(f'{cx}/generated_images/{m.group(1)}/*.png')) if m else []
        if img: shutil.copy(img[-1],dst); print('ok',n,flush=True); break
    else: print('FAIL',n,flush=True)

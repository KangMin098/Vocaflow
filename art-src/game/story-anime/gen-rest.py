# art-src/game/story-anime/gen-rest.py <번호,번호,...> — 섬 1~3 이야기 쪽 가운데 다시 그리지 않은 쪽(redraw=only_if_friend_drawn) 245쪽의 그림 159장(같은 그림을 여러 쪽이 씀) 중 옛 종이·찰흙 결이 눈에 띄는 것을 애니 결로 다시 그린다.
# 참조 = 옛 그림(play-raw/d1/story-rest/<sha>.webp · DB 의 book-reader-assets 공개 주소에서 받음). 출력 play-raw/d1/story-rest/new/<sha>.png → deliver-rest.py. 환경 FIXES=fixes-rest.json ONLY=1(키 = 번호).
import json,os,subprocess,sys,shutil,glob,re
from PIL import Image
HERE=os.path.dirname(os.path.abspath(__file__)); RAW=os.environ.get('RAW','D:/workspace/projects/vocaflow/play-raw/d1')
R=f'{RAW}/story-rest'; OUT=f'{R}/new'; os.makedirs(OUT,exist_ok=True); os.makedirs(f'{HERE}/logs',exist_ok=True)
U=json.load(open(f'{R}/uniq.json'))
cx=os.environ.get('CODEX_HOME') or os.path.expanduser('~/.codex')
fxf=f"{HERE}/{os.environ.get('FIXES','fixes-rest.json')}"; fx=json.load(open(fxf,encoding='utf8')) if os.path.exists(fxf) else {}
ONLY=os.environ.get('ONLY')=='1'
for k in [int(x) for x in sys.argv[1].split(',')]:
    sha=U[k]; dst=f'{OUT}/{sha}.png'
    if ONLY and str(k) not in fx: continue
    if os.path.exists(dst) and os.path.getsize(dst)>0 and not fx.get(str(k)): continue
    old=Image.open(f'{R}/{sha}.webp'); bg=Image.new('RGBA',old.size,(255,255,255,255)); bg.alpha_composite(old.convert('RGBA')); rp=f'{OUT}/_old{k}.png'; bg.convert('RGB').save(rp)
    ar='square 1024x1024' if abs(old.width-old.height)<old.width*0.08 else 'landscape 1536x1024'
    prompt=('You MUST call the image_generation tool (do not just answer) exactly ONCE to paint one picture for a children\'s picture book. Do not write code, do not run shell commands, do not create or edit files. After the image is generated reply with the single word DONE.\n\n'
    'The reference image is the OLD version drawn in a felt / clay / cut-paper look. Redraw it in the new style: keep EXACTLY the same subject(s), the same number of objects, the same colours, the same pose and arrangement and the same background layout (same plain cream/white or scene background), but as a smooth bright Japanese-anime picture-book illustration with clean confident outlines, stepped cel shading with soft highlights and vivid warm colours. NOT felt, NOT clay, NOT paper texture, NOT 3D toy. '
    f'Format: {ar}, one clear opaque picture filling the canvas, the subject large and centred like the reference. No text, letters, numbers, signs or logos anywhere, no frame or border, no people other than those in the reference. Do not copy or resemble any existing game, anime, film or brand character.\n'
    +(f'FIX THIS TIME: {fx[str(k)]}\n' if fx.get(str(k)) else ''))
    pf=f'{HERE}/logs/rest-{k}.prompt.txt'; open(pf,'w',encoding='utf8').write(prompt); log=pf.replace('.prompt.txt','.log')
    for _t in range(3):
        with open(pf,'rb') as f, open(log,'wb') as l: subprocess.run(['codex','exec','--skip-git-repo-check','-s','read-only','-i',rp,'-'],stdin=f,stdout=l,stderr=subprocess.STDOUT,shell=True)
        m=re.search(r'session id: (\S+)',open(log,encoding='utf8',errors='replace').read())
        img=sorted(glob.glob(f'{cx}/generated_images/{m.group(1)}/*.png')) if m else []
        if img: shutil.copy(img[-1],dst); print('ok',k,flush=True); break
    else: print('FAIL',k,flush=True)

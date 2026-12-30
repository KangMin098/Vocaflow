# art-src/game/words-anime-isl2/gen-words.py <낱말>... | all — 섬 2 낱말 뜻 장면의 옛 그림 52개를 words-anime 와 같은 꼴(384² 투명 · 번들거리는 애니 단일 그림)로 다시 그린다. 요청 = main PLAY_WORD_SCENES_REDRAW_R44.json(섬 2 → D1).
# 출력 play-raw/d1/words-isl2n/<낱말>.png(투명 바탕) → deliver-words.py 가 papercut/words-anime/<낱말>.webp 384². 환경 FIXES=fixes-words.json ONLY=1.
import json,os,subprocess,sys,shutil,glob,re
from PIL import Image
HERE=os.path.dirname(os.path.abspath(__file__)); RAW=os.environ.get('RAW','D:/workspace/projects/vocaflow/play-raw/d1')
APP=os.path.abspath(f'{HERE}/../../../apps/web/public/kids/papercut'); OUT=f'{RAW}/words-isl2n'; os.makedirs(OUT,exist_ok=True); os.makedirs(f'{HERE}/logs',exist_ok=True)
REQ='D:/workspace/projects/vocaflow/main/docs/vocaflow-2.0/PLAY_WORD_SCENES_REDRAW_R44.json'
W={x['word']:x for x in json.load(open(REQ,encoding='utf8'))['items'] if x['island']==2}
# 같은 꼴 참조: 기존 words-anime 몇 장을 한 장에 모은다
st=Image.new('RGB',(1152,384),(236,232,222))
for i,n in enumerate(['cup','car','cat']):
    im=Image.open(f'{APP}/words-anime/{n}.webp').convert('RGBA'); st.paste(im,(i*384,0),im)
STYLE=f'{OUT}/_style.png'; st.save(STYLE)
cx=os.environ.get('CODEX_HOME') or os.path.expanduser('~/.codex')
fxf=f"{HERE}/{os.environ.get('FIXES','fixes-words.json')}"; fx=json.load(open(fxf,encoding='utf8')) if os.path.exists(fxf) else {}
ONLY=os.environ.get('ONLY')=='1'
names=list(W) if sys.argv[1:]==['all'] else [x.lower() for x in sys.argv[1:]]
for n in names:
    if ONLY and n not in fx: continue
    dst=f'{OUT}/{n}.png'
    if os.path.exists(dst) and os.path.getsize(dst)>0 and not fx.get(n): continue
    w=W[n]
    prompt=('You MUST call the image_generation tool (do not just answer) exactly ONCE. Do not write code, run shell commands or create files. After the image is generated reply with the single word DONE.\n\n'
    f'Draw ONE children\'s learning picture for the English word "{n}" (Korean meaning: {w["meaning_ko"]}). It must show clearly: {w["must_show"]}.\n'
    'The reference image shows three finished pictures of the target style (glossy bright Japanese-anime sticker-like illustration, clean dark-brown outlines, stepped cel shading with soft highlights, vivid warm colours, cute and simple). Match that style exactly, but draw the NEW subject. Keep it a single clear compact subject (with at most a tiny supporting prop) centred with some empty margin, readable at small size. Not scary.\n'
    'BACKGROUND: fully transparent (real alpha channel), no ground, no frame, no ground shadow. Square canvas. No text, letters, numbers, signs or logos anywhere (use dots, lines or plain shapes where text would be). Do not copy or resemble any existing game, anime, film or brand character.\n'
    +(f'FIX THIS TIME: {fx[n]}\n' if fx.get(n) else ''))
    pf=f'{HERE}/logs/word-{n}.prompt.txt'; open(pf,'w',encoding='utf8').write(prompt); log=pf.replace('.prompt.txt','.log')
    for _t in range(3):
        with open(pf,'rb') as fh, open(log,'wb') as l: subprocess.run(['codex','exec','--skip-git-repo-check','-s','read-only','-i',STYLE,'-'],stdin=fh,stdout=l,stderr=subprocess.STDOUT,shell=True)
        m=re.search(r'session id: (\S+)',open(log,encoding='utf8',errors='replace').read())
        img=sorted(glob.glob(f'{cx}/generated_images/{m.group(1)}/*.png')) if m else []
        if img: shutil.copy(img[-1],dst); print('ok',n,flush=True); break
    else: print('FAIL',n,flush=True)

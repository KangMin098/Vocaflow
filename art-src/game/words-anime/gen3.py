# art-src/game/words-anime/gen3.py <lane> <lanes> — 섬 3 낱말 뜻 장면 60(PLAY_MATERIALS 목록 · phonics-island 묶음). 옛 그림 → 애니 결 투명 한 장 → play-raw/d3/words-anime3/<낱말>.png. 원문: gen.py — 섬 1 낱말 그림 애니 결 견본. 옛 종이 결 그림(구도 · 무엇인지만 참고) → 투명 바탕 한 장 → C:/vf-raw/words-anime/<낱말>.png (저장소 밖). deliver.py 가 384² webp 로.
import json,os,subprocess,sys,shutil,glob,re
HERE=os.path.dirname(os.path.abspath(__file__)); OUT='D:/workspace/projects/vocaflow/play-raw/d3/words-anime3'; os.makedirs(OUT,exist_ok=True); os.makedirs(f'{HERE}/logs',exist_ok=True)
OLD=os.path.abspath(f'{HERE}/../../../apps/web/public/kids/papercut/words')
cx=os.environ.get('CODEX_HOME') or os.path.expanduser('~/.codex')
MEDIA=os.path.abspath(f'{HERE}/../../../apps/web/public/kids/media')
W3='airplane apartment base bath beef case cash center chair child city cloud college cook corner course cream date deep first floor fool football form glad hour library line marathon money month name number pants part pay point poor rich sale same sandwich short side skirt song sport spring story telephone textbook thank thirty time tooth twenty voice want wash watermelon'.split()
lane,lanes=int(sys.argv[1]),int(sys.argv[2])
for _i,w in enumerate(W3):
    if _i%lanes!=lane: continue
    g='phonics-island'; key=w
    tag=w
    oldf=(glob.glob(f'{MEDIA}/{g}/pics/{w}.webp')+glob.glob(f'{MEDIA}/{g}/pics/reviewed-*/{w}.webp')+glob.glob(f'{MEDIA}/../papercut/{g}/pics/{w}.webp'))[0]
    dst=f'{OUT}/{tag}.png'
    if os.path.exists(dst) and os.path.getsize(dst)>0: continue
    import cv2; im=cv2.imread(oldf,cv2.IMREAD_UNCHANGED)
    if im.shape[2]==4:
        a=im[:,:,3:4]/255.0; im=(im[:,:,:3]*a+255*(1-a)).astype('uint8')
    cv2.imwrite(f'{OUT}/_old-{tag}.png',im)
    prompt=(f'You MUST call the image_generation tool (do not just answer) exactly ONCE. Do not write code, run shell commands or create files. After the image is generated reply with the single word DONE.\n\n'
    f'Paint ONE picture-book word card illustration of the English word "{w}" for young children. The reference image is an older version showing what the word means: use it ONLY to understand the meaning and rough pose, repaint everything in the new style.\n'
    'STYLE: bright Japanese-anime picture-book illustration, clean confident outlines, stepped cel shading with soft highlights, vivid warm colours, ONE clear centred subject filling most of the frame, simple and instantly recognisable (level-1 simplicity). If the word is an action, feeling, colour or number, show a cute simple animal or object clearly demonstrating it (colours: a big plain object of that colour).\n'
    'BACKGROUND: fully transparent (real alpha channel), no ground shadow, no scenery. No text, letters, numbers, symbols or logos anywhere, no buttons. No human faces or people (use cute animals instead). Do not copy or resemble any existing game, anime, film or brand character.\n')
    _fx=json.load(open(f'{HERE}/fixes.json',encoding='utf8')) if os.path.exists(f'{HERE}/fixes.json') else {}
    if tag in _fx: prompt+='SPECIFIC REQUIREMENT (most important): '+_fx[tag]+'\n'
    pf=f'{HERE}/logs/{tag}.prompt.txt'; open(pf,'w',encoding='utf8').write(prompt); log=f'{HERE}/logs/{tag}.log'
    for _try in range(3):
        with open(pf,'rb') as f, open(log,'wb') as l: subprocess.run(['codex','exec','--skip-git-repo-check','-s','read-only','-i',f'{OUT}/_old-{tag}.png','-'],stdin=f,stdout=l,stderr=subprocess.STDOUT,shell=True)
        m=re.search(r'session id: (\S+)',open(log,encoding='utf8',errors='replace').read())
        img=sorted(glob.glob(f'{cx}/generated_images/{m.group(1)}/*.png')) if m else []
        if img: shutil.copy(img[-1],dst); print('ok',key,flush=True); break
    else: print('FAIL',key,flush=True)

# art-src/game/face-set/gen-faceset.py <friend|keeper> <이름>... — 얼굴만 바꾼 낱장. friend: a-rest 에서 표정 넷(smile surprise curious sad)+입 셋(mouth-closed mouth-small mouth-open). keeper: rest 에서 입 셋 + 깜박임 둘(blink-half blink-closed).
# 출력 play-raw/d1/faceset/<kind>/<이름>/<변형>.png(투명) → deliver-faceset.py. 환경 FIXES=fixes.json(키 이름/변형) ONLY=1 VARS=smile,sad.
import json,os,subprocess,sys,shutil,glob,re
from PIL import Image
HERE=os.path.dirname(os.path.abspath(__file__)); RAW=os.environ.get('RAW','D:/workspace/projects/vocaflow/play-raw/d1')
P=os.path.abspath(f'{HERE}/../../../apps/web/public/kids/papercut'); os.makedirs(f'{HERE}/logs',exist_ok=True)
cx=os.environ.get('CODEX_HOME') or os.path.expanduser('~/.codex')
fxf=f"{HERE}/{os.environ.get('FIXES','fixes.json')}"; fx=json.load(open(fxf,encoding='utf8')) if os.path.exists(fxf) else {}
ONLY=os.environ.get('ONLY')=='1'
D={'smile':'a warm happy smile with bright cheerful eyes',
'surprise':'a surprised look: eyes wide open, brows raised, small round open mouth',
'curious':'a curious look: eyes and brows showing a head-tilt feeling, one brow raised, eyes looking up and to the side, mouth small and closed',
'sad':'a gloomy sulky look: eyes lowered and a little shiny, brows slanting down, mouth small and turned down (mild, not crying hard)',
'mouth-closed':'mouth gently closed (a neutral small closed mouth), eyes open as in the reference',
'mouth-small':'mouth slightly open (a small oval, as when saying a short sound), eyes open as in the reference',
'mouth-open':'mouth wide open (as when saying "ah"), eyes open as in the reference',
'blink-half':'eyes half closed (lids halfway down), mouth as in the reference',
'blink-closed':'eyes fully closed in a gentle blink (simple curved lines), mouth as in the reference'}
kind=sys.argv[1]; names=[x.lower() for x in sys.argv[2:]]
VARS=(os.environ.get('VARS') or ('smile,surprise,curious,sad,mouth-closed,mouth-small,mouth-open' if kind=='friend' else 'mouth-closed,mouth-small,mouth-open,blink-half,blink-closed')).split(',')
for n in names:
    src=f'{P}/friend/{n}/a-rest.webp' if kind=='friend' else (f'{P}/keeper/hum/awake/rest.webp' if n=='hum' else f'{P}/keeper/{n}/rest.webp')
    od=f'{RAW}/faceset/{kind}/{n}'; os.makedirs(od,exist_ok=True)
    im=Image.open(src).convert('RGBA'); bg=Image.new('RGBA',im.size,(236,232,222,255)); bg.alpha_composite(im); rp=f'{od}/_ref.png'; bg.convert('RGB').save(rp)
    for v in VARS:
        key=f'{n}/{v}'
        f=fx.get(key) or fx.get(v)
        if ONLY and not f: continue
        dst=f'{od}/{v}.png'
        if os.path.exists(dst) and os.path.getsize(dst)>0 and not f: continue
        prompt=('You MUST call the image_generation tool (do not just answer) exactly ONCE. Do not write code, run shell commands or create files. After the image is generated reply with the single word DONE.\n\n'
        "The reference image is a children's-book creature in a resting pose. Redraw EXACTLY the same creature - identical body, pose, limbs, outfit, colours, props, proportions, line style, size and position in the frame - and change ONLY the face as follows: "+D[v]+". Everything below the neck must stay exactly the same as the reference; keep the face's overall shape, ears, markings and colours.\n"
        'BACKGROUND: fully transparent (real alpha channel), no ground shadow, nothing else in the frame. No text, letters, numbers or logos anywhere. Do not copy or resemble any existing game, anime, film or brand character.\n'
        +(f'FIX THIS TIME: {f}\n' if f else ''))
        pf=f'{HERE}/logs/{kind}-{n}-{v}.prompt.txt'; open(pf,'w',encoding='utf8').write(prompt); log=pf.replace('.prompt.txt','.log')
        for _t in range(3):
            with open(pf,'rb') as fh, open(log,'wb') as l: subprocess.run(['codex','exec','--skip-git-repo-check','-s','read-only','-i',rp,'-'],stdin=fh,stdout=l,stderr=subprocess.STDOUT,shell=True)
            m=re.search(r'session id: (\S+)',open(log,encoding='utf8',errors='replace').read())
            img=sorted(glob.glob(f'{cx}/generated_images/{m.group(1)}/*.png')) if m else []
            if img: shutil.copy(img[-1],dst); print('ok',key,flush=True); break
        else: print('FAIL',key,flush=True)

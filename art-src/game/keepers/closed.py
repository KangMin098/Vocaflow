# art-src/game/keepers/closed.py <이름|hum/asleep|hum/awake>... — 등대지기 눈 감은 낱장. rest 낱장을 참조로 같은 몸짓에서 눈만 감게 → C:/vf-raw/keeper/closed/<이름>.png → (deliver) papercut/keeper/<이름>/closed.webp 640² (rest 와 같은 상자). 인자 끝에 --deliver 를 주면 전달만.
import os,subprocess,sys,shutil,glob,re
from PIL import Image
HERE=os.path.dirname(os.path.abspath(__file__)); OUT='C:/vf-raw/keeper/closed'; os.makedirs(OUT,exist_ok=True); os.makedirs(f'{HERE}/logs',exist_ok=True)
P=os.path.abspath(f'{HERE}/../../../apps/web/public/kids/papercut/keeper'); cx=os.environ.get('CODEX_HOME') or os.path.expanduser('~/.codex')
def bbox(im): return im.split()[3].point(lambda v:255 if v>24 else 0).getbbox()
args=[a for a in sys.argv[1:] if not a.startswith('--')]; dl='--deliver' in sys.argv
for n in args:
    t=n.replace('/','-'); dst=f'{OUT}/{t}.png'
    if dl:
        rest=Image.open(f'{P}/{n}/rest.webp').convert('RGBA'); rb=bbox(rest); im=Image.open(dst).convert('RGBA'); b=bbox(im)
        im=im.crop(b); rh=rb[3]-rb[1]; s=rh/im.height; im=im.resize((max(1,round(im.width*s)),rh),Image.LANCZOS)
        c=Image.new('RGBA',rest.size,(0,0,0,0)); c.paste(im,(((rb[0]+rb[2])//2)-im.width//2,rb[3]-im.height),im); c.save(f'{P}/{n}/closed.webp',quality=92); print('ok',n); continue
    if os.path.exists(dst) and os.path.getsize(dst)>0: continue
    im=Image.open(f'{P}/{n}/rest.webp').convert('RGBA'); bg=Image.new('RGBA',im.size,(236,232,222,255)); bg.alpha_composite(im); ref=f'{OUT}/_rest-{t}.png'; bg.convert('RGB').save(ref)
    prompt=('You MUST call the image_generation tool (do not just answer) exactly ONCE. Do not write code, run shell commands or create files. After the image is generated reply with the single word DONE.\n\n'
    'The reference image is a children\'s-book fantasy creature in a resting pose. Redraw EXACTLY the same creature in EXACTLY the same pose, size, position, colours, props and line style, with ONE change: its eyes are gently CLOSED in a calm sleepy way (soft curved closed-eye lines, small gentle smile kept). BOTH eyes fully closed with no visible pupil or iris, so it does not look like winking. Nothing else changes.\n'
    'BACKGROUND: fully transparent (real alpha channel), no ground shadow. No text, letters, numbers or logos. Do not copy or resemble any existing game, anime, film or brand character.\n')
    pf=f'{HERE}/logs/closed-{t}.prompt.txt'; open(pf,'w',encoding='utf8').write(prompt); log=pf.replace('.prompt.txt','.log')
    for _t in range(3):
        with open(pf,'rb') as f, open(log,'wb') as l: subprocess.run(['codex','exec','--skip-git-repo-check','-s','read-only','-i',ref,'-'],stdin=f,stdout=l,stderr=subprocess.STDOUT,shell=True)
        m=re.search(r'session id: (\S+)',open(log,encoding='utf8',errors='replace').read())
        img=sorted(glob.glob(f'{cx}/generated_images/{m.group(1)}/*.png')) if m else []
        if img: shutil.copy(img[-1],dst); print('ok',n,flush=True); break
    else: print('FAIL',n,flush=True)

# art-src/game/friend-closed/gen.py <이름:a|b>... — 눈 감은 모습: 친구 쉬는 몸짓(rest) 낱장을 참조로 같은 몸짓·크기에서 눈만 감은 한 장(투명 바탕) → C:/vf-raw/friend-closed/<이름>-<a|b>.png (저장소 밖). deliver.py 가 rest 와 같은 상자에 맞춰 webp 로.
import os,subprocess,sys,shutil,glob,re
HERE=os.path.dirname(os.path.abspath(__file__)); OUT='C:/vf-raw/friend-closed'; os.makedirs(OUT,exist_ok=True); os.makedirs(f'{HERE}/logs',exist_ok=True)
P=os.path.abspath(f'{HERE}/../../../apps/web/public/kids/papercut/friend')
cx=os.environ.get('CODEX_HOME') or os.path.expanduser('~/.codex')
from PIL import Image
for a in sys.argv[1:]:
    n,f=a.split(':'); dst=f'{OUT}/{n}-{f}.png'
    if os.path.exists(dst) and os.path.getsize(dst)>0: continue
    im=Image.open(f'{P}/{n}/{f}-rest.webp').convert('RGBA'); bg=Image.new('RGBA',im.size,(236,232,222,255)); bg.alpha_composite(im); bg.convert('RGB').save(f'{OUT}/_rest-{n}-{f}.png')
    prompt=('You MUST call the image_generation tool (do not just answer) exactly ONCE. Do not write code, run shell commands or create files. After the image is generated reply with the single word DONE.\n\n'
    'The reference image is a children\'s-book creature standing in a resting pose. Redraw EXACTLY the same creature in EXACTLY the same pose, size, position, outfit, colours, props and line style, with ONE change: its eyes are gently CLOSED in a calm sleepy way (soft curved closed-eye lines, small gentle smile kept). Nothing else changes.\n'
    +(('BOTH eyes MUST be fully closed as two clear curved lines (like ^ ^ or u u) with absolutely NO visible pupil, iris or white of the eye on either side; check each eye separately, the creature must NOT look like it is winking.\n') if os.environ.get('STRONG') else '')+'BACKGROUND: fully transparent (real alpha channel), no ground shadow, nothing else in the frame. No text, letters, numbers or logos. Do not copy or resemble any existing game, anime, film or brand character.\n')
    pf=f'{HERE}/logs/{n}-{f}.prompt.txt'; open(pf,'w',encoding='utf8').write(prompt); log=pf.replace('.prompt.txt','.log')
    for _t in range(3):
        with open(pf,'rb') as fh, open(log,'wb') as l: subprocess.run(['codex','exec','--skip-git-repo-check','-s','read-only','-i',f'{OUT}/_rest-{n}-{f}.png','-'],stdin=fh,stdout=l,stderr=subprocess.STDOUT,shell=True)
        m=re.search(r'session id: (\S+)',open(log,encoding='utf8',errors='replace').read())
        img=sorted(glob.glob(f'{cx}/generated_images/{m.group(1)}/*.png')) if m else []
        if img: shutil.copy(img[-1],dst); print('ok',a,flush=True); break
    else: print('FAIL',a,flush=True)

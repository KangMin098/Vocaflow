# art-src/game/story-isl1fix/gen-fix.py [키...] — 섬 1 코스가 쓰는 책 가운데 (a) 옛 분홍 안내자가 주인공으로 남은 쪽 8장, (b) story-anime 짝이 없는 쪽(옛 그림 7장)을 애니 결로 다시 그린다.
# items.json = [{key, mode:'swap'|'old', ref(현재 anime 쪽 또는 옛 그림 주소/경로), text(쪽 글), dest:[[source_id,page],...], friends:[이름...]}]. 출력 play-raw/d1/story-isl1fix/<key>.png → deliver-fix.py. 환경 FIXES=fixes.json ONLY=1.
import json,os,subprocess,sys,shutil,glob,re,urllib.request
from PIL import Image
HERE=os.path.dirname(os.path.abspath(__file__)); RAW=os.environ.get('RAW','D:/workspace/projects/vocaflow/play-raw/d1')
P=os.path.abspath(f'{HERE}/../../../apps/web/public/kids/papercut'); OUT=f'{RAW}/story-isl1fix'; os.makedirs(OUT,exist_ok=True); os.makedirs(f'{HERE}/logs',exist_ok=True)
cx=os.environ.get('CODEX_HOME') or os.path.expanduser('~/.codex')
IT={x['key']:x for x in json.load(open(f'{HERE}/items.json',encoding='utf8'))}
fxf=f"{HERE}/{os.environ.get('FIXES','fixes.json')}"; fx=json.load(open(fxf,encoding='utf8')) if os.path.exists(fxf) else {}
ONLY=os.environ.get('ONLY')=='1'
DESC={'pip':'Pip (the friend in the reference)','tug':'Tug','mip':'Mip','tav':'Tav','dov':'Dov'}
def white(src,dst):
    if src.startswith('http'):
        tmp=dst+'.dl'; urllib.request.urlretrieve(src,tmp); src=tmp
    im=Image.open(src).convert('RGBA'); bg=Image.new('RGBA',im.size,(255,255,255,255)); bg.alpha_composite(im); bg.convert('RGB').save(dst); return im.size
def friends_sheet(names,dst):
    sh=Image.new('RGB',(384*len(names),384),(236,232,222))
    for i,n in enumerate(names):
        im=Image.open(f'{P}/friend/{n}/a-rest.webp').convert('RGBA').resize((384,384)); sh.paste(im,(i*384,0),im)
    sh.save(dst); return dst
names=sys.argv[1:] or list(IT)
for k in names:
    it=IT[k]; dst=f'{OUT}/{k}.png'; f=fx.get(k)
    if ONLY and not f: continue
    if os.path.exists(dst) and os.path.getsize(dst)>0 and not f: continue
    rp=f'{OUT}/_ref-{k}.png'; w,h=white(it['ref'],rp)
    ar='square 1024x1024' if abs(w-h)<w*0.08 else 'landscape 1536x1024'
    refs=['-i',rp]; fr=it.get('friends') or []
    if fr: refs+=['-i',friends_sheet(fr,f'{OUT}/_fr-{k}.png')]
    if it['mode']=='swap':
        body=('Reference image 1 is a finished picture-book page. Redraw the SAME page - same composition, same objects, same colours, same background, same glossy bright Japanese-anime style - with ONE change: every character that looks like a pink axolotl-like creature (the old pink guide) must be replaced by a DIFFERENT friend taken from reference image 2 (the island friends: '+', '.join(DESC[n] for n in fr)+'; use each friend\'s exact look, a different friend for each character, keep each one\'s clothing/props if the page shows them). The page text is: "'+it['text']+'" - the picture must still fit it.\n')
    else:
        body=('Reference image 1 is the OLD version of a picture-book page. Redraw the SAME scene - same subjects, same number of objects, same arrangement and background layout - as a glossy bright Japanese-anime picture-book illustration (clean dark outlines, stepped cel shading, soft highlights, vivid warm colours). The page text is: "'+it['text']+'".\n'
              +('If the page shows a character, it must be the friend from reference image 2 (use its exact look: '+', '.join(DESC[n] for n in fr)+'), never a pink axolotl.\n' if fr else ''))
    prompt=('You MUST call the image_generation tool (do not just answer) exactly ONCE to paint one picture for a children\'s picture book. Do not write code, do not run shell commands, do not create or edit files. After the image is generated reply with the single word DONE.\n\n'+body
            +f'Format: {ar}, one clear opaque picture filling the canvas. No text, letters, numbers, signs or logos anywhere, no frame or border. Do not copy or resemble any existing game, anime, film or brand character.\n'
            +(f'FIX THIS TIME: {f}\n' if f else ''))
    pf=f'{HERE}/logs/{k}.prompt.txt'; open(pf,'w',encoding='utf8').write(prompt); log=pf.replace('.prompt.txt','.log')
    for _t in range(3):
        with open(pf,'rb') as fh, open(log,'wb') as l: subprocess.run(['codex','exec','--skip-git-repo-check','-s','read-only']+refs+['-'],stdin=fh,stdout=l,stderr=subprocess.STDOUT,shell=True)
        m=re.search(r'session id: (\S+)',open(log,encoding='utf8',errors='replace').read())
        img=sorted(glob.glob(f'{cx}/generated_images/{m.group(1)}/*.png')) if m else []
        if img: shutil.copy(img[-1],dst); print('ok',k,flush=True); break
    else: print('FAIL',k,flush=True)

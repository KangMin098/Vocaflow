# art-src/game/keepers/gen-card.py <이름>... — 등대지기의 엽서(승급 뒤에 받는 그림 한 장): 등대지기가 그 섬에서 본 주인공을 그린 그림. 주인공은 뒷모습만, 등대지기는 그 몸짓 그림(papercut/keeper/<이름>/rest.webp)을 참조.
# 출력 play-raw/d1/keeper-card/<이름>.png (저장소 밖) → deliver-card.py 가 papercut/keeper-card/<이름>.webp(1536x1024). 환경 FIXES=fixes-card.json ONLY=1.
import json,os,subprocess,sys,shutil,glob,re
from PIL import Image
HERE=os.path.dirname(os.path.abspath(__file__)); RAW=os.environ.get('RAW','D:/workspace/projects/vocaflow/play-raw/d1')
APP=os.path.abspath(f'{HERE}/../../../apps/web/public/kids/papercut')
KIT='D:/workspace/projects/vocaflow/play-codex-out/heroes/kit-1/poses/air.png'
S={
 'tam':('Tam, an old sea-turtle-like lighthouse keeper with a dark unlit lantern on its shell and half-moon smiling eyes',
        'The grey island is regaining colour. The hero (from behind) stands at the foot of a small lighthouse holding up a tiny glowing lantern, a thin warm light begins to spill out and the grass nearest the lantern turns green. Tam stands slowly beside, smiling.'),
 'gus':('Gus, a round owl-like keeper whose feathers carry abstract marks (NOT letters, just little shapes and dots), a few feathers empty',
        'A seaside meadow with a low stone wall. The hero (from behind) kneels and carefully places a loose feather with an abstract mark into a gap in Gus the owl\'s wing; scattered feathers lie around on the grass.'),
 'wen':('Wen, a shell-pearl seahorse-like keeper with a small bell at the tip of its tail',
        'A sunny shore with tidal pools. The hero (from behind) gently taps the little bell on Wen\'s tail and a ring of sound-waves (soft curved lines, no notes or letters) spreads over the water; small friends peek from the pools.'),
 'lok':('Lok, a small moss-covered rock giant with abstract little carved marks on its back (NOT letters, only simple shapes)',
        'A mossy hillside by the sea. The hero (from behind) stands on tiptoe and traces a new carved mark on the back of Lok the rock giant with one finger; Lok leans down kindly; tiny friend silhouettes wait below.'),
 'zin':('Zin, the small keeper exactly as in the reference: a round-eared small purple-furred creature with a ball of yarn and two glowing tails spinning threads of light (NOT an orange fox, no long snout)',
        'An evening shore. The hero (from behind) stands between two small sea creatures and holds in each hand one end of a glowing thread of light spun by the two tails of Zin; the thread connects the two hands of the two small creatures. Zin sits on a rock at the side exactly like the reference (purple, round ears, yarn ball).'),
 'pem':('Pem, a huge sky-whale keeper whose fins open like pages of a book (pages are blank or with abstract shapes, NO letters)',
        'High above the clouds near a distant story castle. The hero (from behind) stands on the great whale\'s back looking at the castle shining far ahead; Pem\'s page-like fin is lifted behind them like a sail.'),
}
only=[x.lower() for x in sys.argv[1:]] or list(S)
cx=os.environ.get('CODEX_HOME') or os.path.expanduser('~/.codex'); os.makedirs(f'{HERE}/logs',exist_ok=True)
fxf=f"{HERE}/{os.environ.get('FIXES','fixes-card.json')}"; fx=json.load(open(fxf,encoding='utf8')) if os.path.exists(fxf) else {}
ONLY=os.environ.get('ONLY')=='1'
OUT=f'{RAW}/keeper-card'; os.makedirs(OUT,exist_ok=True)
for nm in only:
    if ONLY and nm not in fx: continue
    dst=f'{OUT}/{nm}.png'
    if os.path.exists(dst) and os.path.getsize(dst)>0 and not fx.get(nm): continue
    rp=f'{OUT}/_ref-{nm}.png'
    im=Image.open(f'{APP}/keeper/{nm}/rest.webp').convert('RGBA'); bg=Image.new('RGBA',im.size,(255,255,255,255)); bg.alpha_composite(im); bg.convert('RGB').save(rp)
    who,scene=S[nm]
    prompt=('You MUST call the image_generation tool (do not just answer) exactly ONCE to paint one picture. Do not write code, do not run shell commands, do not create or edit files. After the image is generated reply with the single word DONE.\n\n'
    f'This is a keeper\'s postcard: the picture the lighthouse keeper drew of the child hero it met on its island.\nSCENE (paint exactly this, nothing else): {scene}\n'
    f'CHARACTER: the keeper = reference image 1 ({who}); draw it exactly like the reference: same face, colours, props and proportions, a gentle fantasy creature, NOT human.\n'
    "The HERO = reference image 2 shows the hero's clothes, hair and colours ONLY. Draw the hero strictly FROM BEHIND (back view); the hero's face must NEVER be visible. Keep the outfit and hair colours from that reference.\n"
    'STYLE: bright Japanese-anime picture-book illustration, clean confident outlines, stepped cel shading with soft highlights, vivid warm colours, a clear background with a few lovely details, warm light. Tender and gentle, like a drawn memory. '
    'One clear opaque landscape picture (1536x1024) filling the whole canvas. No text, letters, numbers, stamps, signs or logos anywhere, no buttons or press targets, no frame or border, no postcard outline. Do not copy or resemble any existing game, anime, film or brand character.\n'
    +(f'FIX THIS TIME: {fx[nm]}\n' if fx.get(nm) else ''))
    pf=f'{HERE}/logs/card-{nm}.prompt.txt'; open(pf,'w',encoding='utf8').write(prompt); log=pf.replace('.prompt.txt','.log')
    for _t in range(3):
        with open(pf,'rb') as f, open(log,'wb') as l: subprocess.run(['codex','exec','--skip-git-repo-check','-s','read-only','-i',rp,'-i',KIT,'-'],stdin=f,stdout=l,stderr=subprocess.STDOUT,shell=True)
        m=re.search(r'session id: (\S+)',open(log,encoding='utf8',errors='replace').read())
        img=sorted(glob.glob(f'{cx}/generated_images/{m.group(1)}/*.png')) if m else []
        if img: shutil.copy(img[-1],dst); print('ok',nm,flush=True); break
    else: print('FAIL',nm,flush=True)

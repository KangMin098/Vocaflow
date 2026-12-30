# art-src/game/app-face/gen-face.py [id ...] — 앱의 얼굴이 되는 그림을 애니 결로(옛 종이 결 대체). 홈 표지 · 첫 화면 · 섬 지도 여섯 · 보호자 머리 셋 · 빈 자리 둘 · 앱 아이콘 후보 넷. 주인공 · 글자 · 누를 곳 없음.
# 출력 play-raw/d1/app-face/<id>.png (저장소 밖) → deliver-face.py 가 papercut/app-face/<id>.webp. 환경 FIXES=fixes-face.json ONLY=1.
import json,os,subprocess,sys,shutil,glob,re
from PIL import Image
HERE=os.path.dirname(os.path.abspath(__file__)); RAW=os.environ.get('RAW','D:/workspace/projects/vocaflow/play-raw/d1')
APP=os.path.abspath(f'{HERE}/../../../apps/web/public/kids/papercut')
OUT=f'{RAW}/app-face'; os.makedirs(OUT,exist_ok=True); os.makedirs(f'{HERE}/logs',exist_ok=True)
def white(src,dst,size=None):
    im=Image.open(src).convert('RGBA'); bg=Image.new('RGBA',im.size,(255,255,255,255)); bg.alpha_composite(im); im=bg.convert('RGB')
    if size: im.thumbnail(size)
    im.save(dst); return dst
# 여섯 섬 참조(옛 종이 결 — 그림의 정체성(랜드마크)만 따라가고 질감은 따라가지 않는다)
ISL=[white(f'{APP}/map-island-{i}.webp',f'{OUT}/_ref-isl{i}.png') for i in range(1,7)]
BOAT=white(f'{APP}/map-boat.webp',f'{OUT}/_ref-boat.png')
sheet=Image.new('RGB',(1440,720),'white')
for i,p in enumerate(ISL):
    im=Image.open(p); im.thumbnail((480,360)); sheet.paste(im,((i%3)*480,(i//3)*360))
SHEET=f'{OUT}/_ref-six.png'; sheet.save(SHEET)
LAND={1:'a big pink conch shell rising from a green island with a winding path and a small wooden dock',2:'giant coloured pencils around a tower of stacked colourful blocks on a green island with a path',3:'a rainbow xylophone bridge over a waterfall and a stream, trees and a dock',4:'a windmill with a patterned sail, two market stalls and golden fields',5:'a cosy red-roofed station with a round clock and a toy train on a circular track',6:'a purple castle built from stacked books with a wizard-hat roof, glowing lamp posts along the path, starry dusk'}
STYLE=('STYLE: bright Japanese-anime picture-book illustration, clean confident outlines, stepped cel shading with soft highlights, vivid warm colours, simple clear composition with a few lovely details. NOT felt, NOT cut paper, NOT a miniature, NOT 3D. '
       'Absolutely no text, letters, numbers, signs or logos anywhere, no buttons or press targets, no frame or border. No people and no hero. Do not copy or resemble any existing game, anime, film or brand character.')
J={}
J['home-cover']=([BOAT,SHEET],'A cover picture for a children\'s picture-book world: a little pink paper-folded sailboat (reference image 1, redrawn in anime style) sails on a calm warm-evening sea toward a small lantern-lit lighthouse island; six small distinct islands glow along the horizon (reference image 2 shows their landmarks: conch, pencils and blocks, xylophone bridge with waterfall, windmill, station with clock, book castle). A few gulls. Calm, wide, inviting. Landscape 1536x1024.')
J['first-screen']=([BOAT,SHEET],'A wide opening view: the pink paper sailboat (reference image 1) in the foreground centre on a calm sea; six islands arranged in a gentle arc across the sea in front of it, each clearly recognisable by its landmark (reference image 2: conch, pencils and blocks, xylophone bridge with waterfall, windmill with market, station with clock, purple book castle); the nearest island (conch) in warm full colour, the farther ones progressively paler in soft mist, as if waiting to be reached. Sunrise sky. No characters. Landscape 1536x1024.')
for i in range(1,7):
    J[f'map-island-{i}']=([ISL[i-1]],f'Redraw this small floating island as one clean anime picture-book icon with the SAME landmark identity (reference image: {LAND[i]}), keeping the winding path and the dock, as a slab of land with a soft sandy edge and a thin ring of water. Plain pure WHITE background, nothing outside the island, no cast shadow on the background. Square 1024x1024, island centred filling about 85% of the canvas.')
J['guardian-story']=([BOAT],'A calm night sea where words have drifted away: many blank, empty speech-bubble shapes (no letters inside, completely empty) float on the water like gentle jellyfish; a small pink paper sailboat (reference image) sails among them toward a faintly shining lighthouse; stars above. Tender and quiet. Landscape banner, 1536x1024, important content in the middle band.')
J['guardian-grow']=([],'A shore path along a gentle sea with three stages in a row from left to right: a small round egg in a nest, then a small fluffy creature sprout-eared, then the same creature grown larger with new bright wing-feathers; the same warm light over all, a small sprout growing nearby. Hopeful and warm. Landscape banner, 1536x1024, important content in the middle band.')
J['guardian-home']=([],'A cosy home table by a window with warm lamplight in the evening: a cup, an egg in an egg cup, a hat, a picture book lying open with only blank pages, a tiny paper sailboat toy; outside the window a quiet sea; homely and relaxed. Landscape banner, 1536x1024, important content in the middle band.')
J['empty-cabin']=([],'A tiny cosy ship cabin with an empty hammock bed and soft cushions, a round porthole window showing the sea and a small lantern waiting; the room is ready and tidy but nobody is there yet; warm inviting light; no characters at all. Landscape 1536x1024.')
J['empty-book']=([],'A closed picture book resting on a little wooden desk with a gently glowing soft ribbon tied around it like a sleeping gift and a single small star glowing above it; the cover is plain, with no text or picture; a tiny lantern beside it; waiting to be opened; no characters. Landscape 1536x1024.')
J['icon-ship']=([BOAT],'An app icon artwork: the pink paper sailboat (reference image) large and centred on a calm teal sea with a warm sunrise sky filling the whole square canvas, bold simple shapes readable at small size, 1024x1024 full-bleed, no rounded corners drawn, no border.')
J['icon-lighthouse']=([],'An app icon artwork: a small white-and-red lighthouse with a warm glowing lantern, large and centred on a teal sea with a soft evening sky filling the whole square canvas, bold simple shapes readable at small size, 1024x1024 full-bleed, no rounded corners drawn, no border.')
J['icon-book']=([],'An app icon artwork: a single open picture book (blank pages, no text) large and centred with a glowing golden star rising out of it, on a deep teal background filling the whole square canvas, bold simple shapes readable at small size, 1024x1024 full-bleed, no rounded corners drawn, no border.')
J['icon-lightshard']=([],'An app icon artwork: one glowing golden star-shaped crystal shard of light, large and centred with soft rays, on a deep blue-teal evening background filling the whole square canvas, bold simple shapes readable at small size, 1024x1024 full-bleed, no rounded corners drawn, no border.')
ICO=f'{OUT}/icon-ship.png'
J['icon-ship-main']=([ICO],'App icon artwork, the final polished version of the reference icon: keep the SAME composition (the pink folded paper sailboat large and centred on a teal sea, sunrise sky filling the whole square) but make it bolder and cleaner for a 64px display: thicker confident outlines, fewer tiny wave lines, the boat hull and cream sails big with strong contrast against the background. 1024x1024 full-bleed, no border, no rounded corners drawn, no text.')
J['icon-ship-night']=([ICO],'Variant of the reference app icon: the SAME pink paper sailboat, same size and placement, now on a calm deep-blue night sea with a few stars and a small warm lantern glowing at the front of the boat, bold clean shapes readable at 64px. 1024x1024 full-bleed, no border, no rounded corners drawn, no text.')
J['icon-ship-flat']=([ICO],'Variant of the reference app icon: the SAME pink paper sailboat seen from the side, but ultra simplified as a flat bold shape icon (pink hull, cream sails, teal wave band below) on a warm cream-yellow plain background with only one small sun circle, extremely readable at 48px. 1024x1024 full-bleed, no border, no rounded corners drawn, no text.')
only=sys.argv[1:] or list(J)
cx=os.environ.get('CODEX_HOME') or os.path.expanduser('~/.codex')
fxf=f"{HERE}/{os.environ.get('FIXES','fixes-face.json')}"; fx=json.load(open(fxf,encoding='utf8')) if os.path.exists(fxf) else {}
ONLY=os.environ.get('ONLY')=='1'
for k in only:
    if ONLY and k not in fx: continue
    dst=f'{OUT}/{k}.png'
    if os.path.exists(dst) and os.path.getsize(dst)>0 and not fx.get(k): continue
    refs,txt=J[k]
    prompt=('You MUST call the image_generation tool (do not just answer) exactly ONCE to paint one picture. Do not write code, do not run shell commands, do not create or edit files. After the image is generated reply with the single word DONE.\n\n'
            f'SCENE (paint exactly this, nothing else): {txt}\n'+STYLE+'\n'+(f'FIX THIS TIME: {fx[k]}\n' if fx.get(k) else ''))
    pf=f'{HERE}/logs/face-{k}.prompt.txt'; open(pf,'w',encoding='utf8').write(prompt); log=pf.replace('.prompt.txt','.log')
    for _t in range(3):
        with open(pf,'rb') as f, open(log,'wb') as l: subprocess.run(['codex','exec','--skip-git-repo-check','-s','read-only']+sum([['-i',r] for r in refs],[])+['-'],stdin=f,stdout=l,stderr=subprocess.STDOUT,shell=True)
        m=re.search(r'session id: (\S+)',open(log,encoding='utf8',errors='replace').read())
        img=sorted(glob.glob(f'{cx}/generated_images/{m.group(1)}/*.png')) if m else []
        if img: shutil.copy(img[-1],dst); print('ok',k,flush=True); break
    else: print('FAIL',k,flush=True)

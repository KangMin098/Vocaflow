# art-src/game/cover-home/gen-cover.py <story_id> — 홈 책 표지 한 장(장면 쪽이 하나도 없는 책 40권). 주인공: 섬 3 Pip · 섬 4~5 Bix · 섬 6 Ren. 글자는 굽지 않는다.
# 표지 = 제목·첫 쪽 글·주인공으로 짓는다(콘텐츠 요청 글이 아직 없음). 산출 cover-home/<id>.png → deliver-cover.py 가 webp 로.
import json,os,subprocess,sys,shutil,glob,re
sid=sys.argv[1]; HERE=os.path.dirname(os.path.abspath(__file__)); GAME=os.path.dirname(HERE)
d=json.load(open('D:/workspace/projects/vocaflow/worktrees/Vocaflow-play-integration/docs/vocaflow-2.0/PLAY_PAGE_ART_REQUEST_ISL2-6.json',encoding='utf8'))
S={s['story_id']:s for s in d['stories']}[sid]; isl=S['island']
cx=os.environ.get('CODEX_HOME') or os.path.expanduser('~/.codex')
fx=json.load(open(f'{HERE}/fixes.json',encoding='utf8')) if os.path.exists(f'{HERE}/fixes.json') else {}
if isl==3:
    refs=[f'{GAME}/ref/ref-pip.png']; hero='PIP, the pink axolotl-like hero (pink feathery gills on both sides, green striped knit cap with a yellow shell on top, yellow shirt with a compass on the chest, navy overall shorts, pink shoes, curled pink tail, round body, head:body 1:1)'; craft='Level-1 craft: simple thick felt and cut-paper shapes, one flat colour per part, very little detail.'
elif isl in (4,5):
    R=f'{GAME}/ref/bix'; refs=[f'{R}/cast-bix.jpg',f'{R}/ref-bix-turn.jpg']; hero='BIX, a purple tapir-like explorer (NOT human): long soft snout of moderate length, goggles worn on the brow, pale cheek patches, cream-edged round ears, spiky dark mane, body #986A7A, cream shirt with a green pocket vest and an orange neckerchief, brown shorts, orange-red boots, a small magnifying glass on the belt, head:body 1:1.4'; craft='Level-2 craft: thick cut-paper and needle-felt with layered clothing, small props and one soft layered shadow.'
else:
    R=f'{GAME}/ref/ren'; refs=[f'{R}/cast-ren.jpg',f'{R}/ref-ren-turn.jpg']; hero='REN, a snow leopard (NOT human): rose-pattern spots, star on a brow band, teal almond eyes, three-ringed tail, red star-patterned shirt, navy cape, teal belt, a small red story-book pouch with a star on the hip, head:body 1:1.8. Exactly as the character sheet'; craft='Level-3 craft: rich needle-felt, woven cloth and satin materials, small lit details and soft rim light.'
if isl in (3,4,5):  # 그 이야기의 쪽 그림이 있으면 무대·색 기준으로 같이 준다
    for p in (f'{GAME}/story/{sid}/p1.png',f'{HERE}/../story-isl3/{sid}/p1.png',f'{HERE}/../story-isl45/{sid}/p1.png'):
        if os.path.exists(p) and os.path.getsize(p)>0: refs=[p]+refs; break
names='image 1 = page 1 of this same book (same style and stage), then the hero character sheet(s)' if len(refs)>(1 if isl==3 else 2) else 'the hero character sheet(s)'
out=f'{HERE}/{sid}.png'
if os.path.exists(out) and os.path.getsize(out)>0 and sid not in fx: sys.exit(0)
if os.path.exists(out) and sid in fx and not os.path.exists(f'{HERE}/{sid}.r1.png'): os.replace(out,f'{HERE}/{sid}.r1.png')
elif os.path.exists(out): sys.exit(0)
first=S['page_list'][0]['text']
prompt=(f'You MUST call the image_generation tool (do not just answer) exactly ONCE to paint the COVER picture of a children\'s picture book. Do not write code, do not run shell commands, do not create or edit files. After the image is generated reply with the single word DONE.\n\n'
f'The attached references, in order: {names}.\nHERO: {hero}\n'
f'BOOK TITLE (meaning only; do NOT draw any letters): "{S["title"]}". The first page reads: "{first}".\n'
f'Paint one inviting cover scene (1536x1024 landscape, opaque) that shows the hero and the main thing the title is about, one clear focal composition, warm welcoming mood. {craft} Warm key light from the upper left.\n'
+(f'FIX THIS TIME: {fx[sid]}\n' if sid in fx else '')
+'No text, letters, numbers or logos anywhere, no title lettering, no buttons or press targets. No humans or human faces (people in the title are drawn as plain animals). No frame or border. Do not copy any existing character, book cover or brand.')
pf=f'{HERE}/logs/{sid}.prompt.txt'; open(pf,'w',encoding='utf8').write(prompt); log=f'{HERE}/logs/{sid}.log'
with open(pf,'rb') as f, open(log,'wb') as l: subprocess.run(['codex','exec','--skip-git-repo-check','-s','read-only']+sum([['-i',r] for r in refs],[])+['-'],stdin=f,stdout=l,stderr=subprocess.STDOUT,shell=True)
m=re.search(r'session id: (\S+)',open(log,encoding='utf8',errors='replace').read())
img=sorted(glob.glob(f'{cx}/generated_images/{m.group(1)}/*.png')) if m else []
if img: shutil.copy(img[-1],out); print('ok',sid,flush=True)
else: print('FAIL',sid,flush=True)

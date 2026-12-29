# art-src/game/keepers/design.py <이름>... — 등대지기 여섯의 설계 참조 한 장(전신 · 밝은 바탕) → C:/vf-raw/keeper/ref/<이름>.png (저장소 밖). 생김새는 PLAY_WORD_FRIENDS_STORY.md 의 한 줄.
import os,subprocess,sys,shutil,glob,re
HERE=os.path.dirname(os.path.abspath(__file__)); R='C:/vf-raw/keeper/ref'; os.makedirs(R,exist_ok=True); os.makedirs(f'{HERE}/logs',exist_ok=True)
cx=os.environ.get('CODEX_HOME') or os.path.expanduser('~/.codex')
K={
'tam':'an old, slow, gentle sea-turtle-like creature with a calm face and eyes that curve like smiling half-moons; on its shell it carries a small unlit lantern in a little wooden frame (the lantern glass is dark). Weathered teal-green shell, soft sand-coloured skin, tiny knitted scarf. Wise, kind, slow.',
'gus':'a round fluffy owl-like creature; each feather is a different simple abstract mark or notch pattern (NO letters or characters), and a few feather slots on the wings are empty gaps so the wings look patchy. Warm cream and brown colours with a small teal accent, big round amber eyes, a shy shrug-ready posture.',
'wen':'a pearly shell-coloured seahorse-like creature floating upright; at the very tip of its curled tail hangs a small silent bell (a plain copper bell). Iridescent pale pink and mint colours, gentle round eyes, soft fins.',
'lok':'a small friendly moss-covered stone giant made of stacked rounded boulders like a cairn, with soft green moss and tiny flowers on top; on its broad back there are shallow carved wavy marks and footprints (NO letters). Warm grey and green colours, kind small eyes, sleepy smile, short stubby arms.',
'zin':'a small plump fox-like creature with round ears and a soft cream and lavender coat, with TWO long thin ribbon-like tails made of glowing golden light threads that it spins like yarn. Not tall, not warrior-like, cozy and clever, tiny knitting-needle prop in one paw.',
'hum-asleep':'a very small, lonely, round fluffy creature curled up fast asleep in a tight ball, with dusky lavender-grey fur that looks colourless and faded, a tiny leaf-shaped tuft on its head and a long soft tail wrapped around itself; it hugs a blank empty speech-bubble-shaped cushion (plain, no writing); a little pouch beside it holds a few small pebbles in faded colours. Gentle, sad-sweet, not scary. The oldest of all friends.',
'hum-awake':'the SAME very small round fluffy creature (dusky lavender fur, tiny leaf-shaped tuft on its head, long soft tail, little pouch of pebbles, blank speech-bubble-shaped cushion) now awake and sitting up, eyes open and shy, and its colours have come back: warm rose and golden-yellow glow on the cheeks, tuft turned fresh green, pebbles in bright colours. Gentle and hopeful, not scary.',
'pem':'a large gentle sky-whale floating in the air, whose fins unfold like the big blank pages of an open book (pages are plain cream with no writing); deep indigo and cream colours, wise old kind eyes, tiny stars on its back. The oldest lighthouse keeper.',
}
for n in sys.argv[1:]:
    dst=f'{R}/{n}.png'
    if os.path.exists(dst) and os.path.getsize(dst)>0: continue
    prompt=('You MUST call the image_generation tool (do not just answer) exactly ONCE. Do not write code, run shell commands or create files. After the image is generated reply with the single word DONE.\n\n'
    f'Paint ONE character design picture for a children\'s picture book: {K[n]}\n'
    'It is a fantasy creature, NOT a human. Full body, front three-quarter view, standing/floating pose, on a plain pale warm background, nothing else in the frame. STYLE: bright Japanese-anime picture-book illustration, clean confident outlines, stepped cel shading with soft highlights, vivid warm colours, level-1 simplicity. No text, letters, numbers or logos anywhere. Do not copy or resemble any existing game, anime, film or brand character.\n')
    pf=f'{HERE}/logs/design-{n}.prompt.txt'; open(pf,'w',encoding='utf8').write(prompt); log=pf.replace('.prompt.txt','.log')
    for _t in range(3):
        with open(pf,'rb') as f, open(log,'wb') as l: subprocess.run(['codex','exec','--skip-git-repo-check','-s','read-only','-'],stdin=f,stdout=l,stderr=subprocess.STDOUT,shell=True)
        m=re.search(r'session id: (\S+)',open(log,encoding='utf8',errors='replace').read())
        img=sorted(glob.glob(f'{cx}/generated_images/{m.group(1)}/*.png')) if m else []
        if img: shutil.copy(img[-1],dst); print('ok',n,flush=True); break
    else: print('FAIL',n,flush=True)

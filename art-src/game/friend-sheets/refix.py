# art-src/game/friend-sheets/refix.py <이름>... — 닮음 고침: 참조(a·b)를 고칠 방향대로 다시 그려 C:/vf-raw/friend-ref/<이름>-a|b.png 로 둔다(옛 참조는 *.r1.png 로 보관).
import os,subprocess,sys,shutil,glob,re
HERE=os.path.dirname(os.path.abspath(__file__)); R='C:/vf-raw/friend-ref'
cx=os.environ.get('CODEX_HOME') or os.path.expanduser('~/.codex')
CH={
'mip':'The rainbow must NOT flow under the belly: the belly is plain soft cloud-white; the rainbow now streams only from the tip of the fluffy cloud tail.',
'teb':'The white face must NOT sit inside the shell: draw the round white face clearly OUTSIDE and above the two shell halves, which now form a ruffled collar/base under the chin; keep a cymbal in each hand.',
'mub':'Change the silhouette: give the bee a clearly pointed teardrop-shaped rear with a ring pattern, and two large leaf-shaped wings instead of small round wings; keep the honeycomb on the back, colours and face.',
'fub':'Move the gold bells off the ears: the ears are plain big round ears; the bells now hang from a small tuft at the end of the tail and one bell at the neck.',
'hev':'Remove the umbrella completely (no umbrella, no leaf, nothing held over the head). Instead the capybara wears a small round yellow rain hat with a tiny bow and holds a little blue watering can in one hand; keep the scarf, the face and the body shape.',
'ren':'Redesign to avoid any resemblance to jackal/fox-warrior fighter creatures: the body is a soft SNOW-LEOPARD like creature in ash-silver grey with soft dark leopard spots, SMALL ROUND ears (not tall pointed), NO crest or feathers on the head; keep the cape and the book, the calm storyteller look and the same big warm eyes.',
}
for n in sys.argv[1:]:
    for form in 'ab':
        dst=f'{R}/{n}-{form}.png'; old=f'{R}/{n}-{form}.r1.png'
        if not os.path.exists(old): shutil.copy(dst,old)
        prompt=('You MUST call the image_generation tool (do not just answer) exactly ONCE. Do not write code or shell commands. After the image is generated reply with the single word DONE.\n\n'
        'Image 1 is a character design (a cute bright anime-style fantasy creature, NOT human). Redraw the SAME character as ONE full-body front three-quarter standing picture on a plain pale background, same line art, cel shading and bright colours, same proportions and life stage, with exactly this CHANGE: '+CH[n]+'\n'
        'Keep everything else (face, eyes, main colours, outfit) the same. No text, letters, numbers or logos. Do not copy any existing game, anime, film or brand character.\n')
        pf=f'{HERE}/logs/refix-{n}-{form}.prompt.txt'; open(pf,'w',encoding='utf8').write(prompt); log=pf.replace('.prompt.txt','.log')
        with open(pf,'rb') as f, open(log,'wb') as l: subprocess.run(['codex','exec','--skip-git-repo-check','-s','read-only','-i',old,'-'],stdin=f,stdout=l,stderr=subprocess.STDOUT,shell=True)
        m=re.search(r'session id: (\S+)',open(log,encoding='utf8',errors='replace').read())
        img=sorted(glob.glob(f'{cx}/generated_images/{m.group(1)}/*.png')) if m else []
        if img: shutil.copy(img[-1],f'{R}/{n}-{form}.new.png'); print('ok',n,form,flush=True)
        else: print('FAIL',n,form,flush=True)

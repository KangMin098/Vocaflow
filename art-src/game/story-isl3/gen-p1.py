# art-src/game/story-isl3/gen-p1.py <id> "<고칠 내용>" — 기준 쪽(1쪽)을 한 번 다시 그린다. 옛 쪽은 p1.old.png 로 남긴다.
import os,subprocess,re,glob,shutil,sys
from stories import load
sid,fix=sys.argv[1],sys.argv[2]
HERE=os.path.dirname(os.path.abspath(__file__)); GAME=os.path.dirname(HERE)
cx=os.environ.get('CODEX_HOME') or os.path.expanduser('~/.codex')
old=f'{GAME}/story/{sid}/p1.png'; t=load()[sid]['pages'][0]['text']
prompt=('You MUST call the image_generation tool (do not just answer) exactly ONCE to paint page 1 of a children\'s picture book. Do not write code, do not run shell commands, do not create or edit files. After the image is generated reply with the single word DONE.\n\n'
f'Image 1 = the current page 1 (keep its thick cut-paper and needle-felt papercraft look, warm key light from the upper left). PAGE SENTENCE: "{t}"\nCHANGE: {fix}\n'
'Opaque landscape 1536x1024, the whole canvas is the scene, nothing cropped awkwardly. No text, letters, numbers or logos. No humans or human faces. No frame, no border. Do not copy the look of any real branded product.')
pf=f'{HERE}/logs/{sid}-p1.prompt.txt'; open(pf,'w',encoding='utf8').write(prompt); log=f'{HERE}/logs/{sid}-p1.log'
with open(pf,'rb') as f, open(log,'wb') as l: subprocess.run(['codex','exec','--skip-git-repo-check','-s','read-only','-i',old,'-'],stdin=f,stdout=l,stderr=subprocess.STDOUT,shell=True)
m=re.search(r'session id: (\S+)',open(log,encoding='utf8',errors='replace').read())
img=sorted(glob.glob(f'{cx}/generated_images/{m.group(1)}/*.png')) if m else []
os.makedirs(f'{HERE}/{sid}',exist_ok=True)
if img: shutil.copy(img[-1],f'{HERE}/{sid}/p1.new.png'); print('ok',sid)
else: print('FAIL',sid)

# art-src/game/anime-world/gen.py — 일본 애니풍 배경·아이템·화면 부품을 Codex 로 그린다(원본 PNG 는 저장소 밖 C:). 사용: python gen.py <jobs.json> <lane> <lanes>  (재실행 안전: 이미 있으면 건너뜀)
# jobs.json = [{id, kind, size('16:10'|'3:2'|'1:1'), transparent(bool), refs[...], text(프롬프트 본문)}]
import json,os,subprocess,sys,shutil,glob,re,time
HERE=os.path.dirname(os.path.abspath(__file__)); cx=os.environ.get('CODEX_HOME') or os.path.expanduser('~/.codex')
RAW='D:/workspace/projects/vocaflow/play-raw/d3/anime-world'; os.makedirs(RAW,exist_ok=True); os.makedirs(f'{HERE}/logs',exist_ok=True)
STYLE=('Japanese hand-painted cel anime game art, studio quality: luminous warm cinematic color, delicate dark-plum-tinted linework only where an object needs it, crisp two-step cel shading with soft painterly gradients, '
 'atmospheric depth, rim light, sparkling highlights. ')
TAIL=' Strictly NO text, letters, numbers, logos, signatures or watermark anywhere. No people, no characters, no animals unless the brief names them. Do not copy any existing franchise, character or brand.'
jobs=json.load(open(sys.argv[1],encoding='utf8')); lane=int(sys.argv[2]) if len(sys.argv)>2 else 0; lanes=int(sys.argv[3]) if len(sys.argv)>3 else 1
for i,j in enumerate(jobs):
    if i%lanes!=lane: continue
    dst=f'{RAW}/{j["id"]}.png'
    if os.path.exists(dst) and os.path.getsize(dst)>1000 and not os.environ.get('REDO'): continue
    ratio={'16:10':'Wide 16:10 landscape artboard.','3:2':'Wide 3:2 landscape artboard.','1:1':'Square 1:1 artboard.','2:1':'Very wide 2:1 panoramic landscape artboard (twice as wide as tall, a two-screen-wide scrolling backdrop).'}[j.get('size','16:10')]
    tr=(' The image is an isolated game asset on a fully TRANSPARENT background (real alpha channel, nothing behind it: no ground color, no sky, no shadow plate, no white or colored backdrop).' if j.get('transparent') else '')
    refs=j.get('refs',[]); names=j.get('ref_note','')
    prompt=(f'You MUST call the image_generation tool (do not just answer) exactly ONCE. Do not write code, do not run shell commands, do not create or edit files. After the image is generated reply with the single word DONE.\n\n'
      +(f'Attached references: {names}\n' if refs else '')+STYLE+ratio+tr+'\n'+j['text']+TAIL)
    pf=f'{HERE}/logs/{j["id"]}.prompt.txt'; open(pf,'w',encoding='utf8').write(prompt); log=f'{HERE}/logs/{j["id"]}.log'; t0=time.time()
    with open(pf,'rb') as f, open(log,'wb') as l: subprocess.run(['codex','exec','--skip-git-repo-check','-s','read-only']+sum([['-i',r] for r in refs],[])+['-'],stdin=f,stdout=l,stderr=subprocess.STDOUT,shell=True)
    t=open(log,encoding='utf8',errors='replace').read(); m=re.search(r'session id: (\S+)',t)
    img=sorted(glob.glob(f'{cx}/generated_images/{m.group(1)}/*.png')) if m else []
    if img: shutil.copy(img[-1],dst)
    open(f'{HERE}/gen-runs.jsonl','a',encoding='utf8').write(json.dumps({'id':j['id'],'sec':round(time.time()-t0,1),'ok':bool(img)})+'\n')
    print('ok' if img else 'FAIL',j['id'],flush=True)

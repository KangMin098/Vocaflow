# art-src/game/story-isl6/gen-story.py — 섬 6 이야기 30편(주인공 Ren)을 Codex 로 1쪽부터 차례로 그린다.
# D1 의 story-isl45/gen-story.py 와 같은 방식. 모든 편의 1쪽은 같은 참조 그림 다섯 장(ref/ren)으로 세우고, 2쪽부터는 1쪽+앞 쪽 기준.
# 사용: python gen-story.py <i6-l26-u1>[,...]   출력 unit-fit6-<id>/p<n>.png · 기록 gen-runs.jsonl · fixes.json(쪽별 고침 문장) 지원
import json,os,subprocess,sys,shutil,glob,re,time
HERE=os.path.dirname(os.path.abspath(__file__))
cx=os.environ.get('CODEX_HOME') or os.path.expanduser('~/.codex')
REQ='D:/workspace/projects/vocaflow/worktrees/Vocaflow-play-integration/docs/vocaflow-2.0/PLAY_PAGE_ART_REQUEST_ISL2-6.json'
def load():
    d=json.load(open(REQ,encoding='utf8')); return {x['unit']:x for x in d['stories'] if x['island']==6}
S=load()
R=f'{HERE}/ref/ren'; cast=f'{R}/cast-ren.jpg'; ren5=[cast,f'{R}/ref-ren-turn.jpg',f'{R}/ref-ren-poses.jpg',f'{R}/ref-ren-faces.jpg',f'{R}/ref-ren-parts.jpg']
LOOK=('REN: a calm, cool snow-leopard storyteller (NOT human): white-grey felt fur with rosette spots, teal almond eyes, a navy-purple hair-tuft with a red brow band that carries a small gold star, a teal quill feather at the head, '
 'a red star-patterned tunic with gold trim, a starry navy cloak, a teal sash with a long tail end, dark trousers, brown buttoned boots, a three-part ringed tail, and a small red storybook pouch with a star on the hip. Head to body about 1:2.4 (a slightly taller, less chibi figure than before). Exactly the designs of the character sheet reference images (same face, same colors, same outfit in every picture).')
CRAFT=('Level-3 craft, one clear step richer than a simple felt scene: visible felt fibres and cut-paper layers, woven and quilted textures, printed or stitched patterns on cloth, layered clothing with folds, '
 'TWO light layers (warm key light from the upper left plus a soft cool rim/bounce light from the right), contact shadows and a soft layered ground shadow, small believable props. Still a calm, uncluttered composition.')
FX=os.environ.get('FIXES','fixes.json'); SUF=os.environ.get('SUF','r1')  # 2차 고침은 FIXES=fixes-r2.json SUF=r2
fixes=json.load(open(f'{HERE}/{FX}',encoding='utf8')) if os.path.exists(f'{HERE}/{FX}') else {}
for uid in sys.argv[1].split(','):
    st=S[uid]; sid=st['story_id']; out=f'{HERE}/{sid}'; os.makedirs(out,exist_ok=True)
    for p in st['page_list']:
        n=p['page']; dst=f'{out}/p{n}.png'; fx=fixes.get(sid,{}).get(str(n),'')
        if os.path.exists(dst):
            if fx and not os.path.exists(f'{out}/p{n}.{SUF}.png'): os.replace(dst,f'{out}/p{n}.{SUF}.png')
            else: continue
        hero=bool(p.get('hero_in_picture'))
        if n==1:
            refs=ren5; names='images 1-5 = the character sheet, turn-around, poses, faces and parts of REN (the hero)'
        else:
            p1=f'{out}/p1.png'; prev=f'{out}/p{n-1}.png'
            refs=[p1]+([prev] if n>2 and os.path.exists(prev) else [])
            k=len(refs); names='image 1 = page 1 of this same book'+('; image 2 = the previous page' if k==2 else '')
            if hero:
                refs+=[cast,f'{R}/ref-ren-turn.jpg',f'{R}/ref-ren-poses.jpg']; names+=f'; images {k+1}-{k+3} = character sheet, turn-around and poses of REN'
        who=' Ren (the hero, the "I" in the sentence) is in the picture, in a pose that tells the sentence with the whole body (calm and cool).' if hero else ' Ren is not in this picture unless the sentence needs the storyteller.'
        prompt=(f'You MUST call the image_generation tool (do not just answer) exactly ONCE to paint page {n} of a children\'s picture book. Do not write code, do not run shell commands, do not create or edit files. After the image is generated reply with the single word DONE.\n\n'
        f'The attached references, in order: {names}.\n{LOOK}\n'
        f'PAGE SENTENCE: "{p["text"]}"  KEY WORDS to show clearly: {", ".join(p["words"])}.{who}\n'
        'Paint ONLY what the sentence says (the objects, counts, colors and actions in it), as one clear opaque landscape scene (1536x1024). '+CRAFT+'\n'
        +(f'FIX THIS TIME (the previous attempt failed): {fx}\n' if fx else '')
        +('CONSISTENCY (most important): same stage/backdrop, colors, light and camera distance as image 1, same Ren design, same object designs. Nothing the sentence does not mention.\n' if n>1 else 'Set a simple, clear stage that later pages will reuse.\n')
        +'If the sentence mentions a person (girl, boy, mother, baby, friend...), show it as a faceless needle-felt doll-like figure seen from behind or from the side with NO eyes, NO nose, NO mouth. '
        'No text, letters, numbers or logos anywhere. No human faces. No frame, no border, no white strip; the whole canvas is the scene. Do not copy any existing character or brand.')
        pf=f'{HERE}/logs/{sid}-p{n}.prompt.txt'; open(pf,'w',encoding='utf8').write(prompt)
        log=f'{HERE}/logs/{sid}-p{n}.log'; t0=time.time()
        with open(pf,'rb') as f, open(log,'wb') as l: subprocess.run(['codex','exec','--skip-git-repo-check','-s','read-only']+sum([['-i',r] for r in refs],[])+['-'],stdin=f,stdout=l,stderr=subprocess.STDOUT,shell=True)
        t=open(log,encoding='utf8',errors='replace').read(); m=re.search(r'session id: (\S+)',t)
        img=sorted(glob.glob(f'{cx}/generated_images/{m.group(1)}/*.png')) if m else []
        if img: shutil.copy(img[-1],dst)
        open(f'{HERE}/gen-runs.jsonl','a',encoding='utf8').write(json.dumps({'story':sid,'page':n,'sec':round(time.time()-t0,1),'ok':bool(img),'fix':bool(fx)},ensure_ascii=False)+'\n')
        print('ok' if img else 'FAIL',sid,n,flush=True)
        if not img and n==1: break

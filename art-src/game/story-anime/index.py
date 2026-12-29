# art-src/game/story-anime/index.py — papercut/story-anime/<source_id>/p<n>.webp 전체 표 → papercut/story-anime/index.json (source_id · page · file · sha256 · bytes). DB 는 쓰지 않는다(구현이 잇는다).
import os,re,json,hashlib,glob
H=os.path.dirname(os.path.abspath(__file__)); B=os.path.abspath(f'{H}/../../../apps/web/public/kids/papercut/story-anime'); rows=[]
for sid in sorted(os.listdir(B)):
    d=f'{B}/{sid}'
    if not os.path.isdir(d): continue
    for p in glob.glob(f'{d}/p*.webp'):
        m=re.fullmatch(r'p(\d+)\.webp',os.path.basename(p))
        if not m: continue
        b=open(p,'rb').read(); rows.append({'source_id':sid,'page':int(m.group(1)),'file':f'kids/papercut/story-anime/{sid}/p{m.group(1)}.webp','sha256':hashlib.sha256(b).hexdigest(),'bytes':len(b)})
rows.sort(key=lambda r:(r['source_id'],r['page']))
json.dump({'schema':'vocaflow/story-anime-index@1','count':len(rows),'books':len({r['source_id'] for r in rows}),'note':'file 은 apps/web/public 기준. 옛 종이 결 쪽은 papercut/story/unit-fit-* 에 그대로 있다.','rows':rows},open(f'{B}/index.json','w',encoding='utf8'),ensure_ascii=False,indent=1)
print(len(rows),len({r['source_id'] for r in rows}))

# art-src/game/story-anime-b/mkindex.py — 다시 그린 쪽의 표 apps/web/public/kids/papercut/story-anime/index.json (source_id · 쪽 · 파일 · sha256 · 바이트). DB 는 쓰지 않는다.
import os,json,hashlib,re,glob
O=os.path.abspath(os.path.dirname(os.path.abspath(__file__))+'/../../../apps/web/public/kids/papercut/story-anime'); rows=[]
for f in sorted(glob.glob(O+'/own-*/p*.webp')):
    sid=os.path.basename(os.path.dirname(f)); n=int(re.findall(r'\d+',os.path.basename(f))[0])
    rows.append({'source_id':sid,'page':n,'file':f'{sid}/p{n}.webp','sha256':hashlib.sha256(open(f,'rb').read()).hexdigest(),'bytes':os.path.getsize(f)})
rows.sort(key=lambda r:(r['source_id'],r['page']))
json.dump({'made':'2026-12-29','note':'섬 4·5·6 다시 그린 쪽(D3). 섬 1~3 은 D1 의 폴더.','count':len(rows),'rows':rows},open(O+'/index.json','w',encoding='utf8'),ensure_ascii=False,indent=0); print(len(rows))

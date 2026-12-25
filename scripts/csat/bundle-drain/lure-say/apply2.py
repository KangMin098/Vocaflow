# 2차 — 「무관해요」처럼 풀어 말한 조각에 도장 말을 넣은 것을 적용한다. 꾸러미(packets2)의 file · ptr · pos 로 자리를 찾는다.
#   python3 scripts/csat/bundle-drain/lure-say/apply2.py
import json,glob
D='scripts/csat/bundle-drain/lure-say'
out=json.load(open(f'{D}/out/pass2-out.json',encoding='utf-8'))
pk={p['fkey']:p for f in glob.glob(f'{D}/packets2/*.json') for p in json.load(open(f,encoding='utf-8'))}
files={};done=skip=0
for fkey,ch in out.items():
    p=pk[fkey]; j=files.setdefault(p['file'],json.load(open(p['file'],encoding='utf-8'))); fr=j
    for k in p['ptr']: fr=fr[k]
    for i,new in ch.items():
        ci,si=p['pos'][int(i)]
        if fr['cues'][ci]['s'][si]!=p['strings'][i]: skip+=1; continue
        fr['cues'][ci]['s'][si]=new; done+=1
for path,j in files.items(): open(path,'w',encoding='utf-8',newline='\n').write(json.dumps(j,ensure_ascii=False,indent=2)+'\n')
print('바꾼 문자열',done,'건너뜀',skip,'파일',len(files))

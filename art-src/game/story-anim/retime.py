# python retime.py — 섬 1 이야기 영상의 문장 사이 빈 구간을 1초 안으로 줄여 다시 묶는다(v2). 낭독·움직임 시각은 그대로, 문장 끝 꼬리만 자른다.
import json,subprocess,hashlib,os,sys,re
GAP=1000; MARGIN=70; MINTAIL=120
d=json.load(open('stories.json',encoding='utf-8'))
def run(*a): subprocess.check_call(['ffmpeg','-v','error','-y',*a])
def dur(f): return float(subprocess.check_output(['ffprobe','-v','error','-show_entries','format=duration','-of','csv=p=0',f]))
new=[]
for s in d['stories']:
    if re.search(r'-v[3-9]\.mp4$',s['file']) or s.get('retimed'): new.append(s); continue
    src=s['file']; base=re.sub(r'-(2d)-v(\d+)\.mp4$',lambda m:f'-2d-v{int(m.group(2))+1 if m.group(2)!="1" else 2}.mp4',src)
    if base==src: base=src.replace('.mp4','-r.mp4')
    if src.endswith('-v2.mp4') and 'i-run' in src: base='i-run-and-i-sit-2d-v3.mp4'
    S=s['sentences']; parts=[]; ns=[]; t=0
    for i,x in enumerate(S):
        lead=x['speechStartMs']-x['sceneStartMs']
        nxt=S[i+1]['speechStartMs']-S[i+1]['sceneStartMs'] if i+1<len(S) else 0
        tail=max(MINTAIL,GAP-nxt-MARGIN) if i+1<len(S) else 700
        tail=min(tail,x['sceneEndMs']-x['speechEndMs'])
        a=x['sceneStartMs']; b=x['speechEndMs']+tail
        p=f'_p{i}.mp4'; run('-i',src,'-ss',f'{a/1000:.3f}','-t',f'{(b-a)/1000:.3f}','-c:v','libx264','-preset','medium','-crf','18','-pix_fmt','yuv420p','-r','30','-c:a','aac','-b:a','128k','-ar','44100',p)
        L=int(round(dur(p)*1000)); parts.append(p)
        y=dict(x); y.update(sceneStartMs=t,speechStartMs=t+lead,speechEndMs=t+(x['speechEndMs']-a),sceneEndMs=t+L); ns.append(y); t+=L
    open('_l.txt','w').write(''.join(f"file '{p}'\n" for p in parts))
    run('-f','concat','-i','_l.txt','-c','copy','-movflags','+faststart',base)
    for p in parts: os.remove(p)
    # 자동 검사: 문장 사이 빈 구간, 길이, 시간표 어긋남
    gaps=[ns[i+1]['speechStartMs']-ns[i]['speechEndMs'] for i in range(len(ns)-1)]
    real=int(round(dur(base)*1000)); drift=abs(real-ns[-1]['sceneEndMs'])
    assert max(gaps)<=GAP and drift<=50,(s['storyId'],gaps,drift)
    h=hashlib.sha256(open(base,'rb').read()).hexdigest()
    y=dict(s); y.update(file=base,sha256=h,bytes=os.path.getsize(base),durationMs=real,sentences=ns,retimedFrom=src,maxGapMs=max(gaps)); new.append(y)
    print(s['storyId'],base,real/1000,'gaps',gaps,'drift',drift)
d['stories']=new
json.dump(d,open('stories.json','w',encoding='utf-8'),ensure_ascii=False,indent=1)

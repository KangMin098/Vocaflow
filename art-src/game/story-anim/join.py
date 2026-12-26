# python3 join.py out.mp4 narr_dir "file:start:dur,..."  — 장면을 재인코딩 없이 잇고 낭독을 제 시각에 얹는다
import sys,subprocess,os
out,nd,spec=sys.argv[1:4]; L=[s.split(':') for s in spec.split(',')]
dur=lambda f:float(subprocess.check_output(['ffprobe','-v','error','-show_entries','format=duration','-of','csv=p=0',f]))
open('jl.txt','w').write(''.join(f"file '{f}.mp4'\n" for f,_ in L)); t=0; inp=[];fl=[]
for i,(f,s) in enumerate(L):
    inp+=['-i',f'{nd}/p{i+1:02d}s1-clear.wav']; ms=int((t+float(s))*1000); fl.append(f'[{i+1}:a]adelay={ms}:all=1[a{i}]'); print(f,'start',round(t,2),'voice',ms/1000); t+=dur(f+'.mp4')
fl.append(''.join(f'[a{i}]' for i in range(len(L)))+f'amix=inputs={len(L)}:normalize=0,apad=whole_dur={t}[a]')
subprocess.check_call(['ffmpeg','-v','error','-y','-f','concat','-i','jl.txt']+inp+['-filter_complex',';'.join(fl),'-map','0:v','-map','[a]','-c:v','copy','-c:a','aac','-b:a','128k','-t',str(t),'-movflags','+faststart',out]); print(out,dur(out))

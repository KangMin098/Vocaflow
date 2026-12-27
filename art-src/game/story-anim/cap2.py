# 검토용 자막판: python3 cap2.py font in.mp4 out.mp4 "sec|문장;sec|문장"
import subprocess,sys
from PIL import Image,ImageDraw,ImageFont
f=ImageFont.truetype(sys.argv[1],52); L=[x.split('|') for x in sys.argv[4].split(';')]; inp=[];fc="[0:v]pad=1152:880:0:0:color=0xFFF8EC[b0];";t=0
for i,(d,s) in enumerate(L):
    d=float(d); im=Image.new('RGB',(1152,112),(255,248,236));ImageDraw.Draw(im).text((576,56),s,font=f,fill=(48,44,60),anchor='mm');im.save(f'cap{i}.png')
    inp+=['-i',f'cap{i}.png']; fc+=f"[b{i}][{i+1}:v]overlay=0:768:enable='gte(t,{t:.3f})*lt(t,{t+d:.3f})'[b{i+1}];";t+=d
subprocess.check_call(['ffmpeg','-y','-v','error','-i',sys.argv[2],*inp,'-filter_complex',fc.rstrip(';'),'-map',f'[b{len(L)}]','-map','0:a','-c:a','copy','-c:v','libx264','-crf','19','-preset','veryfast','-pix_fmt','yuv420p','-movflags','+faststart',sys.argv[3]])

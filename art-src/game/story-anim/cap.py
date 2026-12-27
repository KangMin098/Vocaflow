import subprocess,glob
from PIL import Image,ImageDraw,ImageFont
import sys
D=[5.4,5.6,4.6,4.4,6.0,7.6]; T=["Up, up, up!","I run and run!","Down, down, down!","I sit down.","I eat my bread.","Here is Mom, and I sleep."]
f=ImageFont.truetype(sys.argv[1],52)
inp=[];fc="[0:v]pad=1152:880:0:0:color=0xFFF8EC[b0];";t=0
for i,(d,s) in enumerate(zip(D,T)):
    im=Image.new('RGB',(1152,112),(255,248,236));ImageDraw.Draw(im).text((576,56),s,font=f,fill=(48,44,60),anchor='mm');im.save(f'cap{i}.png')
    inp+=['-i',f'cap{i}.png']; fc+=f"[b{i}][{i+1}:v]overlay=0:768:enable='gte(t,{t:.3f})*lt(t,{t+d:.3f})'[b{i+1}];";t+=d
subprocess.check_call(['ffmpeg','-y','-loglevel','error','-i','i-run-and-i-sit-2d-v1.mp4',*inp,'-filter_complex',fc.rstrip(';'),'-map','[b6]','-c:v','libx264','-crf','19','-preset','veryfast','-pix_fmt','yuv420p','-movflags','+faststart','i-run-and-i-sit-2d-v1-review.mp4'])

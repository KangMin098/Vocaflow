# 부엌 · 시장 · 기계방의 뒤(1500×900) — D3 의 한 장짜리 배경 앞에 물건을 놓는 널판을 세운다. 널판 윗면(555~650)과 앞면의 자리는 옛 그림과 같다.
# 쓰는 법: make-bench.py <D3 그림 폴더> <anime/bg>
import sys
import numpy as np
from PIL import Image,ImageDraw,ImageFilter,ImageEnhance
D,O=sys.argv[1:3]; W,H=1500,900; TOP,EDGE=555,650
wood=Image.open(D+'/flat-cabin1.webp').convert('RGB')
def board(tone):
    top=wood.crop((300,960,1748,1180)).resize((W,EDGE-TOP),Image.LANCZOS); top=ImageEnhance.Brightness(top).enhance(1.08)
    p=wood.crop((250,700,620,860)).rotate(90,expand=True).resize((150,H-EDGE)); front=Image.new('RGB',(W,H-EDGE)); [front.paste(p if i%2 else p.transpose(Image.FLIP_LEFT_RIGHT),(i*150,0)) for i in range(10)]; front=ImageEnhance.Brightness(front).enhance(.86)
    b=Image.new('RGB',(W,H-TOP)); b.paste(top,(0,0)); b.paste(front,(0,EDGE-TOP)); d=ImageDraw.Draw(b)
    for i in range(1,10): d.line((i*150,EDGE-TOP+22,i*150,H-TOP),fill=(112,58,36),width=4); d.line((i*150+4,EDGE-TOP+22,i*150+4,H-TOP),fill=(250,176,104),width=2)
    g=EDGE-TOP; d.rectangle((0,g-4,W,g+20),fill=(222,140,74)); d.line((0,g-4,W,g-4),fill=(255,226,164),width=4); d.line((0,g+20,W,g+20),fill=(98,50,36),width=5); d.line((0,1,W,1),fill=(98,50,36),width=4); d.line((0,6,W,6),fill=(255,224,160),width=3)
    a=np.asarray(b).astype(float); y=np.arange(H-TOP)[:,None,None]; a=np.where((y>g+20)&(y<g+70),a*(.7+.3*(y-g-20)/50),a); a=a*np.array(tone); return Image.fromarray(np.clip(a,0,255).astype(np.uint8))
for n,shift,tone in [('kitchen',245,(1,.97,1)),('market',60,(1,.97,.98)),('machine',240,(1,.96,.96))]:
    a=Image.open(f'{D}/flat-back-{n}.webp').convert('RGB'); a=a.crop((0,shift,2048,min(1280,shift+760))).resize((W,round(760*W/2048)),Image.LANCZOS); c=Image.new('RGB',(W,H)); c.paste(a,(0,0)); c=c.filter(ImageFilter.GaussianBlur(1.6))
    s=Image.new('L',(W,H),0); ImageDraw.Draw(s).rectangle((0,TOP-14,W,TOP),fill=150); c=Image.composite(Image.new('RGB',(W,H),(90,44,48)),c,s.filter(ImageFilter.GaussianBlur(10))); c.paste(board(tone),(0,TOP)); c.save(f'{O}/bench-{n}.webp',quality=86,method=6)

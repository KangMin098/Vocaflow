# 섬이 열리는 장면의 바다 — 종이 겹을 코드로 그린다. 돌리기: STORY_DIR=… python make_sea.py <out dir>
import os,sys
_h=os.path.dirname(os.path.abspath(__file__)); _c=next(p for p in (_h+'/../castle/make_castle.py',_h+'/make_castle.py') if os.path.exists(p))
exec(open(_c,encoding='utf8').read().split('\nSTONE,')[0])
W_,H_=1500,900; R=np.arange(H_)[:,None]; X=np.arange(W_)[None,:]; g=np.clip(np.arange(H_)/400,0,1)[:,None,None]
b=rgb(0x9FD6F2)*(1-g)+rgb(0xFDEBCB)*g; b=np.repeat(b,W_,1)+grain(H_,W_,5)[...,None]
# 햇살: 넓은 종이 띠
for k in range(9):
    a=-math.pi/2+(k-4)*.33; t=np.arctan2(R-400.,X-750.); m=np.clip((.075-np.abs(t-a))*60,0,1)*(R<404); b=b+(rgb(0xFFF6D8)-b)*(m*.34)[...,None]
def row(y0,am,l,p,c,sh=.12):
    global b
    Y=y0-am*np.abs(np.sin(X/l*math.pi+p))**.7; m=np.clip(R-Y+.5,0,1); s=np.clip(1-(Y-R)/12,0,1)*(R<Y)*sh; b=b*(1-s)[...,None]
    k=rgb(c)*(1-.14*np.clip((R-Y)/90,0,1))[...,None]+grain(H_,W_,int(y0))[...,None]*1.1+(np.clip(1-np.abs(R-Y-2)/2.2,0,1)*20)[...,None]; b=b*(1-m[...,None])+k*m[...,None]
for i,(y,am,l,c) in enumerate(((400,7,46,0x7CCFC6),(432,9,60,0x5DBFB8),(476,11,78,0x45AFA9),(530,13,96,0x34A09B),(596,16,118,0x27918E),(680,18,140,0x1E8382),(780,20,166,0x187676))): row(y,am,l,i*1.1,c)
OUTB=np.clip(b,0,255).astype(np.uint8); cv2.imwrite(f'{OUT}/sea-bg.webp',OUTB[...,::-1],[cv2.IMWRITE_WEBP_QUALITY,86])
for n,(c,q) in enumerate(((0x2C9994,4),(0x1E8584,3))):
    w=512; h=150; x=np.arange(w)[None,:]; r=np.arange(h)[:,None]; Y=30-20*np.abs(np.sin(x/w*math.pi*q))**.7; m=np.clip(r-Y+.5,0,1); gg=np.tile(hp,(1,2))[:h,:256]; gg=np.hstack([gg,gg[:,::-1]])
    k=rgb(c)*(1-.12*np.clip((r-Y)/110,0,1))[...,None]+gg[...,None]*1.1+(np.clip(1-np.abs(r-Y-2)/2.2,0,1)*22)[...,None]
    im=np.dstack([np.clip(k,0,255)[...,::-1],m*255]).astype(np.uint8); cv2.imwrite(f'{OUT}/sea-wave-{n+1}.webp',im,[cv2.IMWRITE_WEBP_QUALITY,88])
print({f:os.path.getsize(f'{OUT}/{f}') for f in os.listdir(OUT)})

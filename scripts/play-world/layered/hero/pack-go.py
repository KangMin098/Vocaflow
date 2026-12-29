# 친구의 움직임 낱장 다섯(걷기 둘 · 움츠림 · 공중 · 닿음)을 한 판으로 묶는다. 판의 크기 · 발끝 · 키는 몸짓 다섯 장(sheet-buddies.json)과 같다.
# 쓰는 법: pack-go.py <낱장 폴더> <anime/friend> <rig/sheet-moves.json> <이름-모습> …   낱장은 <폴더>/<이름-모습>/<자세>.webp(640×640, 발끝 y 590)
import json,os,sys
from PIL import Image
from rectpack import newPacker, PackingMode
src,out,js,*who=sys.argv[1:]; D=json.load(open(js)) if os.path.exists(js) else {}
for key in who:
    name,form=key.split('-'); cells=[]
    for p in ('walk-a','walk-b','prepare','air','land'):
        a=Image.open(f'{src}/{key}/{p}.webp').convert('RGBA'); assert a.size==(640,640),(key,p,a.size)
        a.putalpha(a.getchannel('A').point(lambda v:0 if v<6 else v)); x0,y0,x1,y1=a.getbbox(); cells.append((a.crop((x0,y0,x1,y1)),x0,y0+(590-y1 if p=='air' else 0))) # 뜨는 높이는 장면이 준다
    best=None
    for w in range(480,1500,40):
        pk=newPacker(mode=PackingMode.Offline,rotation=False)
        for i,(im,_,_) in enumerate(cells): pk.add_rect(im.width+4,im.height+4,i)
        pk.add_bin(w,2000); pk.pack(); R=pk.rect_list()
        if len(R)<len(cells): continue
        ww=(max(r[1]+r[3] for r in R)+3)//4*4; hh=(max(r[2]+r[4] for r in R)+3)//4*4
        if best is None or ww*hh<best[0]: best=(ww*hh,ww,hh,R)
    _,ww,hh,R=best; S=Image.new('RGBA',(ww,hh)); F=[None]*5
    for _,x,y,w,h,i in R: im,ox,oy=cells[i]; S.paste(im,(x+2,y+2)); F[i]=[x+2,y+2,im.width,im.height,ox,oy]
    S.save(f'{out}/{key}-go.webp',quality=90,method=6); D.setdefault(name,{})[form]=[ww,hh,F]; print(key,ww,hh,round(ww*hh*4/1048576,1),'MB',os.path.getsize(f'{out}/{key}-go.webp')//1024,'KB')
json.dump(D,open(js,'w'),separators=(',',':')); open(js,'a').write('\n')

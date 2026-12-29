# 첫 고르기에서만 쓰는 가벼운 벌: 네 아이의 첫 모습에서 자세 여덟만 0.8배로 묶는다. 고른 뒤에 온 벌을 올린다.
# 쓰는 법: pack-pick.py <anime/hero> <rig/heroes.json> <rig/heroes-pick.json>
import json,sys
from PIL import Image
from rectpack import newPacker,PackingMode
src,js,out=sys.argv[1:4]; J=json.load(open(js)); Z=.8; KEEP=['idle','front','wave','greet','run-a','run-b','walk-a','walk-b']; TALK=['idle','front','wave','greet']; R={'density':Z,'kits':{}}
for kit in ['kit-1','jun-1','mo-1','ari-1']:
    a=J[kit]; im=Image.open(f'{src}/{kit}.webp').convert('RGBA'); items={('poses',n):a['poses'][n] for n in KEEP}|{('patches',n):v for n,v in a['patches'].items() if n.rsplit('-',1)[0] in TALK}
    cells={k:im.crop((v[0],v[1],v[0]+v[2],v[1]+v[3])).resize((max(1,round(v[2]*Z)),max(1,round(v[3]*Z))),Image.LANCZOS) for k,v in items.items()}; best=None; keys=list(cells)
    for w in range(560,1400,40):
        pk=newPacker(mode=PackingMode.Offline,rotation=False); [pk.add_rect(cells[k].width+4,cells[k].height+4,i) for i,k in enumerate(keys)]; pk.add_bin(w,2000); pk.pack(); L=pk.rect_list()
        if len(L)<len(keys): continue
        W=(max(r[1]+r[3] for r in L)+3)//4*4; H=(max(r[2]+r[4] for r in L)+3)//4*4
        if best is None or W*H<best[0]: best=(W*H,W,H,L)
    _,W,H,L=best; S=Image.new('RGBA',(W,H)); o={'pins':a['pins'],'top':a['top'],'gap':a['gap'],'poses':{},'patches':{}}
    for _,x,y,w,h,i in L: (g,n),c=keys[i],cells[keys[i]]; S.paste(c,(x+2,y+2)); o[g][n]=[x+2,y+2,c.width,c.height]+items[keys[i]][4:]
    S.save(f'{src}/pick-{kit[:-2]}.webp',quality=90,method=4); R['kits'][kit[:-2]]=o; print(kit,(W,H),round(W*H*4/1e6,1),'MB <-',round(im.width*im.height*4/1e6,1))
json.dump(R,open(out,'w'),separators=(',',':')); open(out,'a').write('\n')

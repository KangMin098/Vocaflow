# art-src/game/story-anime/sheets.py — 책별 검수 시트(친구 참조 + 쪽 그림)
import json,sys,os
from PIL import Image,ImageDraw
J='D:/workspace/projects/vocaflow/worktrees/Vocaflow-play-method-admin/docs/vocaflow-2.0/PLAY_WORD_FRIENDS_PAGE_REDRAW.json'
d=json.load(open(J,encoding='utf8'))
isl=int(sys.argv[1]) if len(sys.argv)>1 else 1
books={}
for r in d['rows']:
    if r['island']==isl and r['redraw']=='yes': books.setdefault(r['source_id'],[]).append(r)
W=480;H=320
for sid,rs in books.items():
    fr=sorted({f['name'] for r in rs for f in r['friends']})
    cols=3;rows=(len(rs)+cols-1)//cols
    sh=Image.new('RGB',(cols*W,170+rows*(H+22)),'white');dr=ImageDraw.Draw(sh)
    x=0
    for n in fr:
        p=f'C:/vf-raw/friend-ref/{n}-a.png'
        if os.path.exists(p):
            im=Image.open(p).convert('RGBA');im.thumbnail((150,150));bg=Image.new('RGB',im.size,'white');bg.paste(im,mask=im.split()[3]);sh.paste(bg,(x,18));dr.text((x,2),n,fill='black');x+=160
    for i,r in enumerate(rs):
        p=f"C:/vf-raw/story-anime/{sid}/p{r['page']}.png"
        im=Image.open(p).convert('RGB').resize((W,H));cx=(i%cols)*W;cy=170+(i//cols)*(H+22)
        sh.paste(im,(cx,cy+20));dr.text((cx+2,cy+4),f"p{r['page']} {r['text'][:60]} | {','.join(f['name'] for f in r['friends'])}",fill='black')
    sh.save(f'C:/vf-raw/story-anime/_sheets/{sid}.jpg',quality=85)
print(len(books))

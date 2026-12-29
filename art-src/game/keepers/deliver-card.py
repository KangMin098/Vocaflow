# art-src/game/keepers/deliver-card.py [이름...] — play-raw/d1/keeper-card/<이름>.png → apps/web/public/kids/papercut/keeper-card/<이름>.webp (1536x1024 q82) + 대조판 play-raw/d1/keeper-card/sheet.jpg
import os,sys
from PIL import Image,ImageDraw
HERE=os.path.dirname(os.path.abspath(__file__)); RAW=os.environ.get('RAW','D:/workspace/projects/vocaflow/play-raw/d1')
APP=os.path.abspath(f'{HERE}/../../../apps/web/public/kids/papercut/keeper-card'); os.makedirs(APP,exist_ok=True)
nm=sys.argv[1:] or ['tam','gus','wen','lok','zin','pem']
W,H=600,400; sh=Image.new('RGB',(W*3,H*2),'white')
for i,n in enumerate(nm):
    im=Image.open(f'{RAW}/keeper-card/{n}.png').convert('RGB').resize((1536,1024),Image.LANCZOS); im.save(f'{APP}/{n}.webp',quality=82)
    sh.paste(im.resize((W,H)),((i%3)*W,(i//3)*H)); ImageDraw.Draw(sh).text(((i%3)*W+4,(i//3)*H+4),n,fill=(255,255,255))
sh.save(f'{RAW}/keeper-card/sheet.jpg',quality=85); print('ok',len(nm))

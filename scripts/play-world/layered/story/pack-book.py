# 친구 책의 쪽 그림(D1, 1536×1024)에서 앞의 네 쪽을 작게 이어 한 장으로 만든다. 책을 여는 장면에서 넘어가는 쪽의 앞뒤에 붙는다.
# 쓰는 법: pack-book.py <friend-book/i1> <anime/book> <이름> …
import sys
from PIL import Image
src,out,*who=sys.argv[1:]
for n in who:
    s=Image.new('RGB',(1080,720))
    for i in range(4): s.paste(Image.open(f'{src}/{n}/p{i+1}.webp').convert('RGB').resize((540,360),Image.LANCZOS),(i%2*540,i//2*360))
    s.save(f'{out}/pages-{n}.webp',quality=86,method=6)

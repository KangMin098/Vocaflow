# art-src/game/prepare-recheck-r23.py
"""Prepare final corrected bytes and frozen independent recheck inputs, without generating."""
from pathlib import Path
import argparse
import copy
import hashlib
import json
import math
from PIL import Image, ImageDraw, ImageFont

GAME=Path(__file__).resolve().parent
WORK=GAME/'story/_wip/review-r23'
BASE=json.loads((GAME/'story/_wip/review-r22/job.json').read_text(encoding='utf-8'))
FONT=ImageFont.truetype('C:/Windows/Fonts/arial.ttf',18)

def sha(p):return hashlib.sha256(Path(p).read_bytes()).hexdigest()
def read(p):return json.loads(Path(p).read_text(encoding='utf-8'))
def update(row,file):return {**row,'image':str(file),'image_sha256':sha(file)}
def visible_bytes(im):
    # Lossless WebP may discard RGB at alpha=0; compare all visible pixels and alpha.
    clean=Image.new('RGBA',im.size)
    clean.paste(im,(0,0),im.getchannel('A').point(lambda a:255 if a else 0))
    return clean.tobytes()
def packed(source,side,box):
    image=Image.open(source).convert('RGBA')
    bounds=image.getchannel('A').getbbox()
    if not bounds or image.getextrema()[3][0]!=0:raise ValueError('Expected real transparent cutout: '+str(source))
    image=image.crop(bounds)
    image.thumbnail((box,box),Image.Resampling.LANCZOS)
    result=Image.new('RGBA',(side,side))
    result.alpha_composite(image,((side-image.width)//2,(side-image.height)//2))
    return result
def contact(name,items,cols=4,cell=(400,400)):
    cw,ch=cell
    canvas=Image.new('RGB',(cols*cw,math.ceil(len(items)/cols)*(ch+30)),(230,230,230))
    draw=ImageDraw.Draw(canvas)
    for n,it in enumerate(items):
        im=Image.open(it['image']).convert('RGBA')
        if it.get('crop'):im=im.crop(it['crop'])
        im.thumbnail((cw-16,ch-16),Image.Resampling.LANCZOS)
        canvas.paste(im,((n%cols)*cw+(cw-im.width)//2,(n//cols)*(ch+30)+(ch-im.height)//2),im)
        draw.text(((n%cols)*cw+8,(n//cols)*(ch+30)+ch+3),it['id'],font=FONT,fill=(20,20,20))
    dst=WORK/(name+'.png');canvas.save(dst);return str(dst)

def items():
    plan=read(WORK/'correction-plan.json')['items']
    out=GAME/'words-isl3/_wip/r23/out'
    (out/'pics').mkdir(parents=True,exist_ok=True)
    original=Image.open(GAME/'words-isl3/_wip/r22/out/words-06.webp').convert('RGBA')
    sheet=original.copy();changes=[];cards=[];large=[]
    for correction in plan:
        id=correction['id'];raw=Path(correction['output'])
        if id.startswith('large:'):
            if min(Image.open(raw).size)<1024:raise ValueError('Large correction undersized')
            large.append(update(next(r for r in BASE['large'] if r['id']==id),raw));continue
        base=next(r for r in BASE['cards'] if r['id']==id)
        if base.get('crop'):
            rect=tuple(base['crop']);sheet.paste((0,0,0,0),rect)
            sheet.alpha_composite(packed(raw,200,180),(rect[0],rect[1]));changes.append(rect)
        else:
            file=out/'pics'/f'{id.split(":")[1]}.webp';packed(raw,400,360).save(file,'WEBP',lossless=True)
            cards.append(update(base,file))
    file=out/'words-06.webp';sheet.save(file,'WEBP',lossless=True)
    final=Image.open(file).convert('RGBA')
    for base in BASE['cards']:
        if Path(base['image']).name!='words-06.webp':continue
        rect=tuple(base['crop'])
        if rect in changes:cards.append(update(base,file))
        elif visible_bytes(original.crop(rect))!=visible_bytes(final.crop(rect)):raise ValueError('Unchanged cell mutated')
    book=GAME/'cutout/_wip/r23/props/book.r2.png'
    props=[update(next(r for r in BASE['props'] if r['id']=='prop:book'),book)]
    return {'schema':1,'status':'FROZEN_FOR_INDEPENDENT_RECHECK','refs':BASE['refs'],'books':[],'cards':cards,'card_contacts':[contact('corrected-cards',cards)],'large':large,'large_contacts':[contact('corrected-van',large,1,(700,700))],'cutouts':[],'props':props,'prop_contact':contact('corrected-book',props,1,(700,700)),'policy':BASE['policy'],'scope':'Only 8 failed card images, failed van and failed book. Inspect originals on light/dark alpha composites; white body surfaces must be opaque. Reuse all unrelated pass images. Words06 other 14 cells verified byte-identical decoded RGBA.'}

def books():
    rows=read(WORK/'book-correction-plan.json')['items'];byid={r['id']:r for r in rows};books=[]
    for old in BASE['books']:
        if not any(p['id'] in byid for p in old['pages']):continue
        book=copy.deepcopy(old)
        for page in book['pages']:
            change=byid.get(page['id']);page['full_page_review']=bool(change)
            if change:page.update(update(page,change['output']))
        book['contact']=contact('corrected-'+book['id'],book['pages'],2,(768,512))
        books.append(book)
    return {'schema':1,'status':'FROZEN_FOR_INDEPENDENT_RECHECK','refs':BASE['refs'],'books':books,'cards':[],'large':[],'cutouts':[],'props':[],'policy':BASE['policy'],'scope':'Five failed books only. Recheck actual unchanged question choices/answer and full-book consistency. Full seven+admin review for six changed pages. Other pages retain prior exact bytes. Do not read other models verdicts or production prompts.'}

if __name__=='__main__':
    ap=argparse.ArgumentParser();ap.add_argument('kind',choices=['items','books']);args=ap.parse_args()
    job=items() if args.kind=='items' else books()
    path=WORK/(args.kind+'-corrections-job.json')
    path.write_text(json.dumps(job,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
    print(json.dumps({'input':str(path),'sha256':sha(path),'books':len(job['books']),'cards':len(job['cards']),'large':len(job['large']),'props':len(job['props'])}))

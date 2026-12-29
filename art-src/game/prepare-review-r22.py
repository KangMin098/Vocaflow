# art-src/game/prepare-review-r22.py
"""Freeze review inputs and compose display-only contact sheets from final draft bytes."""
from pathlib import Path
import hashlib
import json
import math
from PIL import Image, ImageDraw, ImageFont
GAME=Path(__file__).resolve().parent
OUT=GAME/'story/_wip/review-r22'
OUT.mkdir(parents=True,exist_ok=True)
font=ImageFont.truetype('C:/Windows/Fonts/arial.ttf',18)
def sha(f):return hashlib.sha256(Path(f).read_bytes()).hexdigest()
def item(id,file,**extra):return {'id':id,'image':str(Path(file).resolve()),'image_sha256':sha(file),**extra}
def contact(name,items,cols=4,cell=(360,360)):
    cw,ch=cell
    canvas=Image.new('RGB',(cols*cw,math.ceil(len(items)/cols)*(ch+30)),(238,238,238))
    draw=ImageDraw.Draw(canvas)
    for n,it in enumerate(items):
        image=Image.open(it['image']).convert('RGBA')
        if it.get('crop'):
            image=image.crop(tuple(it['crop']))
        image.thumbnail((cw-16,ch-16),Image.Resampling.LANCZOS)
        x=(n%cols)*cw+(cw-image.width)//2;y=(n//cols)*(ch+30)+(ch-image.height)//2
        canvas.paste(image,(x,y),image)
        draw.text(((n%cols)*cw+8,(n//cols)*(ch+30)+ch+4),it['id'],font=font,fill=(25,25,25))
    file=OUT/(name+'.png');canvas.save(file)
    return str(file)

snapshot=json.loads((GAME/'story/book-source-r21.json').read_text(encoding='utf-8'))
plan=json.loads((GAME/'story/revision-plan-r21.json').read_text(encoding='utf-8'))
queue=(GAME/'story/_wip/_codexwait.txt').read_text(encoding='utf-8').splitlines()
revisions={r['id']:r for r in plan['revisions'] if r.get('status')=='GENERATED_REVIEW_PENDING'}
initial={('unit-fit-colors-race-01',n) for n in range(1,8)}|{('unit-fit-island-review',n) for n in range(5,9)}
books=[]
for story in snapshot['stories']:
    pages=[]
    for page in story['pages']:
        sid=story['id'];n=page['n'];id=f'story-{sid}-p{n}'
        row=next((s for s in queue if s.startswith(id+' ')),None)
        if id in revisions:file=GAME/revisions[id]['file']
        elif row:file=GAME/f'story/_wip/{sid}/p{n}.r{row.split()[1]}.png'
        elif (sid,n) in initial:
            k=2 if sid=='unit-fit-island-review' and n in (5,6) else 1
            file=GAME/f'story/_wip/{sid}/p{n}.r{k}.png'
        else:file=GAME/f'story/{sid}/p{n}.png'
        pages.append(item(f'{sid}/p{n}',file,text=page['text'],page=n,full_page_review=(id in revisions or (sid,n) in initial)))
    books.append({'id':story['id'],'question':story['question'],'pages':pages,'contact':contact('book-'+story['id'],pages,2,(768,512))})

p=json.loads((GAME/'words-isl3/_wip/r22/plan.json').read_text(encoding='utf-8'))
cards=[];card_views=[]
for sheet in p['sheets']:
    if sheet.get('kind')=='individual-pics-source':continue
    file=GAME/f'words-isl3/_wip/r22/out/{sheet["name"]}.webp'
    for i,word in enumerate(sheet['words']):cards.append(item(f'{sheet["name"]}:{word}',file,word=word,meaning=p['meanings'].get(word),crop=[(i%4)*200,(i//4)*200,(i%4+1)*200,(i//4+1)*200]))
for row in p['pics']:
    word=row['word'];cards.append(item('pic:'+word,GAME/f'words-isl3/_wip/r22/out/pics/{word}.webp',word=word,meaning=p['meanings'].get(word)))
for i in range(0,len(cards),16):card_views.append(contact('cards-'+str(i//16+1),cards[i:i+16]))

large=[];large_views=[]
for job in json.loads((GAME/'W2/_wip/jobs.json').read_text(encoding='utf-8')):
    word=job['name'][3:];large.append(item('large:'+word,GAME/f'W2/_wip/r22/{word}.png',word=word,reference=str(GAME/job['refs'][0])))
for i in range(0,len(large),6):
    pair=[]
    for it in large[i:i+6]:pair.extend([item(it['id']+' ref',it['reference']),it])
    large_views.append(contact('large-'+str(i//6+1),pair,4,(330,330)))

cutouts=[]
for name in ['horse','cow','cat','tower','bird']:
    folder=GAME/('cutout/_wip/r21/'+name if name in ['horse','cow','cat'] else 'cutout/_wip/r22/'+name)
    rig=json.loads((folder/'rig.json').read_text(encoding='utf-8'))
    files=rig.get('order') or [v['file'] for v in rig['parts'].values()]
    parts=[item(name+':'+Path(f).stem,folder/f) for f in files]
    trimmed=[]
    for part in parts:
        a=Image.open(part['image']).convert('RGBA').getchannel('A').getbbox()
        trimmed.append({**part,'crop':a})
    cutouts.append({'id':name,'image':str(folder/'_assembled.png'),'image_sha256':sha(folder/'_assembled.png'),'rig':str(folder/'rig.json'),'rig_sha256':sha(folder/'rig.json'),'parts':parts,'parts_contact':contact('parts-'+name,trimmed,6,(250,250)),'reference':str(GAME/('story/masters/'+name+'.png' if name=='tower' else 'W/words/'+name+'.png')) if name!='tower' else None})
props=[item('prop:book',GAME/'cutout/_wip/r22/props/book.png'),item('prop:pencil',GAME/'cutout/_wip/r22/props/pencil.png')]
refs=[str(GAME/'ref/ref-pip.png'),str(GAME/'ref/ref-island1.r2.png'),str(GAME/'ref/ref-props.png')]
job={'schema':1,'status':'FROZEN_FOR_INDEPENDENT_REVIEW','refs':refs,'books':books,'cards':cards,'card_contacts':card_views,'large':large,'large_contacts':large_views,'cutouts':cutouts,'props':props,'prop_contact':contact('props',props,2,(600,600)),'policy':{'claude':'SKIP by user','gemini':'EXCLUDED by user','review_models':['gpt-6.1-terra','gpt-6.2-sol'],'do_not_read_other_verdicts':True,'contacts':'Display-only composites of exact final files; captions are NOT part of learner artwork. Open original files for uncertain details.','book_scope':'Check whole-book consistency and actual question. For pages marked full_page_review, additionally judge seven+admin. Other pages already have SHA-bound page reviews; do not redo that work.'}}
(OUT/'job.json').write_text(json.dumps(job,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
print(json.dumps({'books':len(books),'book_pages':sum(len(b['pages']) for b in books),'full_page_reviews':sum(p['full_page_review'] for b in books for p in b['pages']),'cards':len(cards),'large':len(large),'cutout_sets':len(cutouts),'props':len(props)}))

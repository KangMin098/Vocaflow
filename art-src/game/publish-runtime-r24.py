# art-src/game/publish-runtime-r24.py
"""Connect accepted local art to existing client renderers. No generation/network/DB."""
from pathlib import Path
import argparse
import hashlib
import json
import math
import re
from PIL import Image

GAME=Path(__file__).resolve().parent
ROOT=GAME.parent.parent
PUBLIC=ROOT/'apps/web/public'
CLIENT=ROOT/'apps/web/src/components/kids/papercut'
PAPER=PUBLIC/'kids/papercut'
records=[]
def sha(p):return hashlib.sha256(Path(p).read_bytes()).hexdigest()
def read(p):return json.loads(Path(p).read_text(encoding='utf-8'))
def relative(p):return Path(p).relative_to(ROOT).as_posix()
def note(out,sources,method):
    records.append({'file':relative(out),'sha256':sha(out),'sources':[{'file':relative(p),'sha256':sha(p)} for p in sources],'method':method})
def save_json(out,data,sources):
    out.parent.mkdir(parents=True,exist_ok=True)
    out.write_text(json.dumps(data,ensure_ascii=False,separators=(',',':'))+'\n',encoding='utf-8',newline='\n')
    note(out,sources,'geometry metadata; source coordinates retained')
def book_registry():
    image=PAPER/'prop-openbook.webp';w,h=Image.open(image).size
    path=CLIENT/'game-art/assets.generated.ts';source=path.read_text(encoding='utf-8')
    replacement=f"  'prop-openbook': {{ src: '/kids/papercut/prop-openbook.webp', w: {w}, h: {h}, bytes: {image.stat().st_size} }},"
    updated,count=re.subn(r"^  'prop-openbook':.*$",lambda _:replacement,source,flags=re.M)
    if count!=1:raise ValueError('Open-book registry entry missing or duplicated')
    path.write_text(updated,encoding='utf-8',newline='\n');note(path,[GAME/'cutout/props/book.png'],'update existing asset dimensions/bytes')
def webp(source,out,maxside=None):
    im=Image.open(source).convert('RGBA')
    if maxside:im.thumbnail((maxside,maxside),Image.Resampling.LANCZOS)
    out.parent.mkdir(parents=True,exist_ok=True)
    story='/story/unit-fit-' in source.as_posix()
    im.save(out,'WEBP',quality=90,method=2) if story else im.save(out,'WEBP',lossless=True,exact=True,method=0)
    note(out,[source],('WebP quality 90; full source dimensions' if story else 'lossless WebP')+(' / bounded downsample' if maxside else ''))
    return im.size
def pack(items):
    width=2000;x=y=row=0;frames={};placed=[]
    for name,im in sorted(items,key=lambda v:-v[1].height):
        if im.width>width:raise ValueError('Oversized atlas frame')
        if x+im.width>width:x=0;y+=row+4;row=0
        frames[name]={'x':x,'y':y,'w':im.width,'h':im.height,'pad':0}
        placed.append((im,x,y));x+=im.width+4;row=max(row,im.height)
    out=Image.new('RGBA',(width,y+row))
    for im,x,y in placed:out.alpha_composite(im,(x,y))
    return out,frames
def rig_parts(folder,scale=.42,prop=None):
    rig=read(folder/'rig.json');items=[];parts={};sources=[folder/'rig.json']
    # Bounds of the exact accepted assembly define the ground, not guessed feet.
    assembled=Image.open(folder/'_assembled.png').convert('RGBA')
    bb=assembled.getchannel('A').getbbox()
    for name,p in rig['parts'].items():
        src=folder/p['file'];sources.append(src);im=Image.open(src).convert('RGBA')
        if im.size!=tuple(p['size']):raise ValueError('Unexpected source rig geometry')
        box=im.getchannel('A').getbbox()
        if not box:continue
        crop=im.crop(box);crop=crop.resize((max(1,round(crop.width*scale)),max(1,round(crop.height*scale))),Image.Resampling.LANCZOS)
        items.append((name,crop));parts[name]={'parent':p['parent'],'joint':p['joint'],'center':p['center'],'off':[(box[0]+box[2])/2-im.width/2,(box[1]+box[3])/2-im.height/2],'rot':p['rotation_deg'],'z':p['z']}
    if prop:
        name,file=prop;im=Image.open(file).convert('RGBA');im=im.crop(im.getchannel('A').getbbox());sources.append(file)
        maxw,maxh=(170,480) if name=='pencil' else (620,420)
        im.thumbnail((maxw,maxh),Image.Resampling.LANCZOS)
        parent='arm-lower-r' if name=='pencil' else 'body'
        anchor=rig['parts'][parent]
        cx=anchor['center'][0] if name=='pencil' else rig['parts']['body']['center'][0]
        cy=anchor['center'][1]+anchor['size'][1]*.22 if name=='pencil' else rig['parts']['body']['center'][1]+180
        parts['held-'+name]={'parent':parent,'joint':anchor['joint'],'center':[cx,cy],'off':[0,0],'rot':0,'z':30}
        im=im.resize((max(1,round(im.width*scale)),max(1,round(im.height*scale))),Image.Resampling.LANCZOS)
        items.append(('held-'+name,im))
    return items,{'scale':scale,'ground':bb[3],'height':bb[3]-bb[1],'width':bb[2]-bb[0],'middle':(bb[0]+bb[2])/2,'parts':parts},sources
def rig_atlas(folder,out,jsonout,prop=None):
    items,data,sources=rig_parts(folder,prop=prop);image,frames=pack(items)
    out.parent.mkdir(parents=True,exist_ok=True);image.save(out,'WEBP',lossless=True,exact=True,method=0)
    note(out,sources,'accepted rig pieces cropped, scaled and packed; no painted changes')
    data['frames']=frames
    if jsonout:save_json(jsonout,data,sources)
    return data,sources

def main():
    ap=argparse.ArgumentParser();ap.add_argument('--apply',action='store_true');ap.add_argument('--map-only',action='store_true');args=ap.parse_args()
    delivery=read(GAME/'delivery-r23.json')
    # Renamed media paths are byte-for-byte the accepted sheet/picture files.
    for row in delivery['files']:
        path=ROOT/row['destination']
        if not path.exists() and '/papercut/phonics-island/' in row['destination']:
            path=ROOT/row['destination'].replace('/papercut/phonics-island/','/media/phonics-island/')
        if sha(path)!=row['sha256']:raise ValueError('Accepted source changed: '+str(path))
    if not args.apply:print(json.dumps({'accepted_sources':len(delivery['files']),'verified':True}));return
    if args.map_only:
        book_registry()
        source=GAME/'story/book-source-r21.json'
        mapped={b['id']:[{'text':p['text'],'src':f'/kids/papercut/story/{b["id"]}/p{p["n"]}.webp'} for p in b['pages']] for b in read(source)['stories']}
        path=ROOT/'apps/web/src/lib/play-content/reviewed-story-art.generated.json'
        save_json(path,mapped,[source])
        contract=read(GAME/'runtime-r24.json');updated={r['file'] for r in records};contract['outputs']=[r for r in contract['outputs'] if r['file'] not in updated]+records
        (GAME/'runtime-r24.json').write_text(json.dumps(contract,ensure_ascii=False,indent=2)+'\n',encoding='utf-8',newline='\n')
        print(json.dumps({'mapped_books':len(mapped),'mapped_pages':sum(map(len,mapped.values()))}));return
    for row in delivery['files']:
        src=ROOT/row['destination']
        if '/papercut/phonics-island/' in row['destination']:
            dest=ROOT/row['destination'].replace('/papercut/phonics-island/','/media/phonics-island/')
            if not dest.exists():dest.parent.mkdir(parents=True,exist_ok=True);dest.write_bytes(src.read_bytes())
            note(dest,[dest],'existing accepted bytes; canonical app media URL');continue
        if row['destination'].startswith('art-src/game/story/unit-fit-'):
            webp(src,PAPER/'story'/src.parent.name/(src.stem+'.webp'))
    for word in ('fish','mouse'):webp(GAME/f'W/words/{word}.png',PAPER/f'words/{word}.webp',512)
    webp(GAME/'cutout/props/book.png',PAPER/'prop-openbook.webp',512)
    book_registry()

    friends={};friend_sources=[]
    for name in ('hedgehog','squirrel','penguin','frog','owl'):
        prop=('pencil',GAME/'cutout/props/pencil.png') if name=='hedgehog' else ('book',GAME/'cutout/props/book.png') if name=='owl' else None
        data,sources=rig_atlas(GAME/f'cutout/friends/{name}',PAPER/f'friends/{name}-atlas.webp',None,prop)
        friends[name]=data;friend_sources.extend(sources)
    save_json(CLIENT/'motion/rig/friends.json',friends,friend_sources)
    animals={};animal_sources=[]
    for name in ('horse','cow','bird','fish','mouse','cat','dog','bear'):
        data,sources=rig_atlas(GAME/f'cutout/animals/{name}',PAPER/f'animals/{name}-rig.webp',None)
        animals[name]=data;animal_sources.extend(sources)
    save_json(CLIENT/'motion/rig/animals.json',animals,animal_sources)

    # Replace only Pip's source rig frames; existing scene props/mouth sprites are reused.
    metadata=CLIENT/'motion/body/body-atlas.json';old=read(metadata);atlas=Image.open(PAPER/'body/body-atlas.webp').convert('RGBA')
    old_rig=set(old['rig']['parts']);items=[]
    for name,f in old['frames'].items():
        if name not in old_rig and name not in ('hand-l','hand-r'):
            items.append((name,atlas.crop((f['x'],f['y'],f['x']+f['w'],f['y']+f['h']))))
    # Pip has no accepted _assembled file after the hand patch; bounds stay the accepted canvas.
    pipfolder=GAME/'cutout/pip';rig=read(pipfolder/'rig.json');parts={};sources=[pipfolder/'rig.json']
    for name,p in rig['parts'].items():
        if name.startswith('mouth'):continue
        src=pipfolder/p['file'];sources.append(src);im=Image.open(src).convert('RGBA');box=im.getchannel('A').getbbox()
        if not box:continue
        c=im.crop(box);c=c.resize((max(1,round(c.width*.5)),max(1,round(c.height*.5))),Image.Resampling.LANCZOS)
        items.append((name,c));parts[name]={'parent':p['parent'],'joint':p['joint'],'center':p['center'],'off':[(box[0]+box[2])/2-im.width/2,(box[1]+box[3])/2-im.height/2],'rot':p['rotation_deg'],'z':p['z']}
    image,frames=pack(items)
    for name,f in frames.items():
        if name in old['frames'] and name not in parts:f['pad']=old['frames'][name].get('pad',0)
    image.save(PAPER/'body/body-atlas.webp','WEBP',lossless=True,exact=True,method=0);note(PAPER/'body/body-atlas.webp',sources,'replace rig frames; retain existing scene props')
    old.update(width=image.width,height=image.height,frames=frames,rig={**old['rig'],'parts':parts})
    save_json(metadata,old,sources)

    # The 29 large sources replace only their old low-resolution atlas frames.
    grouped={'ride':'bus taxi van truck train bike boat','snack':'banana carrot apple pizza cookie candy meat hamburger grape potato doughnut','beast':'elephant bee duck lion fox pig puppy tiger rabbit monkey bat'}
    for group,words in grouped.items():
        path=CLIENT/f'motion/thing/{group}-atlas.json';data=read(path);items=[];sources=[]
        for word in words.split():
            src=GAME/f'W2/{word}.png';sources.append(src);im=Image.open(src).convert('RGBA');im=im.crop(im.getchannel('A').getbbox());im.thumbnail((640,520),Image.Resampling.LANCZOS);items.append((word,im))
        image,frames=pack(items);out=PAPER/f'thing/{group}-atlas.webp';image.save(out,'WEBP',lossless=True,exact=True,method=0);note(out,sources,'accepted large icons downsampled into existing scene atlas')
        # These frames use display pixels, not the former 2x tiny source cells.
        data.update(scale=1,width=image.width,height=image.height,frames=frames);save_json(path,data,sources)

    # Preserve the other four accepted symbol atlases; rebuild only the new tower.
    folder=GAME/'cutout/tower';rig=read(folder/'rig.json');box=Image.open(folder/'_assembled.png').getchannel('A').getbbox();k=min(900/(box[2]-box[0]),900/(box[3]-box[1]),1);items=[];centers=[];sources=[folder/'rig.json']
    for i,name in enumerate(rig['order']):
        src=folder/name;sources.append(src);im=Image.open(src).convert('RGBA');bb=im.getchannel('A').getbbox();c=im.crop(bb);c=c.resize((max(1,round(c.width*k)),max(1,round(c.height*k))),Image.Resampling.LANCZOS);items.append((str(i),c));centers.append({'cx':((bb[0]+bb[2])/2-(box[0]+box[2])/2)*k,'cy':((bb[1]+bb[3])/2-box[3])*k})
    image,frames=pack(items);out=PAPER/'symbol/tower-atlas.webp';image.save(out,'WEBP',lossless=True,exact=True,method=0);note(out,sources,'accepted tower pieces packed with original placement')
    path=CLIENT/'motion/symbol/symbols.json';symbols=read(path);symbols['2']={'name':'tower','w':round((box[2]-box[0])*k),'h':round((box[3]-box[1])*k),'pieces':[{**frames[str(i)],**centers[i]} for i in range(30)]};save_json(path,symbols,sources)
    contract={'schema':1,'accepted_art_commit':'89f05f9a8342d6e1f4bd9e7658fc207e9b1c3b09','source_receipt_sha256':sha(GAME/'delivery-r23.json'),'method':'Only reuse, WebP compression (story quality 90; other images lossless), downsample, crop/atlas and existing rig geometry. No image generation.','outputs':records}
    (GAME/'runtime-r24.json').write_text(json.dumps(contract,ensure_ascii=False,indent=2)+'\n',encoding='utf-8',newline='\n')
    print(json.dumps({'accepted_sources':313,'runtime_outputs':len(records),'friends':len(friends),'animals':len(animals)}))

if __name__=='__main__':main()

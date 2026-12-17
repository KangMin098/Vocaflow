"""Offline playback copies for everyEN 23. Requires local operator receipt and FFmpeg."""
import argparse
import array
import base64
import csv
import hashlib
import json
from pathlib import Path
import re
import subprocess
import tempfile

STORE = Path(__file__).resolve().parents[2]/'work/everyen-studio'
RATE = 24000
GAPS = (5, 10)
LABEL = re.compile(r'<audio controls preload="none" aria-label="([^"]+) 듣기" src="data:audio/mpeg;base64,([^"]+)"></audio>')


def check(ok, error):
    if not ok:
        raise ValueError(error)


def sha(data):
    return hashlib.sha256(data).hexdigest()


def signature(obj):
    return sha(json.dumps(obj, ensure_ascii=False, separators=(',', ':')).encode())


def source_hash(line, embedded):
    # Use exactly the clip selected by full-print.ts, including an optional paced copy.
    key = sha(line.encode())
    folder = STORE/'audio'
    original = sha((folder/f'full-{key}.mp3').read_bytes())
    words = re.findall(r"[A-Za-z]+(?:['’][A-Za-z]+)*|[0-9]+",line)
    prefix = 'paced-word-v2-' if len(words)==1 else 'paced-v1-'
    stem = folder/f'{prefix}{key}-{original}'
    receipt = stem.with_suffix('.sha256')
    expected = original
    if receipt.exists():
        expected = receipt.read_bytes().decode('ascii')
        check(sha(stem.with_suffix('.mp3').read_bytes()) == expected,'paced clip changed')
    check(sha(embedded)==expected,'script/source clip mismatch')
    return original


def verify(v):
    check(v.get('code', 200) == 200 and v['status'] == 'pass' and v['holds'] == [] and
          v['profile']['id'] == v['report']['id'] == 23 and not v['report']['blockers'], 'preview status')
    check(re.fullmatch('[0-9a-f-]{36}', v['id']), 'preview id')
    folder = STORE / v['id']
    receipt = json.loads((folder/'volume-operator.json').read_bytes())
    source = json.loads((folder/'volume.json').read_bytes())
    check(receipt['actor'] != source['producer'] and receipt['proof'] == v['proof'] and
          receipt['digest'] == source['digest'] == v['digest'] and v['id'] == source['id'], 'operator receipt')
    units = v['units']
    check(units == source['units'] and signature(['full/1', v['profile'], source['source'], units]) == v['digest'],
          'manuscript digest')
    check(set(v['fileHashes']) == set(v['files']) == {'student','teacher','a','b'}, 'sheet inventory')
    for name, data in v['files'].items():
        check(sha(data.encode()) == v['fileHashes'][name], 'sheet checksum')
    check(signature(['full/print-2', v['digest'], v['media']['hash'], v['fileHashes']]) == v['edition'], 'edition')
    check(len(units) >= 28 and all(u['id']==23 for u in units), 'unit inventory')
    expected = {k:[] for k in v['files']}
    for i,u in enumerate(units,1):
        for j,t in enumerate([*u['steps'],u['a'],u['b']],1):
            if not t.get('audio'):
                continue
            suffix = j-len(u['steps'])
            label = f'{i}단원'
            if suffix <= 0:
                title = f'{label} · {j}'
                expected['student'].append((title,t))
            else:
                letter = 'AB'[suffix-1]
                title = f'{label} · 확인 {letter}'
                expected[letter.lower()].append((f'{label} 독립 확인 {letter}',t))
            expected['teacher'].append((title,t))
    clips = {}
    for key in ('teacher','student','a','b'):
        html = v['files'][key]
        check(html.count('<audio') == len(expected[key]), 'audio count')
        for match,(title,t) in zip(LABEL.finditer(html),expected[key],strict=True):
            check(title == match[1], 'audio label/order')
            data = base64.b64decode(match[2],validate=True)
            check(512 < len(data) < 8_000_000, 'clip byte length')
            line = t['audio']
            if key=='teacher':
                check(line not in clips, 'duplicate script')
                clips[line] = data
            else:
                check(clips[line] == data, 'student/teacher mismatch')
    hashes = [sha(data) for data in clips.values()]
    check(len(set(hashes))==len(hashes), 'duplicate audio')
    check(v['media']==dict(scripts=len(hashes),local=len(hashes),missing=0,hash=signature(hashes)), 'media checksum')
    originals = {sha(line.encode()):source_hash(line,data) for line,data in clips.items()}
    forms = []
    for n,u in enumerate(units[8:28],1):
        check(len(u['steps'])==20 and u['title'].startswith(f'듣기 모의 {n}회'), 'round count/order')
        form=[]
        for j,t in enumerate(u['steps'],1):
            check(t['text']==f'듣기 모의 {n}회 · {j}번' and t.get('audio') in clips, 'question order/audio')
            form.append((sha(t['audio'].encode()),clips[t['audio']]))
        forms.append(form)
    return forms,originals


def ffmpeg(args, cwd):
    subprocess.run(['ffmpeg','-nostdin','-hide_banner','-loglevel','error','-xerror','-n',
                    '-filter_threads','1',*args],cwd=cwd,check=True,timeout=180)


def decode(paths, cwd, prefix):
    args=[]
    dest=[]
    for path in paths:
        args.extend(['-threads','1','-protocol_whitelist','file','-f','mp3','-i',str(path)])
    for i in range(len(paths)):
        path=cwd/f'{prefix}-{i}.pcm'
        args.extend(['-map',f'{i}:a:0','-ac','1','-ar',str(RATE),'-c:a','pcm_s16le','-f','s16le',str(path)])
        dest.append(path)
    ffmpeg(args,cwd)
    return [p.read_bytes() for p in dest]


def render(n, form, out, seen):
    with tempfile.TemporaryDirectory(dir=out) as work:
        cwd=Path(work)
        originals=[]
        for i,(_,mp3) in enumerate(form):
            src=cwd/f'item-{i}.mp3'
            src.write_bytes(mp3)
            check(sha(src.read_bytes())==sha(mp3),'source write')
            originals.append(src)
        audio=decode(originals,cwd,'input')
        for pcm in audio:
            check(len(pcm)%2==0 and RATE*2<=len(pcm)<=RATE*120,'clip duration outside 1–60 s')
            check(max(array.array('h',pcm))>250 and sha(pcm) not in seen,'silent or duplicate PCM')
            seen.add(sha(pcm))
        paths=[]; meta=[]; args=[]
        for gap in GAPS:
            path=out/f'form-{n:02d}-{gap:02d}s.mp3'
            paths.append(path)
            raw=cwd/f'gap-{gap}.pcm'
            offset=0
            items=[]
            with raw.open('xb') as stream:
                for j,((script_hash,mp3),pcm) in enumerate(zip(form,audio,strict=True),1):
                    frames=len(pcm)//2
                    items.append(dict(question=j,startSample=offset,startSeconds=round(offset/RATE,6),
                                      clipSamples=frames,clipSeconds=round(frames/RATE,6),
                                      scriptSHA256=script_hash,sourceMP3SHA256=sha(mp3)))
                    stream.write(pcm)
                    stream.write(bytes(2*RATE*gap))
                    offset+=frames+RATE*gap
                # Keep the last partial MPEG-2 frame away from the encoder delay boundary.
                # Only the file trailer is extended. Question times and response gaps stay exact.
                tail=(288-offset)%576
                stream.write(bytes(2*tail))
                offset+=tail
            meta.append(dict(trailerSamples=tail,form=n,gapSeconds=gap,file=path.name,samples=offset,
                             durationSeconds=round(offset/RATE,6),items=items))
            args.extend(['-f','s16le','-ar',str(RATE),'-ac','1','-i',str(raw)])
        for i,path in enumerate(paths):
            args.extend(['-map',f'{i}:a:0','-map_metadata','-1','-c:a','libmp3lame','-b:a','96k',
                         '-write_xing','1','-threads','1',str(path)])
        ffmpeg(args,cwd)
        for track,path,pcm in zip(meta,paths,decode(paths,cwd,'check'),strict=True):
            check(len(pcm)==2*track['samples'],f'gapless output duration: form {n}, decoded {len(pcm)//2}, expected {track["samples"]}')
            for item in track['items']:
                begin=item['startSample']
                end=begin+item['clipSamples']
                check(max(array.array('h',pcm[2*begin:2*end]))>150,'missing speech')
                # Exclude a 100 ms codec transition at each edge of the silence.
                silence=pcm[2*(end+RATE//10):2*(end+track['gapSeconds']*RATE-RATE//10)]
                check(not silence.strip(b'\0'),'unexpected audio in pause')
            track['mp3SHA256']=sha(path.read_bytes())
        return meta


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('preview',type=Path)
    parser.add_argument('out',type=Path)
    args=parser.parse_args()
    src,out=args.preview.absolute(),args.out.absolute()
    check(not any(p.as_posix().startswith('//') for p in (src,out)), 'local paths only')
    check(not out.exists() and not out.is_symlink(), 'new output directory required')
    raw=src.read_bytes()
    v=json.loads(raw)
    forms,originals=verify(v)
    trace=dict(volumeId=v['id'],digest=v['digest'],edition=v['edition'],previewSHA256=sha(raw),
               mediaSHA256=v['media']['hash'],sampleRate=RATE)
    out.parent.mkdir(parents=True,exist_ok=True)
    with tempfile.TemporaryDirectory(dir=out.parent) as tmp:
        stage=Path(tmp)/'tracks'
        stage.mkdir()
        tracks=[]; seen=set()
        for n,form in enumerate(forms,1):
            tracks.extend(render(n,form,stage,seen))
            print(f'{n}/20',flush=True)
        check(len(seen)==400 and len({x['mp3SHA256'] for x in tracks})==40,'output inventory')
        check(sha(src.read_bytes())==trace['previewSHA256'],'source changed')
        for track in tracks:
            for item in track['items']:
                item['originalMP3SHA256']=originals[item['scriptSHA256']]
        rows=[trace|{k:v for k,v in t.items() if k!='items'}|item for t in tracks for item in t['items']]
        with (stage/'playlist.csv').open('x',encoding='utf-8-sig',newline='') as f:
            writer=csv.DictWriter(f,fieldnames=list(rows[0]))
            writer.writeheader()
            writer.writerows(rows)
        manifest=dict(schema='everyen.listening-playlist/1',**trace,tracks=tracks,
                      note='Mono MP3. Timings use decoded PCM samples with gapless playback. Last item includes answer time.')
        (stage/'playlist.json').write_text(json.dumps(manifest,indent=2)+'\n',encoding='utf8')
        check(not out.exists(),'destination created during run')
        stage.rename(out)


if __name__=='__main__':
    main()

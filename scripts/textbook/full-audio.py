"""Create immutable local listening variants from the technical audio report.
Usage: python full-audio.py voice-evidence.json <studio>/audio <new-report.json>
Needs FFmpeg. Original clips are preserved. No transcription or approval.
"""
import argparse
import hashlib
import json
import os
from pathlib import Path
import re
import subprocess
import tempfile
import math
from array import array
import sys


def sha(data):
    return hashlib.sha256(data).hexdigest()


def pcm(file):
    raw = subprocess.run(['ffmpeg','-v','error','-xerror','-nostdin','-f','mp3','-i',str(file),
                          '-ar','16000','-ac','1','-f','s16le','pipe:1'],
                         check=True, timeout=40, capture_output=True).stdout
    samples = array('h', raw)
    if sys.byteorder != 'little':
        samples.byteswap()
    return samples


def metrics(file, words):
    samples = pcm(file)
    limit = 32768 * 10**(-45/20)
    active = [i for i in range(0,len(samples),320)
              if math.sqrt(sum(x*x for x in samples[i:i+320])/320) >= limit]
    if not active:
        raise ValueError('no speech signal')
    seconds = len(samples)/16000
    return dict(seconds=seconds,wpm=words*60/seconds,tail=seconds-(active[-1]+320)/16000,
                silence=1-len(active)/math.ceil(len(samples)/320))


def adjust(row, folder):
    script = sha(row['script'].encode())
    original = folder / ('full-'+script+'.mp3')
    source = sha(original.read_bytes())
    if script != row['script_sha256'] or source != row['mp3_sha256']:
        raise ValueError('stale original')
    words = len(re.findall(r"[A-Za-z]+(?:['’][A-Za-z]+)*|\d+",row['script']))
    before = metrics(original,words)
    filters = []
    # Never trim a boundary inside the speech or the spaces between phonemes.
    if before['tail'] > .70:
        filters.append('atrim=end=%.5f' % (before['seconds']-before['tail']+(.62 if words==1 else .32)))
    if words >= 5 and before['wpm'] > 210:
        filters.append('atempo=%.5f' % max(.65,165/before['wpm']))
    if not filters:
        raise ValueError('signal needs manual inspection')
    stem = ('paced-word-v2-' if words==1 else 'paced-v1-')+script+'-'+source
    dest = folder/(stem+'.mp3')
    stamp = folder/(stem+'.sha256')
    with tempfile.TemporaryDirectory(dir=folder) as tmp:
        draft = Path(tmp)/'clip.mp3'
        subprocess.run(['ffmpeg','-nostdin','-v','error','-xerror','-f','mp3','-i',str(original),
                        '-af',','.join(filters),'-map_metadata','-1','-codec:a','libmp3lame',
                        '-b:a','96k',str(draft)],check=True,timeout=40)
        after = metrics(draft,words)
        if after['tail'] > 1 or after['silence'] > .75 or (words >= 5 and not 35 <= after['wpm'] <= 210):
            raise ValueError('output still outside range')
        checksum = sha(draft.read_bytes())
        receipt = Path(tmp)/'stamp'
        receipt.write_bytes(checksum.encode())
        for src,target in [(draft,dest),(receipt,stamp)]:
            try:
                os.link(src,target)
            except FileExistsError:
                if target.read_bytes()!=src.read_bytes():
                    raise ValueError('existing variant mismatch')
    return dict(book=row['book'],task=row['task'],scriptHash=script,original=source,variant=checksum,
                filters=filters,before=before,after=after)


if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('report',type=Path)
    p.add_argument('audio',type=Path)
    p.add_argument('output',type=Path)
    args=p.parse_args()
    if args.output.exists():
        raise FileExistsError(args.output)
    rows=json.loads(args.report.read_bytes())['rows']
    results=[adjust(r,args.audio) for r in rows if r['reasons'] and set(r['reasons']) <= {'rate','silence'}]
    with args.output.open('x',encoding='utf8') as f:
        json.dump(dict(approved=False,changes=results),f,ensure_ascii=False,indent=2)
    print('adjusted',len(results))

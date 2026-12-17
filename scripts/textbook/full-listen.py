"""Offline wav2vec2 CTC screening. Does not certify pronunciation or supply approval."""
import argparse, base64, csv, hashlib, json, re, subprocess, itertools
from pathlib import Path
from collections import Counter
import numpy as np
import onnxruntime as ort

def sha(b):
    return hashlib.sha256(b).hexdigest()

def norm(text):
    return ' '.join(re.findall("[a-z0-9]+",text.lower().replace("’","").replace("'","")))

def main():
    p=argparse.ArgumentParser()
    for name in ('root','model','vocab','out'):
        p.add_argument(name,type=Path)
    args=p.parse_args()
    evidence=json.loads((args.root/'voice-evidence.json').read_bytes())
    config=ort.SessionOptions()
    config.intra_op_num_threads=3
    config.inter_op_num_threads=1
    session=ort.InferenceSession(str(args.model),sess_options=config,providers=['CPUExecutionProvider'])
    vocab={v:k for k,v in json.loads(args.vocab.read_bytes()).items()}
    print([(i.name,i.shape) for i in session.get_inputs()],flush=True)
    clips={}
    for b in evidence['books']:
        rows=[r for r in evidence['rows'] if r['book']==b['book']]
        if not rows:continue
        data=(args.root/rows[0]['edition']/'teacher.html').read_bytes()
        if sha(data)!=b['html_sha256']['teacher.html']:raise ValueError("stale HTML")
        for item in re.findall(rb'data:audio/mpeg;base64,([^"]+)',data):
            raw=base64.b64decode(item,validate=True)
            clips[sha(raw)]=raw
    if set(clips)!={r['mp3_sha256'] for r in evidence['rows']}:raise ValueError("missing recording")
    report=[]
    for row in evidence['rows']:
        data=clips[row['mp3_sha256']]
        raw=subprocess.run(['ffmpeg','-nostdin','-v','error','-xerror','-threads','1','-filter_threads','1','-f','mp3','-i','pipe:0','-ac','1','-ar','16000','-f','s16le','pipe:1'],input=data,check=True,capture_output=True,timeout=45).stdout
        x=np.frombuffer(raw,dtype='<i2').astype(np.float32)/32768
        if x.size==0 or not x.std():raise ValueError("silent")
        x=np.pad(x,(2400,2400))
        x=((x-x.mean())/np.sqrt(x.var()+1e-7))[None,:]
        inputs={i.name:x if i.name=='input_values' else np.ones(x.shape,np.int64) for i in session.get_inputs()}
        ids=session.run(None,inputs)[0][0].argmax(-1)
        heard=''.join(vocab[c] for c,_ in itertools.groupby(ids) if c>3).replace('|',' ').lower().strip()
        expected=row['script']
        outcome='exact' if norm(heard)==norm(expected) else 'review'
        report.append({k:row[k] for k in ('book','task','edition','script_sha256','mp3_sha256')}|dict(script=expected,decoded=heard,screen=outcome))
        if len(report)%25==0: print(len(report),Counter(r['screen'] for r in report),flush=True)
    with args.out.with_suffix('.csv').open('x',encoding='utf-8-sig',newline='') as f:
        w=csv.DictWriter(f,fieldnames=list(report[0]))
        w.writeheader()
        w.writerows(report)
    summary=dict(modelSHA256=sha(args.model.read_bytes()),vocabSHA256=sha(args.vocab.read_bytes()),counts=dict(Counter(r['screen'] for r in report)),approval=False)
    with args.out.with_suffix('.json').open('x',encoding='utf8') as f:
        json.dump(dict(summary=summary,rows=report),f,ensure_ascii=False,indent=2)
    print(summary)
if __name__=='__main__':
    main()

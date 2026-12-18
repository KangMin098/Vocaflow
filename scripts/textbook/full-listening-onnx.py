"""Blind second ASR pass on recordings flagged in transcripts.json. No publication decisions.

Usage: python full-listening-onnx.py full44 model_dir extra.json
Needs numpy, onnxruntime, ffmpeg and the four files listed below from
Xenova/whisper-tiny.en at 79fb389fc764e7c395bd330e9531d9d32ada7049.
Input audio is decoded from the teacher edition and matched against PCM evidence.
Greedy English decoding, no script prompt. For clips above 30 seconds, split
near the middle at a low-energy 100 ms window. This is a triage tool only.
"""
import sys
import tempfile
import numpy as np
import onnxruntime as ort
import json, subprocess, hashlib, base64, re, time
from pathlib import Path
sha=lambda b:hashlib.sha256(b).hexdigest()
root,model,destination=map(Path,sys.argv[1:])
if destination.exists():
 raise FileExistsError(destination)
pins={
  "generation_config.json": "132c95ba9db45f4498f2eab3fea7c1d6a174005010f8f6b7d20cfd5e9795996b",
  "tokenizer.json": "c6ee8f089220a5b1188f6426456772572671c6141ae007eecb83c6a8349f5deb",
  "onnx/decoder_model_merged_quantized.onnx": "dbb2e063b7fbc41d9803b9698f93ecb035c50cbb3fb87b56cb131e4a5eb99059",
  "onnx/encoder_model_quantized.onnx": "8cc3c6f8563d1b3fbd2c5af9f64c2bed8b020bc593c402d1ef53b9f08fbf1b90"
}
for file,digest in pins.items():
 if sha((model/file).read_bytes())!=digest:
  raise ValueError('model files changed')
model_hash=sha(json.dumps(pins,sort_keys=True).encode())
opts=ort.SessionOptions();opts.intra_op_num_threads=1;opts.inter_op_num_threads=1
def session(name):
 return ort.InferenceSession(str(model/'onnx'/(name+'_quantized.onnx')),opts,providers=['CPUExecutionProvider'])
enc=session('encoder_model');dec=session('decoder_model_merged')
v={i:s for s,i in json.loads((model/'tokenizer.json').read_bytes())['model']['vocab'].items()}
config=json.loads((model/'generation_config.json').read_bytes())
mel=np.linspace(0,15+np.log(8)/np.log(6.4)*27,82)
f=np.where(mel<15,mel*200/3,1000*np.exp((mel-15)*np.log(6.4)/27))
bands=np.subtract.outer(f,np.arange(201)*40)
bank=np.maximum(0,np.minimum(-bands[:-2]/np.diff(f)[:-1,None],bands[2:]/np.diff(f)[1:,None]))*(2/(f[2:]-f[:-2]))[:,None]
def infer(b):
 x=np.frombuffer(b,'<i2').astype(float)/32768
 if not 0<len(x)<=480000:raise ValueError('input duration')
 w=np.lib.stride_tricks.sliding_window_view(np.pad(np.pad(x,(0,480000-len(x))),(200,200),'reflect'),400)[::160][:-1]
 s=np.abs(np.fft.rfft(w*np.hanning(401)[:-1]))**2
 z=np.log10(np.maximum(bank@s.T,1e-10));feat=((np.maximum(z,z.max()-8)+4)/4).astype('float32')[None]
 past={a.name:np.zeros((1,6,0,64),'float32') for a in dec.get_inputs() if a.name.startswith('past')}
 hidden=enc.run(None,{'input_features':feat})[0];ids=[50257,50362];out=[]
 for i in range(170):
  y=dec.run(None,dict(past,input_ids=np.array([ids],dtype=np.int64),encoder_hidden_states=hidden,use_cache_branch=np.array([i>0])))
  scores=y[0][0,-1];scores[50257:]=-np.inf;scores[config['suppress_tokens']]=-np.inf
  if not i:scores[config['begin_suppress_tokens']]=-np.inf
  k=int(scores.argmax())
  if k==50256:break
  out.append(v[k]);ids=[k]
  for info,a in zip(dec.get_outputs()[1:],y[1:]):
   if info.name.startswith('present.') and (i==0 or 'decoder' in info.name):past[info.name.replace('present','past_key_values')]=a
 return ''.join(out).replace('Ġ',' ').strip()

data=json.loads((root/'voice-evidence.json').read_bytes())
proof={r['mp3_sha256']:r for r in data['rows']}
requests=json.loads((root/'transcripts.json').read_bytes())['rows']
expected=[r for r in requests if r['screen']=='review']
out=[]
with tempfile.TemporaryDirectory() as tmp:
 temp=Path(tmp)/'recording.mp3'
 for edition in dict.fromkeys(r['edition'] for r in expected):
  if not re.fullmatch('[0-9]{2}-[a-f0-9]{12}',edition):raise ValueError('edition')
  doc=(root/edition/'teacher.html').read_bytes()
  owner=next(b for b in data['books'] if b['book']==int(edition[:2]))
  if sha(doc)!=owner['html_sha256']['teacher.html']:raise ValueError('teacher edition changed')
  clips={}
  for item in re.findall(rb'data:audio/mpeg;base64,([^"]+)',doc):
   raw=base64.b64decode(item,validate=True)
   clips[sha(raw)]=raw
  for r in expected:
   if r['edition']!=edition:continue
   key=r['mp3_sha256']
   temp.write_bytes(clips[key])
   b=subprocess.check_output(['ffmpeg','-nostdin','-v','error','-xerror','-i',str(temp),'-ar','16000','-ac','1','-f','s16le','pipe:1'])
   if sha(b)!=proof[key]['pcm_sha256']:raise ValueError('changed PCM')
   if len(b)>2*928000:raise ValueError('long clip requires separate segmentation')
   samples=np.frombuffer(b,'<i2')
   if len(samples)>480000:
    lo=max(len(samples)-464000,len(samples)//2-32000)
    hi=min(464000,len(samples)//2+32000)
    pos=min(range(lo,hi,320),key=lambda j:np.mean(np.abs(samples[j-800:j+800].astype(float))))
    text=infer(b[:pos*2])+' '+infer(b[pos*2:])
   else:text=infer(b)
   out.append(dict(mp3=key,pcm=sha(b),decoded=text))
   if len(out)%50==0:print(len(out),len(expected),flush=True)
with destination.open('x',encoding='utf8') as f:
 json.dump(dict(modelSHA256=model_hash,rows=out),f)

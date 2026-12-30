// scripts/play-world/bake/mix.mjs
// node mix.mjs input.mp4 output.mp4 <검증한 WAV 폴더> [events.json]
import fs from 'node:fs'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
const [input,out,cache,eventsFile=input+'.events.json']=process.argv.slice(2)
const fx=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../../../apps/web/public/audio/play-sfx')
const events=JSON.parse(fs.readFileSync(eventsFile,'utf8'))
const args=['-v','error','-y','-i',input,'-f','lavfi','-i','anullsrc=r=48000:cl=mono']
const filters=[],sources=['[1:a]']
for (const [i,e] of events.entries()) {
  if (!Number.isFinite(e.at)||e.at<0) throw Error('invalid cue')
  const src = /^[a-f0-9]{20}$/.test(e.clip) ? path.join(cache,e.clip+'.wav')
    : /^[a-z-]+$/.test(e.effect) ? path.join(fx,e.effect+'-1.m4a') : null
  if(!src||!fs.existsSync(src)) throw Error('missing clip '+JSON.stringify(e))
  args.push('-i',src)
  filters.push('['+(i+2)+':a]aresample=48000,volume='+(e.clip ? .92 : .32)+',adelay='+Math.round(e.at*1000)+':all=1[a'+i+']')
  sources.push('[a'+i+']')
}
filters.push(sources.join('')+'amix=inputs='+sources.length+':duration=first:normalize=0,alimiter=limit=0.96:level=0:latency=1[mix]')
fs.mkdirSync(path.dirname(out),{recursive:true})
const r=spawnSync(process.env.FFMPEG??'ffmpeg',[...args,'-filter_complex',filters.join(';'),'-map','0:v','-map','[mix]','-c:v','copy','-c:a','aac','-ar','48000','-b:a','128k','-shortest','-movflags','+faststart',out],{stdio:'inherit',windowsHide:true})
if(r.status!==0) throw Error('mix failed')

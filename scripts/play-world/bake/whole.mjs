// scripts/play-world/bake/whole.mjs
// node whole.mjs <render directory> kit|ari [optional output directory]
import {spawnSync} from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
const [root,name,dest]=process.argv.slice(2)
if(!['kit','ari'].includes(name)) throw Error('lead')
const lead=name==='ari'?'zig':'pip'
const demo=s=>'m15/'+lead+'-'+s
const story=s=>name==='ari'?demo(s):'m13/story/'+s
const title='isl1-whole-'+name
const inputs=[],filters=[],events=[],chapters=[]
let frames=0
const seconds=n=>(n/30).toFixed(6)
function add(file,extra=[]){
  const src=path.join(root,file+'.mp4')
  const mv=fs.readFileSync(src)
  const i=mv.indexOf('mvhd')
  if(i<0||mv[i+4]!==0)throw Error(file)
  const length=Math.round(30*mv.readUInt32BE(i+20)/mv.readUInt32BE(i+16))
  if(length<30)throw Error(file+' too short')
  const n=chapters.length
  if(n) frames-=12
  const start=frames
  inputs.push('-threads','1','-i',src)
  filters.push('['+n+':v]fps=30,scale=1280:800,setsar=1,format=yuv444p,settb=1/30,setpts=N[v'+n+']')
  if(n) filters.push((n===1?'[v0]':'[x'+(n-1)+']')+'[v'+n+']xfade=transition=fade:duration=0.4:offset='+seconds(start)+'[x'+n+']')
  const cues=fs.existsSync(src+'.events.json')?JSON.parse(fs.readFileSync(src+'.events.json')):[]
  for(const cue of [...cues,...extra]){
    if(cue.at*30>=length) throw Error(file+' late cue')
    events.push({...cue,at:cue.at+start/30})
  }
  chapters.push({file,start,length})
  frames+=length
}
const fx=(at,effect)=>({at,effect})
add(demo('pick'),[fx(1,'lift')])
add(story('isl1-open'))
add(demo('day'))
add(story('isl1-l1'))
add(name==='ari'?demo('book'):'m12all/book-open-done',[fx(.5,'page'),{at:2.3,clip:'14c5306853449741e5d2'},fx(5.6,'chime')])
add(demo('friend'),[fx(.6,'lift')])
add(demo('home'))
add('m15/shop',[fx(1.2,'tap')])
add(demo('cabin'))
add('m15/before',[fx(.4,'lift')])
add('m15/after',[fx(.84,'chime')])
add(story('isl1-close'))
add(demo('diary'),[fx(.45,'page')])
add(story('isl2-open'),[fx(.5,'water')])
if(frames<7200||frames>9000)throw Error('duration '+frames)
const base=path.join(root,'m15',title)
fs.writeFileSync(base+'.json',JSON.stringify({frames,chapters,events},null,2))
fs.writeFileSync(base+'.events.json',JSON.stringify(events))
const render=spawnSync(process.env.FFMPEG??'ffmpeg',['-v','error','-y','-filter_complex_threads','2',...inputs,'-filter_complex',filters.join(';'),'-map','[x'+(chapters.length-1)+']','-an','-c:v','libx264','-threads','3','-preset','veryfast','-crf','18','-pix_fmt','yuv420p',base+'.mp4'],{stdio:'inherit',windowsHide:true})
if(render.status!==0) throw Error('render')
const out=path.join(dest??path.join(root,'final'),title+'.mp4')
const mix=spawnSync(process.execPath,[fileURLToPath(new URL('./mix.mjs',import.meta.url)),base+'.mp4',out,path.join(root,'voice13'),base+'.events.json'],{stdio:'inherit',windowsHide:true})
if(mix.status!==0)throw Error('sound')
if(dest)fs.copyFileSync(out,path.join(root,'final',title+'.mp4'))
console.log(name,frames,events.length)

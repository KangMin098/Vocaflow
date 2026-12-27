// scripts/play-world-b/blend/audit.mjs
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { createRequire } from 'node:module'
import { existsSync, readFileSync, mkdirSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { isDeepStrictEqual } from 'node:util'
import { buildSync } from 'esbuild'
import sharp from 'sharp'
import { eligible, history, lessons, resolvePicture, validLesson } from './scope.mjs'

const root=fileURLToPath(new URL('../../../',import.meta.url))
const local=path=>resolve(root,path)
const digest=bytes=>createHash('sha256').update(bytes).digest('hex')
const lib='apps/web/src/lib/play-content/'
const json=path=>JSON.parse(readFileSync(local(path),'utf8'))
export function media(src) {
  if(!/^\/kids\/media\/(?:[\w-]+\/)+[\w-]+\.(?:svg|webp|wav)$/.test(src)) throw Error('Invalid media reference')
  return 'apps/web/public'+src
}
// R43 stores the source digest in a separate cell receipt. Never infer one from current bytes.
export function withCellReceipt(binding,receipt) {
  const b=binding
  if(!receipt && !['sing','hike','ring'].includes(b.word))return b
  const invalid={...b,source_sha256:null}
  if(!receipt || !b.picture?.src || receipt.word!==b.word || receipt.scope!=='cell'||
     receipt.file!==media(b.picture.src) || !isDeepStrictEqual(receipt.frame,b.picture) ||
     !isDeepStrictEqual(receipt.original,b.original) || !isDeepStrictEqual(b.meanings,[receipt.ko]) ||
     !/^[a-f0-9]{64}$/.test(receipt.sheetSha256)|| !/^[a-f0-9]{64}$/.test(receipt.cellSha256) ||
     (b.source_sha256!==undefined && b.source_sha256!==receipt.sheetSha256))return invalid
  return {...b,source_sha256:receipt.sheetSha256}
}
export function snapshot(folder,ref='HEAD') {
  const git=(...args)=>execFileSync('git',['-C',local(folder),...args],{maxBuffer:32*1024*1024,windowsHide:true})
  const commit=git('rev-parse','--verify',ref+'^{commit}').toString().trim()
  const paths=new Set(git('ls-tree','-r','--name-only',commit,'apps/web','scripts/kids/phonics-island/phonics-island-release.bundle.json','scripts/play/reviews/blend','art-src/game/quality-r48/cells.json').toString().split('\n'))
  const cache=new Map()
  const read=path=>{
    if(!paths.has(path))return null
    if(!cache.has(path))cache.set(path,git('show',commit+':'+path))
    return cache.get(path)
  }
  const data=path=>JSON.parse(read(path).toString())
  const mapping=read(lib+'reviewed-phonics-pictures.ts')
  const refs=[...(mapping?.toString()??'').matchAll(/from '\.\/(reviewed-phonics-[\w.-]+\.json)'/g)]
  if(mapping && !refs.length) throw Error('Unknown picture map')
  const bindings=refs.flatMap(m=>data(lib+m[1])).map(b=>{
    const path='scripts/play/reviews/blend/'+b.word+'.picture.json'
    return withCellReceipt(b,paths.has(path)?data(path):null)
  })
  return {commit,read,data,bindings}
}
export function manifest() {
  const built=buildSync({absWorkingDir:root,entryPoints:[lib+'phonics-island.ts'],tsconfig:'apps/web/tsconfig.json',
    platform:'node',conditions:['react-server'],bundle:true,format:'cjs',write:false})
  const mod={exports:{}}
  // Execute only B's course generator. All cross-worktree inputs are data.
  new Function('module','require','exports',built.outputFiles[0].text)(mod,createRequire(import.meta.url),mod.exports)
  return mod.exports.buildPhonicsIsland()
}
export function generate(){return manifest().courses}
export async function inspect(bytes,picture,expected) {
  if (!bytes || !picture) return {picture,ink:false,error:'missing'}
  const hash=digest(bytes)
  if (expected && hash!==expected) return {picture,hash,ink:false,error:'image-hash'}
  try {
    const {x,y,columns,rows}=picture
    const img=sharp(bytes)
    const {width,height}=await img.metadata()
    if (![1,4].includes(columns) || rows!==columns || ![x,y].every(i=>Number.isInteger(i)&&i>=0&&i<columns) ||
      width<columns || height<rows) throw Error('invalid frame')
    const w=width/columns,h=height/rows
    // Centre of the fractional Pixi crop. Avoid borrowing a neighbour's edge.
    const left=Math.ceil(x*w),top=Math.ceil(y*h)
    const cell=img.extract({left,top,width:Math.floor((x+1)*w)-left,height:Math.floor((y+1)*h)-top})
    const cellHash=digest(await cell.clone().ensureAlpha().raw().toBuffer())
    const rgba=await cell.clone().resize(48,48,{fit:'fill'}).ensureAlpha().raw().toBuffer()
    let pixels=0
    for(let i=3;i<rgba.length;i+=4) if(rgba[i]>64) pixels++
    return {picture,hash,cellHash,pixels,ink:pixels>48*48*0.01,sourceBound:!!expected,
      thumbnail:await cell.resize(140,140,{fit:'contain',background:'#00000000'}).png().toBuffer()}
  } catch { return {picture,hash,ink:false,error:'decode-or-frame'} }
}
export function wav(bytes) {
  if(!bytes || bytes.length<44 || bytes.toString('ascii',0,4)!=='RIFF' ||
    bytes.readUInt32LE(4)+8!==bytes.length || bytes.toString('ascii',8,12)!=='WAVE') return false
  let frame=0,bits=0
  for(let offset=12;offset+8<=bytes.length;) {
    const id=bytes.toString('ascii',offset,offset+4), n=bytes.readUInt32LE(offset+4)
    offset+=8
    if(offset+n>bytes.length) return false
    if(id==='fmt ' && n>=16 && bytes.readUInt16LE(offset)===1 && bytes.readUInt32LE(offset+4)>0) {
      frame=bytes.readUInt16LE(offset+12)
      bits=bytes.readUInt16LE(offset+14)
      if(![8,16,24,32].includes(bits) || frame!==bytes.readUInt16LE(offset+2)*bits/8)return false
    }
    if(id==='data') {
      if(!frame || n<frame*2 || n%frame!==0)return false
      // Constant samples (including digital silence and a DC offset) are not speech.
      for(let i=frame;i<n;i++)if(bytes[offset+i]!==bytes[offset+i%frame])return true
      return false
    }
    offset+=n+(n%2)
  }
  return false
}

export async function audit(refs) {
  const courses=generate()
  const release=json('scripts/kids/phonics-island/phonics-island-release.bundle.json').courses
  const unique=id=>release.filter(c=>c.id===id)
  const graphics=snapshot('../Vocaflow-play-papercut',refs?.art??'0e29c85fa109e57951b19dc44f40d08bdd05186c')
  const factory=snapshot('../Vocaflow-play-world',refs?.factory??'30139ece4a13e758a0eb599f7bb212315bbc81f4')
  const voice=factory.data(lib+'voice-g1.json')
  const alt=refs?{word:{}}:json('../../main/'+lib+'voice-g1-words.json')
  const matches=courses.filter(c=>unique(c.id).length===1 && isDeepStrictEqual(c,unique(c.id)[0]))
  const complete=matches.length===150 && courses.length===150 && new Set(courses.map(c=>c.id)).size===150
  const changes=courses.flatMap(c=>c.activities.filter(a=>a.kind==='word-change').map(a=>a.id))
  const rows=[], images=[], cache=new Map()
  async function cell(repo,entry) {
    if(!entry) return {ink:false,error:'binding'}
    const {picture,expected}=entry
    const id=repo.commit+JSON.stringify(entry)
    if(!cache.has(id)) cache.set(id,await inspect(repo.read(media(picture.src)),picture,expected))
    return cache.get(id)
  }
  const words=new Map()
  for(const plan of lessons) {
    const c=courses.find(day=>day.id===plan.id)
    const matched=validLesson(c,plan,unique(plan.id)[0])
    const row={id:plan.id,slot:plan.slot,revision:c?.revision,matched,complete,pattern:plan.pattern,cards:[],allowed:false}
    rows.push(row)
    if(!matched) continue
    const a=c.activities[plan.slot-1]
    row.activity=a
    for(const w of [a.from,a.target]) {
      const original=await cell(factory,{picture:w.picture})
      const current=await cell(factory,resolvePicture(w,factory.bindings))
      const display=await cell(graphics,resolvePicture(w,graphics.bindings))
      const src=voice.swap[w.audio]??w.audio
      const bytes=factory.read(media(src))
      const key='word/'+w.word
      const path=alt.word[key]
      const file=path && local('../../main/'+media(path))
      const extra=file && existsSync(file)?readFileSync(file):null
      const card={word:w.word,ko:w.ko,original,current,display,spelling:plan.pair[row.cards.length],
        voice:{src,playable:wav(bytes),hash:bytes?digest(bytes):null},
        alternate:path?{path,expected:alt.sha256[key],matches:wav(extra)&&digest(extra)===alt.sha256[key]}:null,
        exposure:history(courses,plan,w.word)}
      if(!words.has(w.word)) {
        const n=words.size
        if(display.thumbnail) images.push({input:display.thumbnail,left:n%4*144+2,top:Math.floor(n/4)*144+2})
        words.set(w.word,card)
      }
      row.cards.push(card)
    }
    // No signed intake has been delivered by A or the app.
    if(!refs)row.allowed=eligible(row,null)
  }
  const count=fn=>rows.filter(row=>row.matched && row.cards.every(fn)).length
  const summary={courses:courses.length,matched:matches.length,changes:changes.length,
    selected:rows.filter(r=>r.matched).length,currentPictures:count(c=>c.current.ink),
    graphicsPictures:count(c=>c.display.ink),audioPairs:count(c=>c.voice.playable),allowed:rows.filter(r=>r.allowed).length,
    missing:[...words.values()].filter(c=>!c.voice.playable).map(c=>c.word),
    alternativeOnly:[...words.values()].filter(c=>c.alternate?.matches).map(c=>c.word)}
  const report={factory:factory.commit,graphics:graphics.commit,summary,rows,
    otherChanges:changes.filter(id=>!rows.some(r=>r.activity?.id===id))}
  return {report,images}
}

if(process.argv[1] && resolve(process.argv[1])===fileURLToPath(import.meta.url)) {
  const {report,images}=await audit()
  const dir=local('output/play-world-b/blend')
  mkdirSync(dir,{recursive:true})
  writeFileSync(resolve(dir,'audit.json'),JSON.stringify(report,(k,v)=>k==='thumbnail'?undefined:v,2)+'\n')
  await sharp({create:{width:576,height:720,channels:4,background:'#ffefd5'}}).composite(images).png().toFile(resolve(dir,'cells.png'))
  console.log(report.summary)
  for(const r of report.rows) console.log(r.id,r.cards.map(c=>c.word+':'+(c.display.error??c.display.pixels)).join(' '))
  if(report.summary.matched!==150 || report.summary.selected!==11 || report.summary.changes!==30) process.exitCode=1
}

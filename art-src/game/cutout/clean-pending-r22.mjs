// art-src/game/cutout/clean-pending-r22.mjs
// Reuse the existing edge recoloring algorithm; preserve source pieces and geometry.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createRequire } from 'node:module'
import { decontaminate } from './assemble-animal.mjs'
const HERE = path.dirname(fileURLToPath(import.meta.url))
const sharp = createRequire(path.resolve(HERE, '../../../apps/web/package.json'))('sharp')
async function recolor(source, destination, blue) {
  const { data, info } = await sharp(source).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  let x0=info.width,y0=info.height,x1=-1,y1=-1
  for(let y=0;y<info.height;y++)for(let x=0;x<info.width;x++)if(data[(y*info.width+x)*4+3]>0){x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y)}
  if(x1<0)throw new Error('Empty piece')
  const W=x1-x0+1,H=y1-y0+1
  const cropped=await sharp(data,{raw:{width:info.width,height:info.height,channels:4}}).extract({left:x0,top:y0,width:W,height:H}).raw().toBuffer()
  decontaminate(cropped,W,H,blue,5)
  const patch=await sharp(cropped,{raw:{width:W,height:H,channels:4}}).png().toBuffer()
  await sharp({create:{width:info.width,height:info.height,channels:4,background:{r:0,g:0,b:0,alpha:0}}}).composite([{input:patch,left:x0,top:y0}]).png().toFile(destination)
}
for(const name of ['tower','bird']){
  const source=path.join(HERE,name==='tower'?'_wip/tower/out3':'animals/bird')
  const out=path.join(HERE,'_wip/r22',name)
  if(fs.existsSync(path.join(out,'rig.json'))){console.log(JSON.stringify({name,reused:true}));continue}
  fs.mkdirSync(out,{recursive:true})
  const rig=JSON.parse(fs.readFileSync(path.join(source,'rig.json'),'utf8'))
  const names=name==='tower'?rig.order:Object.values(rig.parts).map(p=>p.file)
  for(const file of names)await recolor(path.join(source,file),path.join(out,file),name==='bird'&&!file.startsWith('leg-'))
  fs.copyFileSync(path.join(source,'rig.json'),path.join(out,'rig.json'))
  const layers=[]
  if(name==='tower')for(const file of names)layers.push({input:path.join(out,file),left:0,top:0})
  else for(const p of Object.values(rig.parts).sort((a,b)=>a.z-b.z)){
    let image=sharp(path.join(out,p.file)).resize(p.size[0],p.size[1])
    if(p.rotation_deg)image=image.rotate(p.rotation_deg,{background:{r:0,g:0,b:0,alpha:0}})
    const input=await image.png().toBuffer(),m=await sharp(input).metadata()
    layers.push({input,left:Math.round(p.center[0]-m.width/2),top:Math.round(p.center[1]-m.height/2)})
  }
  await sharp({create:{width:rig.canvas[0],height:rig.canvas[1],channels:4,background:{r:0,g:0,b:0,alpha:0}}}).composite(layers).png().toFile(path.join(out,'_assembled.png'))
  console.log(JSON.stringify({name,pieces:names.length,status:'DRAFT_REVIEW_PENDING'}))
}

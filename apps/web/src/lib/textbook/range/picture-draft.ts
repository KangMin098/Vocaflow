import {createHash} from 'node:crypto'
import {lstat, readFile} from 'node:fs/promises'
import {join} from 'node:path'

type Entry = {
 id:string; topic:string; word:string; meaning:string; cue:string
 status:'pass'|'missing'|'hold'|'pending'
 image?:string; reason?:string; visionReceipt?:string; textReceipt:string
}
const digest = (bytes:Buffer)=>createHash('sha256').update(bytes).digest('hex')
function ensure(ok:unknown):asserts ok {
 if(!ok) throw Error('studio_picture_invalid')
}
function hash(value:unknown):value is string {
 return typeof value==='string' && /^[a-f0-9]{64}$/.test(value)
}
async function file(folder:string, name:string, limit:number){
 const path=join(folder,name)
 const stat=await lstat(path)
 ensure(stat.isFile() && stat.size>0 && stat.size<=limit)
 const raw=await readFile(path)
 ensure(raw.length===stat.size)
 return raw
}

// This versioned snapshot is a private editorial aid. It cannot issue a volume proof.
export async function pictureDraft(root:string,input:Record<string,unknown>){
 ensure(input.kind===11)
 const folder=join(root,'picture-draft')
 ensure((await lstat(folder)).isDirectory())
 const version=(await file(folder,'current',64)).toString('utf8')
 ensure(hash(version))
 const raw=await file(folder,version+'.json',4000000)
 ensure(digest(raw)===version)
 const data=JSON.parse(raw.toString('utf8'))
 ensure(data.schema==='picture-draft/1' && data.publication===false && data.rights==='pending')
 const rows:Entry[]=data.rows
 ensure(Array.isArray(rows) && rows.length===1000)
 const ids=new Set<string>()
 const topics=new Map<string,number>()
 for(const [i,row] of rows.entries()){
  ensure(hash(row.id) && !ids.has(row.id) && hash(row.textReceipt))
  ids.add(row.id)
  ensure([row.topic,row.word,row.meaning,row.cue].every(s=>typeof s==='string'&&s.trim()))
  const group=Math.floor(i/10)+1
  ensure((topics.get(row.topic)??group)===group && rows[(group-1)*10]?.topic===row.topic)
  topics.set(row.topic,group)
  ensure(['pass','hold','pending','missing'].includes(row.status))
  ensure(row.status==='missing'?row.image===undefined:hash(row.image))
  if(row.status==='pass') ensure(hash(row.visionReceipt) && typeof row.reason==='string' && row.reason.trim())
 }
 if(input.group===undefined){
  return {version,publication:false,rights:'pending',entries:rows}
 }
 const group=input.group
 ensure(input.version===version && typeof group==='number' && Number.isInteger(group) && group>=1 && group<=100)
 const start=(group-1)*10
 const cards=await Promise.all(rows.slice(start,start+10).map(async(row,index)=>{
  const receipt=async(key:string)=>{
   const b=await file(folder,key+'.json',1000000)
   ensure(digest(b)===key)
   const r=JSON.parse(b.toString('utf8'))
   ensure(r.session && hash(r.promptHash) && Array.isArray(r.models) && r.models.length &&
     r.models.every((name:unknown)=>typeof name==='string'&&/^claude/i.test(name)))
   return r.result
  }
  const text=await receipt(row.textReceipt)
  ensure(text.checks[String(start+index+1)]==='pass')
  if(row.status!=='pass')return {id:row.id}
  const check=(await receipt(row.visionReceipt!)).imageChecks[row.id]
  ensure(check.visualInspection===true && check.judgment==='pass' && check.image_sha256===row.image && check.reason===row.reason)
  const png=await file(folder,row.image+'.png',2000000)
  ensure(digest(png)===row.image && png.subarray(0,8).toString('hex')==='89504e470d0a1a0a')
  return {id:row.id,src:'data:image/png;base64,'+png.toString('base64')}
 }))
 return {version,group,publication:false,cards}
}

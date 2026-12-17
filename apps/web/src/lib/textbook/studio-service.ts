import { full } from './range/full'
import { range } from './range/range'
import { readFileSync, existsSync } from 'node:fs'
import { mkdir, readFile, writeFile, stat } from 'node:fs/promises'
import { join } from 'node:path'
import { randomUUID } from 'node:crypto'
import { canonicalJson } from '@/lib/csat/map/v62/canonical-json'
import { examDefaults, examPack } from './studio-exam'
import { profiles, routeMatrix } from './studio-catalog'
import { makeLesson, renderLesson, type Lesson } from './studio-lessons'
import { checkSources, originalRights, studyPlan } from './studio-learning'
import { verifyReceipt, fingerprint, uuid } from './studio-receipt'

type Edition={id:string;producer:string;schema:string;lessons:Lesson[];rights:typeof originalRights;digest:string;parent:string|null}
const scope={publication:false,app_supply:false,mastery:false,database_writes:false,media_verified:false,claimAuthorized:false}
const hash=(data:unknown)=>fingerprint(canonicalJson(data))
const object=(v:unknown):v is Record<string,unknown>=>!!v && typeof v==='object'&&!Array.isArray(v)
const save=(path:string,data:unknown)=>writeFile(path,JSON.stringify(data),{flag:'wx',mode:0o600})
async function exists(path:string){
  try {await stat(path);return true} catch(e){if((e as NodeJS.ErrnoException).code==='ENOENT') return false;throw e}
}
// Audio is local-only and bound to exact script and speaker. No external voice request.
function audio(html:string,voiceRoot:string){
  return html.replace(/data-say="([^"]+)" data-voice="([AB])"/g,(tag,line:string,speaker:string)=>{
    const file=join(voiceRoot, fingerprint(speaker+'|'+line)+'.mp3')
    if(!existsSync(file)) return tag
    const bytes=readFileSync(file)
    if(!bytes.length || bytes.length>500000) throw Error('studio_audio')
    return tag+' data-mp3="data:audio/mpeg;base64,'+bytes.toString('base64')+'"'
  })
}
function assemble(lessons:Lesson[],rights:unknown,root:string){
  const sources=checkSources(lessons,rights)
  const orders=lessons.map(v=>profiles[v.kind-1])
  const books=lessons.map(v=>({kind:v.kind,title:v.title,student:audio(renderLesson(v,'student'),join(root,'audio')),teacher:audio(renderLesson(v,'teacher'),join(root,'audio'))}))
  const digest=hash({lessons,orders,sources,books})
  const {externalTransfer:inspectionOnly,...manifest}=sources
  return {sources:{...manifest,inspectionTransfersData:inspectionOnly,reviewTransfer:'Claude Code · 외부 검수 전송 허용 원고만 CLI로 전송'},orders,books,digest}
}

export class Studio {
  constructor(private root:string){}
  async execute(uid:string,input:unknown){
    if(!uuid(uid)||!object(input)) throw Error('studio_identity')
    if(typeof input.action==='string'&&input.action.startsWith('studio.full.')) return full(this.root,uid,input)
    if(typeof input.action==='string'&&input.action.startsWith('studio.range.')) return range(this.root,uid,input)
    if(input.action==='studio.catalog') return {profiles,routes:routeMatrix(),scope}
    const actor=fingerprint(uid)
    if(input.action==='studio.create'){
      const kinds=input.kinds===undefined?profiles.map(p=>p.kind):input.kinds
      if(!Array.isArray(kinds)||!kinds.length||kinds.length>12||new Set(kinds).size!==kinds.length) throw Error('studio_kinds')
      const supplied=input.lessons
      if(supplied!==undefined && (!Array.isArray(supplied)||supplied.length!==kinds.length||input.original!==true||
        typeof input.reference!=='string'||!input.reference.trim())) throw Error('studio_originals')
      const rights=supplied===undefined?originalRights:{...originalRights,reference:String(input.reference)}
      const lessons=kinds.map((k,i)=>makeLesson(k,Array.isArray(supplied)?supplied[i]:undefined))
      const {digest,sources,orders}=assemble(lessons,rights,this.root)
      const parent=input.parent??null
      if(parent!==null){
        if(!uuid(parent)) throw Error('studio_parent')
        const previous=JSON.parse(await readFile(join(this.root,parent,'request.json'),'utf8')) as Edition
        if(previous.producer!==actor||previous.digest===digest||!supplied) throw Error('studio_parent')
      }
      const id=randomUUID()
      const folder=join(this.root,id)
      await mkdir(folder,{recursive:true,mode:0o700})
      await save(join(folder,'request.json'),{id,schema:'vf.studio/1',producer:actor,parent,lessons,orders,rights,digest,transfer:'claude-review-only',basis:supplied===undefined?'built-in original; CLI authorization required':'operator declaration; CLI authorization required'})
      return {status:'review_required',id,digest,orders,sources,lessons,scope}
    }
    const id=input.id
    if(!uuid(id)) throw Error('studio_id')
    const folder=join(this.root,id)
    const raw=await readFile(join(folder,'request.json'),'utf8')
    const edition=JSON.parse(raw) as Edition
    const {digest,books,sources,orders}=assemble(edition.lessons,edition.rights,this.root)
    if(edition.id!==id||edition.schema!=='vf.studio/1'||digest!==edition.digest) throw Error('studio_stale')
    if(input.action==='studio.resume'&&actor===edition.producer)
      return {id,digest,lessons:edition.lessons,orders,sources,status:'draft',scope}
    if(!await exists(join(folder,'receipt.json'))) throw Error('studio_pending')
    const receipt=JSON.parse(await readFile(join(folder,'receipt.json'),'utf8'))
    const result=verifyReceipt(raw,receipt,await readFile(join(this.root,'.review-key')),edition.lessons)
    const approval=join(folder,'operator.json')
    const block=(lesson:Lesson)=>join(this.root,'hold-'+hash(lesson))
    for(const l of edition.lessons) {
      if(result.findings.some(f=>f.kind===l.kind && f.severity!=='note')){
        try{await save(block(l),{id})}catch(e){if((e as NodeJS.ErrnoException).code!=='EEXIST') throw e}
      } else if(await exists(block(l))) throw Error('studio_unresolved')
    }
    if(input.action==='studio.accept'){
      if(actor===edition.producer) throw Error('studio_self')
      if(!await exists(approval)) await save(approval,{actor,id,digest,proof:result.proof})
      return {...result,id,digest,scope}
    }
    if(!await exists(approval)||result.status!=='pass') throw Error('studio_not_passed')
    const record=JSON.parse(await readFile(approval,'utf8'))
    if(!/^[a-f0-9]{64}$/.test(record.actor)||record.actor===edition.producer||record.digest!==digest||record.id!==id||record.proof!==result.proof) throw Error('studio_stale')
    if(input.action==='studio.preview') return {id,digest,books,sources,orders,lessons:edition.lessons,scope,...result,exam:examDefaults(edition.lessons)}
    if(input.action==='studio.study') return {digest,proof:result.proof,status:result.status,scope}
    if(input.action==='studio.exam') return {...examPack(edition.lessons,input.options),digest,scope}
    if(input.action==='studio.plan') return studyPlan(edition.lessons,input.history,input.demand,new Date().toISOString())
    throw Error('studio_action')
  }
}

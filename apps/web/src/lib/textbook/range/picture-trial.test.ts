import {expect,it} from 'vitest'
import {createHash, webcrypto} from 'node:crypto'
import {pictureProtocol} from './picture-trial'

const digest='1'.repeat(64)
const text='student file'
const bytes=new TextEncoder().encode(text).buffer
const sha=(s:string)=>createHash('sha256').update(s).digest('hex')
const task='test task'
const picture={
 kind:11,digest,task,task_sha256:sha(task),edition_id:'picture-'+sha(text),student_sha256:sha(text),
 coverage:{headwords:1000,topics:100,total:1000,reviewed:1000,alphabet:'abcdefghijklmnopqrstuvwxyz'},
 publication:false,rights:'pending',audioReview:'pending',marketWin:null,review:'text_visual_only'
}
function catalog(change:Record<string,unknown>={}){
 return {books:Array.from({length:44},(_,i)=>i===10?{...picture,...change}:{kind:i+1}),template:{mode:'observed',roster:[{learner:'unsafe'}]}}
}
it('only exports an empty synthetic protocol',async()=>{
 if(!globalThis.crypto)Object.defineProperty(globalThis,'crypto',{value:webcrypto,configurable:true})
 const plan=await pictureProtocol(digest,catalog(),bytes)
 expect(plan.mode).toBe('synthetic')
 expect(plan.rights_scope).toBe('pending')
 expect(plan.roster[0].learner).toBe('')
 expect(plan.student_sha256).toBe(picture.student_sha256)
})
it('blocks mismatched versions, changed task, incomplete or promoted catalog and wrong book',async()=>{
 for(const change of [{kind:3},{task:'other'},{edition_id:'old'},{digest:'2'.repeat(64)},{marketWin:true},{publication:true},{coverage:{}}]){
  await expect(pictureProtocol(digest,catalog(change),bytes)).rejects.toThrow()
 }
 await expect(pictureProtocol(digest,catalog(),new ArrayBuffer(1))).rejects.toThrow()
})

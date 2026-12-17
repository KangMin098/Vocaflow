import { createHmac, randomBytes, randomUUID } from 'node:crypto'
import { mkdtemp, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { describe, expect, it } from 'vitest'
import { Studio } from './studio-service'
import { fingerprint } from './studio-receipt'
import { makeLesson } from './studio-lessons'
import { LocalSampleProduction } from './local-sample-production'
import { placementValid, routeMatrix } from './studio-catalog'

const producer=randomUUID(), operator=randomUUID()
const fixture=async (kind=1)=>{
 const root=await mkdtemp(join(tmpdir(),'vf-studio-'))
 const service=new Studio(root)
 const lessons=[makeLesson(kind)]
 const created=await service.execute(producer,{action:'studio.create',kinds:[kind]}) as {id:string;digest:string}
 const id=created.id
 const raw=await readFile(join(root,id,'request.json'),'utf8')
 const answers=Object.fromEntries(lessons[0]!.items.map((a,i)=>[i+1,a.answer]))
 const secret=randomBytes(32)
 await writeFile(join(root,'.review-key'),secret)
 const votes=['solve','challenge','key'].map(role=>({role,models:['claude-test-fixture'],session:randomUUID() as string,
    answers:{...answers},rubrics:{} as Record<string,{verdict:string;reason:string}>,issues:[],promptHash:fingerprint(role)}))
 async function sign(valid=true){
   const payload=JSON.stringify({request:fingerprint(raw),votes})
   const signature=createHmac('sha256',valid?secret:randomBytes(32)).update(payload).digest('hex')
   await writeFile(join(root,id,'receipt.json'),JSON.stringify({payload,signature}))
 }
 const submit=(action:string,who=operator)=>service.execute(who,{action:'studio.'+action,id})
 return {service,id,votes,sign,submit,created}
}

describe('studio private workflow — contract fixtures, not actual reviews',()=>{
 it('checks all catalog rows and preflights the impossible order',async()=>{
    const routes=routeMatrix()
    expect(routes).toHaveLength(96)
    const placement={age:'high',band:3,use:'target',medium:'print',minutes:10,evidence:'fixture',reason:'review',curriculum:'local'}
    expect(placementValid(placement,7)).toBe(false)
    expect(placementValid({...placement,use:'remedial'},7)).toBe(true)
    expect(routes.filter(r=>r.local)).toHaveLength(18)
    const service=new LocalSampleProduction(await mkdtemp(join(tmpdir(),'vf-packet-')),()=>new Date().toISOString())
    for(const r of routes){
      const request=service.execute(producer,{action:'packet',order:{series:r.series,step:r.step,goal:'test',quantity:2,...(r.series==='vocab'&&r.step>=4?{placement:{age:'middle',band:r.step,use:'target',medium:'print',minutes:20,evidence:'fixture assessment',reason:'test',curriculum:'local'}}:{})},sources:[
        {id:'a',title:'a',content:'first source'},{id:'b',title:'b',content:'second source'}]})
      if(r.local) await expect(request).resolves.toMatchObject({status:'ok'})
      else await expect(request).rejects.toThrow()
    }
 })
 it('requires signed one-edition receipt and a different operator before preview and planning', async()=>{
    const {sign,submit,created}=await fixture()
    await expect(submit('accept')).rejects.toThrow('studio_pending')
    await sign(false)
    await expect(submit('accept')).rejects.toThrow('studio_receipt')
    await sign()
    await expect(submit('accept',producer)).rejects.toThrow('studio_self')
    await expect(submit('plan')).rejects.toThrow('studio_not_passed')
    await expect(submit('accept')).resolves.toMatchObject({status:'pass'})
    await expect(submit('preview')).resolves.toMatchObject({status:'pass',digest:created.digest,scope:{publication:false}})
 })
 it('holds disagreement and refuses replay and duplicate sessions',async()=>{
   const {sign,submit,votes}=await fixture()
   votes[0]!.answers[1]='incorrect'
   await sign()
   await expect(submit('accept')).resolves.toMatchObject({status:'hold'})
   await expect(submit('preview')).rejects.toThrow('studio_not_passed')
   votes[0]!.session=votes[1]!.session
   await sign()
   await expect(submit('accept')).rejects.toThrow('studio_receipt')
 })
 it('requires individual rubric findings, including the reasons, before accepting open responses',async()=>{
   const {sign,submit,votes}=await fixture(8)
   await sign()
   await expect(submit('accept')).rejects.toThrow('studio_receipt')
   votes[2]!.rubrics={'1':{verdict:'pass',reason:'fixture'},'2':{verdict:'hold',reason:'ambiguous standard'}}
   await sign()
   await expect(submit('accept')).resolves.toMatchObject({status:'hold',rubricCount:2})
   await expect(submit('study')).rejects.toThrow('studio_not_passed')
 })
 it('refuses unsigned authorship, broken profile and unchecked actor',async()=>{
   const {service}=await fixture()
   const request={action:'studio.create',kinds:[1],lessons:[makeLesson(1)]}
   await expect(service.execute('dev-bypass',request)).rejects.toThrow('studio_identity')
   await expect(service.execute(producer,request)).rejects.toThrow('studio_originals')
   await expect(service.execute(producer,{...request,kinds:[2],original:true,reference:'local'})).rejects.toThrow('studio_header')
 })
})

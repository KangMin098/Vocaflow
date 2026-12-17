import { it,expect } from 'vitest'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createHmac,randomUUID,randomBytes } from 'node:crypto'
import { mkdtemp,readFile,writeFile } from 'node:fs/promises'
import { Studio } from '../studio-service'
it('gates preview, self acceptance, per-unit comparison and approval of a held batch',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'range-test-'))
 const studio=new Studio(dir), uid=randomUUID(), reviewer=randomUUID()
 const key=randomBytes(32)
 await writeFile(join(dir,'.review-key'),key)
 async function signed(file:string,data:unknown){
  const payload=JSON.stringify(data)
  await writeFile(file,JSON.stringify({payload,signature:createHmac('sha256',key).update(payload).digest('hex')}))
 }
 const command=(action:string,id:string,actor=uid)=>studio.execute(actor,{action:'studio.range.'+action,id,kind:1})
 const request=await studio.execute(uid,{action:'studio.range.create',ids:[1]}) as {id:string;digest:string}
 const folder=join(dir,request.id)
 const {entries}=JSON.parse(await readFile(join(folder,'range.json'),'utf8'))
 await signed(join(folder,'range-proof.json'),{request:request.digest})
 const hash=entries[0].hash
 async function vote(status:string){
  const votes=[1,2,3].map(i=>({session:randomUUID(),models:['claude-fixture'],promptHash:'a'.repeat(64),result:i!==3?['a','b','c','d']:{checks:['pass','pass',status,'pass'],match:'partial',gap:'test',reason:'ok'}}))
  await signed(join(dir,'range-'+hash+'.json'),{hash,votes})
 }
 await vote('hold')
 await expect(command('accept',request.id,reviewer)).resolves.toMatchObject({status:'hold'})
 await expect(command('preview',request.id)).rejects.toThrow('studio_not_passed')
 await vote('pass')
 await expect(command('accept',request.id)).rejects.toThrow('studio_self')
 await expect(command('study',request.id)).rejects.toThrow()
 await expect(command('accept',request.id,reviewer)).resolves.toMatchObject({status:'pass'})
 await expect(command('study',request.id)).resolves.toMatchObject({digest:hash,scope:{claimAuthorized:false}})
 await expect(command('preview',request.id)).resolves.toMatchObject({books:[{volume:{publication:false}}]})
 await signed(join(folder,'range-proof.json'),{request:'another'})
 await expect(command('study',request.id)).rejects.toThrow('studio_receipt')
})

import {createHash} from 'node:crypto'
import {mkdtemp, mkdir, writeFile, rm} from 'node:fs/promises'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {it,expect} from 'vitest'
import {pictureDraft} from './picture-draft'

const sha=(s:string)=>createHash('sha256').update(s).digest('hex')
it('keeps illustration work separate and fails closed on stale snapshots and receipts',async()=>{
 const root=await mkdtemp(join(tmpdir(),'picture-draft-'))
 try{
  const folder=join(root,'picture-draft')
  await mkdir(folder)
  const proof=JSON.stringify({session:'test',models:['claude-test'],promptHash:sha('prompt'),result:{checks:Object.fromEntries(Array.from({length:10},(_,i)=>[i+1,'pass']))}})
  const rows=Array.from({length:1000},(_,i)=>({
   id:sha('id'+i),topic:'topic '+Math.floor(i/10),word:'word '+i,meaning:'뜻',cue:'cue',status:'missing',textReceipt:sha(proof)
  }))
  const index=JSON.stringify({rows,schema:'picture-draft/1',publication:false,rights:'pending'})
  const version=sha(index)
  const write=(name:string,content:string)=>writeFile(join(folder,name),content)
  await write('current',version)
  await write(version+'.json',index)
  await write(sha(proof)+'.json',proof)
  const request={kind:11,group:1,version}
  expect(await pictureDraft(root,{kind:11})).toMatchObject({publication:false,rights:'pending',version})
  expect(await pictureDraft(root,request)).toMatchObject({cards:rows.slice(0,10).map(r=>({id:r.id}))})
  for(const invalid of [{group:0},{group:101},{group:'../'},{kind:12},{version:sha('old')}]){
   await expect(pictureDraft(root,{...request,...invalid})).rejects.toThrow()
  }
  await write(sha(proof)+'.json','{}')
  await expect(pictureDraft(root,request)).rejects.toThrow()
  await write(version+'.json',index+' ')
  await expect(pictureDraft(root,{kind:11})).rejects.toThrow()
 }finally{await rm(root,{recursive:true,force:true})}
})

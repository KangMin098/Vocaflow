import {it,expect} from 'vitest'
import {attach,reconcile} from './origin-links'
const hash='a'.repeat(64)
const record={id:3,name:'test',market:{digest:hash},originUnits:[{title:'test unit',digest:hash}]}
const unit={unit:1,unitDigest:hash,links:[{type:'source',sha256:hash}]}
const book={kind:3,volumeDigest:hash,units:[unit]}
const inventory=(b:unknown)=>({schema:'everyen.origin/1',books:[b]})
it('only reads evidence counts for matching volume and unit snapshots',()=>{
 expect(reconcile([record],inventory(book)).get('3-1')).toEqual(unit.links)
 for(const broken of [{kind:4},{volumeDigest:'b'.repeat(64)},{units:[]},{units:[{...unit,unitDigest:'b'.repeat(64)}]},{units:[{...unit,links:[{type:'approved',sha256:hash}]}]}]){
  expect(()=>reconcile([record],inventory({...book,...broken}))).toThrow()
 }
})
it('binds proof to explicit selections only and rejects paths or output collisions',()=>{
 expect(attach(record,[1],'rights','이용 범위.pdf',hash)).toEqual([{kind:3,unit:1,volumeDigest:hash,unitDigest:hash,type:'rights',file:'이용 범위.pdf',sha256:hash}])
 for(const name of ['../a.pdf','a/b.pdf','a.exe','origin-links.json','c:note.txt']){
  expect(()=>attach(record,[1],'source',name,hash)).toThrow()
 }
 for(const units of [[],[1,1],[2],[0]])expect(()=>attach(record,units,'rights','file.pdf',hash)).toThrow()
})

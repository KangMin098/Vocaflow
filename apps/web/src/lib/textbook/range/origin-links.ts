export type OriginRecord={id:number;name:string;market:{digest:string};originUnits:{title:string;digest:string}[]}
type ProofType='source'|'rights'
type Proof={type:ProofType;sha256:string}
type Snapshot={schema:string;books:{kind:number;volumeDigest:string;units:{unit:number;unitDigest:string;links:Proof[]}[]}[]}
const sha=(s:string)=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s)
export function reconcile(records:OriginRecord[],raw:unknown){
 const report=raw as Snapshot
 const checks=new Map<string,Proof[]>()
 if(report?.schema!=='everyen.origin/1'||!Array.isArray(report.books)||report.books.length!==records.length)throw Error('inventory')
 for(const [i,record] of records.entries()){
  const book=report.books[i]!
  if(book.kind!==record.id||book.volumeDigest!==record.market.digest||!sha(book.volumeDigest)||
   !Array.isArray(book.units)||book.units.length!==record.originUnits.length)throw Error('edition')
  for(const [j,current] of record.originUnits.entries()){
   const unit=book.units[j]!
   if(unit.unit!==j+1||unit.unitDigest!==current.digest||!sha(unit.unitDigest)||!Array.isArray(unit.links)||
    unit.links.some(link=>!['rights','source'].includes(link.type)||!sha(link.sha256)))throw Error('unit')
   checks.set(record.id+'-'+unit.unit,unit.links)
  }
 }
 return checks
}
export function attach(record:OriginRecord,units:number[],type:ProofType,file:string,sha256:string){
 if(!/^[\p{L}\p{N}_][\p{L}\p{N}_ .()-]{0,160}\.(?:pdf|png|jpg|jpeg|txt|md|json|csv|docx|hwpx?)$/iu.test(file)||
    /^origin-links\.json$/i.test(file)||!sha(sha256)||!units.length||new Set(units).size!==units.length||
    !['source','rights'].includes(type)||!sha(record.market.digest))throw Error('evidence')
 return units.map(unit=>{
  const u=record.originUnits[unit-1]
  if(!Number.isInteger(unit)||!u||!sha(u.digest))throw Error('selection')
  return {kind:record.id,unit,volumeDigest:record.market.digest,unitDigest:u.digest,type,file,sha256}
 })
}

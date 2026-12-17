// Run via tsx scripts/textbook/full-origin-build.ts --requests DIR --store DIR --out NEW_DIR
// Then run full-origin.py --requests DIR --store DIR --evidence NEW_DIR/origin-links.json --out NEW_FILE
// This is an internal source snapshot. It contains manuscript source code. Do not publish it.
import {createHash} from 'node:crypto'
import {mkdirSync,readFileSync,realpathSync,writeFileSync,existsSync} from 'node:fs'
import {dirname,join,relative,resolve,isAbsolute,sep} from 'node:path'
import {createRequire} from 'node:module'
import {parseArgs} from 'node:util'

const sha=(v:string|Buffer)=>createHash('sha256').update(v).digest('hex')
const hash=(v:unknown)=>sha(JSON.stringify(v))
const checked=(value:unknown,msg:string)=>{if(!value)throw Error(msg)}
const read=(raw:Buffer)=>JSON.parse(raw.toString('utf8').replace(/^\uFEFF/,''))
const inside=(base:string,p:string)=>{
 const d=relative(base,p)
 return !isAbsolute(d)&&d!=='..'&&!d.startsWith('..'+sep)
}
const slash=(p:string)=>p.split(sep).join('/')
const notice='원본 TS 및 보관 사본에서 동일한 단원 JSON을 재생성한 기록이다. 원저작자, 외부 출처, 권리 보유·허락, 검수 통과 또는 발행 승인의 증명이 아니다.'
const scope={rightsVerified:false,externalProvenance:false,productionRights:false,publication:false,liveSupply:false,claimAuthorized:false}
const entry='apps/web/src/lib/textbook/range/full.ts'

function main(){
 const {values:a}=parseArgs({options:{repo:{type:'string'},requests:{type:'string'},store:{type:'string'},out:{type:'string'}}})
 if(!a.requests||!a.store||!a.out)throw Error('usage: --requests DIR --store DIR --out NEW_DIR [--repo REPO]')
 const localPath=(p:string)=>{
  checked(!/^(?:\\\\|\/\/)/.test(p),'local_paths_only')
  return resolve(p)
 }
 const repo=realpathSync(localPath(a.repo||resolve(__dirname,'../..')))
 const requests=realpathSync(localPath(a.requests)),store=realpathSync(localPath(a.store))
 const root=realpathSync(join(repo,'apps/web/src/lib/textbook'))
 const output=localPath(a.out)
 checked(!existsSync(output)&&realpathSync(dirname(output))===dirname(output)&&!inside(root,output)&&!inside(store,output)&&!inside(requests,output),'out_requires_new_separate_directory')
 const snapshot=join(output,'sources')
 const safeInput=(base:string,rel:string)=>{
  const p=join(base,rel)
  checked(inside(base,p)&&realpathSync(p)===p,'unexpected_path')
  return readFileSync(p)
 }
 const loader=createRequire(join(repo,'apps/web/package.json'))
 // Parse static imports (including type-only dependencies). Reject unknown dependencies.
 const ts=loader('typescript')
 const modules=new Map<string,{bytes:Buffer;digest:string;deps:string[]}>()
 function collect(path:string){
  if(modules.has(path))return
  checked(inside(root,path)&&path.endsWith('.ts'),'source_outside_textbook')
  const bytes=safeInput(root,relative(root,path))
  const sf=ts.createSourceFile(path,bytes.toString('utf8'),ts.ScriptTarget.Latest,true)
  checked(!sf.parseDiagnostics.length,'invalid_module')
  const deps:string[]=[]
  modules.set(path,{bytes,digest:sha(bytes),deps})
  function visit(node:any){
   if(ts.isCallExpression(node)&&(node.expression.kind===ts.SyntaxKind.ImportKeyword||node.expression.text==='require'))throw Error('dynamic_dependency')
   if((ts.isImportDeclaration(node)||ts.isExportDeclaration(node))&&node.moduleSpecifier){
    const spec=node.moduleSpecifier.text
    if(spec.startsWith('node:'))return
    checked(/^\.{1,2}\/[a-zA-Z0-9_./-]+$/.test(spec),'untracked_dependency')
    const next=resolve(dirname(path),spec+(spec.endsWith('.ts')?'':'.ts'))
    deps.push(slash(relative(repo,next)))
    collect(next)
   }
   ts.forEachChild(node,visit)
  }
  visit(sf)
 }
 collect(join(repo,entry))
 mkdirSync(output,{mode:0o700})
 function put(rel:string,data:Buffer|string){
  const p=join(output,rel)
  checked(inside(output,p),'bad_target')
  mkdirSync(dirname(p),{recursive:true,mode:0o700})
  writeFileSync(p,data,{flag:'wx',mode:0o600})
  const fingerprint=sha(data)
  checked(sha(readFileSync(p))===fingerprint,'write_mismatch')
  return fingerprint
 }
 const save=(name:string,v:unknown)=>put(name,JSON.stringify(v,null,2)+'\n')
 const files=Array.from(modules.keys()).sort().map(path=>{
  const mod=modules.get(path)!,src=slash(relative(repo,path)),file='sources/'+src
  return {src,file,sha256:put(file,mod.bytes),imports:mod.deps}
 })
 const graphFile='source-files.json'
 const graphSha256=save(graphFile,{schema:'origin-files/1',entry,files,node:process.version,typescript:ts.version,
  coverage:'제작기 진입점 full.ts의 정적 의존 모듈 전체를 보존한다. 특정 단원의 실행 경로 전체를 개별 추적했다는 의미는 아니다.',notice,scope})
 const generator=(dir:string)=>{
  const lib=loader(join(dir,entry))
  const fn=lib.fullUnits??lib.default?.fullUnits
  checked(typeof fn==='function','missing_fullUnits')
  return fn as (kind:number)=>unknown[]
 }
 const live=generator(repo), archived=generator(snapshot)
 const books:unknown[]=[],links:unknown[]=[]
 let units=0,reproduced=0
 const inputs=new Map<string,string>()
 const track=(base:string,file:string)=>{
  const bytes=safeInput(base,file)
  inputs.set(join(base,file),sha(bytes))
  return bytes
 }
 for(let kind=1;kind<=44;kind++){
  const receiptBytes=track(requests,'create-'+kind+'.json')
  const r=read(receiptBytes)
  checked(/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(r.id)&&r.report.id===kind,'invalid_receipt')
  const raw=track(store,join(r.id,'volume.json')),v=read(raw)
  checked(v.schema==='everyen.full/1'&&v.transfer==='claude-review-only'&&v.id===r.id&&v.profile.id===kind&&v.source===r.report.source,'volume_binding')
  const volumeDigest=hash(['full/1',v.profile,v.source,v.units])
  checked(volumeDigest===v.digest&&v.digest===r.digest&&v.units.length===r.report.count&&v.units.length>0,'volume_digest_mismatch')
  const generated=live(kind),copy=archived(kind)
  checked(Array.isArray(generated)&&hash(generated)===hash(copy),'snapshot_replay_mismatch')
  const selfLabel=v.source==='everyEN · 자체 개발 원고'
  const rows=[]
  for(let i=0;i<v.units.length;i++){
   const unit=i+1
   checked(v.units[i].id===kind,'unit_profile')
   const unitDigest=hash(v.units[i])
   const generatedDigest=i<generated.length?hash(generated[i]):null
   const replayDigest=i<copy.length?hash(copy[i]):null
   const matches=unitDigest===generatedDigest&&unitDigest===replayDigest
   const bind={kind,unit,volumeDigest,unitDigest}
   const eligible=matches&&selfLabel
   rows.push({...bind,generatedDigest,replayDigest,matches,sourceLinked:eligible})
   units++
   if(matches)reproduced++
   if(eligible){
    const file='source-'+kind+'-'+unit+'.json'
    const sha256=save(file,{schema:'origin-unit/1',...bind,generatedDigest,replayDigest,
     volumeSha256:sha(raw),receiptSha256:sha(receiptBytes),graphFile,graphSha256,entry,method:'fullUnits(kind)[unit-1]',notice,scope})
    links.push({...bind,type:'source',file,sha256})
   }
  }
  books.push({kind,volumeDigest,volumeSha256:sha(raw),receiptSha256:sha(receiptBytes),selfLabel,
   adminUnits:v.units.length,generatedUnits:generated.length,allUnitsMatch:hash(v.units)===hash(generated),rows})
 }
 for(const [path,mod] of modules){
  checked(sha(readFileSync(path))===mod.digest&&sha(readFileSync(join(snapshot,relative(repo,path))))===mod.digest,'source_changed')
 }
 for(const [path,digest] of inputs)checked(sha(readFileSync(path))===digest,'admin_input_changed')
 const summary={books:books.length,units,reproduced,sourceLinks:links.length,rightsLinks:0,sourceModules:files.length}
 save('build.json',{schema:'origin-build/1',summary,graphFile,graphSha256,books,notice,scope})
 // Commit marker, emitted last and never emitted on an incomplete scan.
 save('origin-links.json',{schema:'origin-links/1',links,notice,scope})
 console.log(JSON.stringify(summary))
}
main()

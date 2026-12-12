// scripts/textbook/play-worksheet.mts
// Native Play sheet adapter. Local files only; existing /admin/csat/press owns publication.
import { readFileSync, mkdirSync, writeFileSync, existsSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { renderPlayWorksheetDocument, PLAY_WORKSHEET_PARENT_GUIDE, type PlayWorksheetSpec } from '../../packages/library-pipeline/src/textbook/play-worksheet'
import { playWorksheetUnitRevision, worksheetHash, validatePlayWorksheetEntry, validatePlayWorksheetHtml } from '../../apps/web/src/lib/play-worksheets/model'
import { validatePlayBundle } from '../../apps/web/src/app/kids/_data/bundles'
import { buildPlayWorksheetDraft, type PlayWorksheetPlan } from '../../apps/web/src/lib/play-worksheets/drafts'
const args=process.argv.slice(2)
if(args[0]==='reviewed'){
 const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..'),directory=path.join(root,'apps/web/content/play-worksheets')
 const at=args.indexOf('--revision'),revision=at<0?'s1-r2':args[at+1]
 if(typeof revision!=='string'||!/^[a-z0-9][a-z0-9-]{0,39}$/.test(revision))throw new Error('--revision requires a valid artifact revision')
 const reviewPaths=args.flatMap((arg,index)=>arg==='--reviews'?[args[index+1]]:[])
 if(!reviewPaths.length||reviewPaths.some(file=>!file||file.startsWith('--')))throw new Error('--reviews <independent.json> required')
 const reviews=reviewPaths.flatMap(file=>{const document=JSON.parse(readFileSync(path.resolve(file),'utf8'));if(!Array.isArray(document.entries))throw new Error('Review entries missing');return document.entries}) as {unitId:string;review:unknown}[]
 const bundle=validatePlayBundle(JSON.parse(readFileSync(path.join(root,'scripts/kids/expansion/island-one.bundle.json'),'utf8')))
 if(reviews.length!==bundle.units.length||new Set(reviews.map(row=>row.unitId)).size!==reviews.length||reviews.some(row=>!bundle.units.some(unit=>unit.id===row.unitId)))throw new Error('Exactly one independent review per source unit required')
 const entries=bundle.units.map(unit=>{
  const draft=JSON.parse(readFileSync(path.join(directory,`${unit.id}-${revision}.draft.json`),'utf8'))
  const entry=validatePlayWorksheetEntry({...draft,review:reviews.find(row=>row.unitId===unit.id)!.review})
  const quiz=bundle.quizzes.find(quiz=>quiz.id===unit.quizId)!
  if(entry.unitRevision!==playWorksheetUnitRevision(unit,bundle.courses,quiz)||entry.spec.words.some(word=>!unit.wordIds.includes(word)))throw new Error('Reviewed source changed')
  validatePlayWorksheetHtml(entry,readFileSync(path.join(directory,path.basename(entry.htmlPath)),'utf8'))
  return entry
 })
 const files=entries.map(entry=>[path.join(directory,`${entry.unitId}-${revision}.reviewed.json`),JSON.stringify(entry,null,2)+'\n'])
 files.push([path.join(directory,`island-one-${revision}.reviewed.json`),JSON.stringify({bundle:{id:bundle.id,revision:bundle.revision,sha256:worksheetHash(bundle)},playWorksheet:{schemaVersion:1,units:entries},published:false},null,2)+'\n'])
 const withoutNotes=(value:string)=>worksheetHash(JSON.parse(value,(key,item)=>key==='notes'?'':item))
 for(const [file,content] of files)if(existsSync(file)&&readFileSync(file,'utf8')!==content&&(!args.includes('--refresh-review-notes')||withoutNotes(readFileSync(file,'utf8'))!==withoutNotes(content)))throw new Error(`Existing review bytes differ: ${path.basename(file)}`)
 for(const [file,content] of files){if(!existsSync(file))writeFileSync(file,content,{flag:'wx'});else if(readFileSync(file,'utf8')!==content)writeFileSync(file,content,'utf8')}
 console.log(JSON.stringify({status:'ai-reviewed-local',units:entries.length,files:files.length,published:false,dbWrites:'not_performed'}))
 process.exit(0)
}
if(args[0]==='batch'){
 const at=args.indexOf('--revision'),revision=at<0?'s1-r2':args[at+1]
 if(typeof revision!=='string'||! /^[a-z0-9][a-z0-9-]{0,39}$/.test(revision))throw new Error('--revision requires a valid artifact revision')
 const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..'),directory=path.join(root,'apps/web/content/play-worksheets')
 const bundle=validatePlayBundle(JSON.parse(readFileSync(path.join(root,'scripts/kids/expansion/island-one.bundle.json'),'utf8')))
 const plans=JSON.parse(readFileSync(path.join(root,'scripts/kids/expansion/worksheet-plans.json'),'utf8')) as Record<string,PlayWorksheetPlan>
 if(Object.keys(plans).length!==bundle.units.length||Object.keys(plans).some(id=>!bundle.units.some(unit=>unit.id===id)))throw new Error('Worksheet plans must cover exactly the source units')
 const drafts=bundle.units.map(unit=>buildPlayWorksheetDraft(bundle,unit.id,plans[unit.id],revision))
 const files=drafts.flatMap(({entry,html})=>[[path.join(directory,`${entry.unitId}-${revision}.html`),html],[path.join(directory,`${entry.unitId}-${revision}.draft.json`),JSON.stringify(entry,null,2)+'\n']])
 const manifest={schemaVersion:1,status:'draft',bundle:{id:bundle.id,revision:bundle.revision,sha256:worksheetHash(bundle)},units:drafts.map(({entry})=>({unitId:entry.unitId,mode:entry.spec.mode,htmlSha256:entry.htmlSha256,specSha256:entry.specSha256,htmlPath:entry.htmlPath,pages:entry.pages})),reviewed:false,published:false}
 files.push([path.join(directory,`island-one-${revision}.draft.json`),JSON.stringify(manifest,null,2)+'\n'])
 // Check the entire batch before writing. A resumed run reuses identical bytes.
 for(const [file,content] of files)if(existsSync(file)&&readFileSync(file,'utf8')!==content)throw new Error(`Artifact exists with different bytes; use a new revision: ${path.basename(file)}`)
 mkdirSync(directory,{recursive:true})
 let created=0,reused=0
 for(const [file,content] of files){if(existsSync(file)){reused++;continue}writeFileSync(file,content,{flag:'wx'});created++}
 console.log(JSON.stringify({status:'draft',units:drafts.length,pages:drafts.length*2,created,reused,reviewed:false,published:false}))
 process.exit(0)
}
if(args[0]==='verify'){
 const at=args.indexOf('--entry');if(at<0||!args[at+1])throw new Error('--entry <reviewed.json> is required')
 const entry=validatePlayWorksheetEntry(JSON.parse(readFileSync(path.resolve(args[at+1]),'utf8')))
 const directory=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../../apps/web/content/play-worksheets')
 validatePlayWorksheetHtml(entry,readFileSync(path.join(directory,path.basename(entry.htmlPath)),'utf8'))
 console.log(JSON.stringify({status:'reviewed-local',unitId:entry.unitId,htmlSha256:entry.htmlSha256,pages:entry.pages,published:false}))
 process.exit(0)
}
if(args[0]!=='preview')throw new Error('Usage: tsx scripts/textbook/play-worksheet.mts preview --unit sky-things [--revision r1]')
const option=(key:string,fallback:string)=>{const at=args.indexOf(`--${key}`);return at<0?fallback:args[at+1]}
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..'),unitId=option('unit','sky-things'),revision=option('revision','r1')
const bundle=JSON.parse(readFileSync(path.join(root,'scripts/kids/expansion/island-one.bundle.json'),'utf8'))
const unit=bundle.units.find((unit:{id:string})=>unit.id===unitId),quiz=unit&&bundle.quizzes.find((quiz:{id:string})=>quiz.id===unit.quizId)
if(!unit||!quiz||unitId!=='sky-things')throw new Error('This representative native template supports sky-things only')
const spec:PlayWorksheetSpec={schemaVersion:1,unitId,unitRevision:playWorksheetUnitRevision(unit,bundle.courses,quiz),artifactRevision:revision,title:'하늘 친구와 손으로 놀아요',vLevel:0,words:['sun','moon','star'],traceWords:['sun','moon'],matchWords:['star','sun','moon']}
const html=renderPlayWorksheetDocument(spec),directory=path.join(root,'apps/web/content/play-worksheets'),file=path.join(directory,`${unitId}-${revision}.html`)
const entry={unitId,unitRevision:spec.unitRevision,artifactRevision:revision,specSha256:worksheetHash(spec),htmlSha256:worksheetHash(html),pages:2,htmlPath:`/worksheets/everyen-play/${unitId}-${revision}.html`,parentGuide:PLAY_WORKSHEET_PARENT_GUIDE,spec,review:null}
mkdirSync(directory,{recursive:true})
for(const [filePath,content] of [[file,html],[file.replace(/\.html$/,'.draft.json'),JSON.stringify(entry,null,2)+'\n']]){
 if(existsSync(filePath)){if(readFileSync(filePath,'utf8')!==content)throw new Error('Artifact exists with different bytes; use a new revision');continue}
 writeFileSync(filePath,content,{flag:'wx'})
}
console.log(JSON.stringify({status:'draft',unitId,htmlPath:entry.htmlPath,htmlSha256:entry.htmlSha256,pages:2,reviewed:false,published:false}))

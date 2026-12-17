/** Render private, previously accepted administrator previews in an isolated browser.
 * node scripts/textbook/full-print.cjs <receipt folder> <new output folder> [kind ...]
 * This technical check neither signs reviews nor authorizes publication.
 */
'use strict'
const fs=require('node:fs')
const path=require('node:path')
const {createHash}=require('node:crypto')
const assert=require('node:assert/strict')
const req=require('node:module').createRequire(path.resolve(__dirname,'../../apps/web/package.json'))
const {chromium}=req('@playwright/test')
const sha=data=>createHash('sha256').update(data).digest('hex')
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'))
const [input,destination,...args]=process.argv.slice(2)
const kinds=args.length?args.map(Number):Array.from({length:44},(_,i)=>i+1)
function load(k){
 const preview=read(path.join(input,'preview-'+k+'.json'))
 const stamp=read(path.join(input,'proof-'+k+'.json'))
 const {id,digest,media,files,fileHashes,edition,profile,report,proof}=preview
 assert.equal(k,profile.id)
 assert.equal(k,report.id)
 assert.equal(preview.status,'pass')
 assert.equal(preview.holds.length,0)
 assert.equal(report.blockers.length,0)
 assert.equal(media.missing,0)
 assert.equal(preview.scope.publication,false)
 assert.equal(stamp.scope.claimAuthorized,false)
 assert.equal(stamp.status,'pass')
 assert.equal(stamp.proof,proof)
 assert.equal(stamp.digest,edition)
 const names=k===37?['student','teacher']:['student','teacher','a','b']
 assert.deepEqual(Object.keys(files),names)
 const hashes=Object.fromEntries(names.map(role=>[role,sha(files[role])]))
 assert.deepEqual(hashes,fileHashes)
 assert.equal(sha(JSON.stringify(['full/print-2',digest,media.hash,hashes])),edition)
 return {k,id,edition,files,hashes,digest,units:preview.units}
}
async function render(page,book,role,out){
 const {k,files,units,hashes,edition,digest}=book
 const html=files[role]
 const base=String(k).padStart(2,'0')+'-'+role
 await page.setContent(html,{waitUntil:'domcontentloaded'})
 const fieldsPerActivity=role==='teacher'?0:(k===13||k===15)?2:k===16?3:1
 const metrics=await page.evaluate(async count=>{
  await document.fonts.ready
  const all=selector=>Array.from(document.querySelectorAll(selector))
  const articles=all('article')
  return {incorrectFields:articles.filter(a=>a.querySelectorAll('textarea').length!==count).length,articles:articles.length,unitCount:all('section[id]').length,
   teachers:all('article aside').length,lines:all('textarea').length,
   anchors:all('nav a').filter(a=>!document.getElementById(a.hash.slice(1))).length,
   wide:all('article,td,aside,h2,h3,nav,header').filter(a=>a.scrollWidth>a.clientWidth+1).length,
   oversize:articles.flatMap((a,i)=>a.offsetHeight>996?[i+1]:[]),
   sources:all('[src]').filter(a=>!a.getAttribute('src').startsWith('data:audio/mpeg;base64,')).length}
 },fieldsPerActivity)
 const expected=units.reduce((n,u)=>n+(role==='teacher'||k===37?u.steps.length+2:role==='student'?u.steps.length:1),0)
 assert.equal(metrics.unitCount,units.length,base)
 assert.equal(metrics.articles,expected,base)
 assert.equal(metrics.teachers,role==='teacher'?expected:0,base)
 assert.equal(metrics.lines,expected*fieldsPerActivity,base)
 assert.equal(metrics.incorrectFields,0,base)
 assert.equal(metrics.anchors+metrics.wide+metrics.sources,0,base)
 const pdf=await page.pdf({preferCSSPageSize:true,printBackground:true,tagged:true,timeout:180000})
 fs.writeFileSync(path.join(out,base+'.pdf'),pdf,{flag:'wx'})
 return {k,role,id:book.id,digest,edition,html:hashes[role],pdf:sha(pdf),...metrics}
}
async function main(){
 assert(input&&destination&&kinds.every(k=>Number.isInteger(k)&&k>=1&&k<=44))
 assert.equal(new Set(kinds).size,kinds.length)
 fs.mkdirSync(destination)
 const browser=await chromium.launch()
 try{
  const page=await browser.newPage({javaScriptEnabled:false,viewport:{width:673,height:998},offline:true})
  await page.route('**/*',route=>route.abort())
  await page.emulateMedia({media:'print'})
  const manifest=[]
  for(const k of kinds){
   const book=load(k)
   for(const role of Object.keys(book.files))manifest.push(await render(page,book,role,destination))
   console.log(k,manifest.length)
  }
  fs.writeFileSync(path.join(destination,'manifest.json'),JSON.stringify({publication:false,files:manifest},null,2),{flag:'wx'})
  if(manifest.some(x=>x.oversize.length))throw Error('Oversize articles require manual layout inspection')
 }finally{await browser.close()}
}
main().catch(e=>{console.error(e.message.slice(0,200));process.exitCode=1})

const req=require('node:module').createRequire(require('node:path').resolve(__dirname,'../../apps/web/package.json'))
const {chromium}=req('@playwright/test'),fs=require('node:fs'),assert=require('node:assert/strict')
// Exercise real local print fields, never production or student records.
// Arguments: approved receipt directory for 19, receipt directory for 37, fresh output directory.
const [lesson,exam,out]=process.argv.slice(2)
assert(lesson&&exam&&out)
fs.mkdirSync(out)
;(async()=>{
 const browser=await chromium.launch()
 try{
 const page=await browser.newPage({javaScriptEnabled:false,offline:true})
 await page.emulateMedia({media:'print'})
 for (const [k,mode] of [[19,'student'],[19,'a'],[19,'b'],[19,'teacher'],[37,'student']]){
 const f=JSON.parse(fs.readFileSync((k===37?exam:lesson)+'/preview-'+k+'.json')).files[mode]
 await page.setContent(f,{waitUntil:'domcontentloaded'})
 const check=page.locator('input[type=checkbox]')
 if(!['a','b'].includes(mode)&&k!==37){
  await check.first().check()
  assert(await check.first().isChecked())
 }
 if(mode==='teacher')continue
 const field=page.locator('textarea').first()
 await field.fill('답안 시작 '+('연습 문장을 읽고 타당한 근거를 두 개씩 적습니다. '.repeat(18))+' ANSWEREND'+k+mode)
 const ok=await field.evaluate(e=>e.scrollHeight<=e.clientHeight+1)
 assert(ok)
 await page.pdf({path:out+'/long-'+k+mode+'.pdf',preferCSSPageSize:true,printBackground:true})
 console.log('response',k,mode,ok)
 }
 }finally{await browser.close()}
})().catch(e=>{console.log(e.message);process.exitCode=1})

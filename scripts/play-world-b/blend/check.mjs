// scripts/play-world-b/blend/check.mjs
import assert from 'node:assert/strict'
import {build} from 'esbuild'
import {chromium} from 'playwright'
import {createHash} from 'node:crypto'
import {readFileSync,writeFileSync,unlinkSync,mkdirSync} from 'node:fs'
import {fileURLToPath,pathToFileURL} from 'node:url'
process.chdir(fileURLToPath(new URL('../../../',import.meta.url)))
const out='output/play-world-b/blend'
mkdirSync(out,{recursive:true})
const bundle=await build({entryPoints:['scripts/play-world-b/blend/display.tsx'],bundle:true,write:false,
  outdir:out,jsx:'automatic',tsconfig:'apps/web/tsconfig.json',define:{'process.env.NODE_ENV':'"production"'}})
const content=ext=>bundle.outputFiles.find(f=>f.path.endsWith(ext)).text
const art={}
for(const [key,src] of Object.entries({wood:'papercut/stage-stump-island1',leaves:'papercut/home1-front',
  squirrel:'papercut/friends/squirrel-atlas'}))
  art[key]='data:image/webp;base64,'+readFileSync('apps/web/public/kids/'+src+'.webp').toString('base64')
const file=out+'/meaning.html'
const hash=path=>console.log(path,createHash('sha256').update(readFileSync(path)).digest('hex'))
writeFileSync(file,'<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Reading practice · Local test</title><style>'+
  content('.css')+'</style><body><div id="root"></div><script>window.ART='+JSON.stringify(art)+';</script><script>'+
  content('.js').replaceAll('</script','<\\/script')+'</script></body></html>')
hash(file)
if(process.argv.includes('--build-only')) process.exit(0)
const lock='D:/workspace/.play-browser.lock'
const owner=JSON.stringify({owner:'play-world-b',pid:process.pid})
writeFileSync(lock,owner,{flag:'wx'})
let browser
try {
  browser=await chromium.launch({channel:'chrome',headless:true})
  for(const [width,height,reducedMotion] of [[1180,820,'no-preference'],[1024,768,'reduce']]){
    const page=await browser.newPage({viewport:{width,height},hasTouch:true,reducedMotion})
    page.setDefaultTimeout(8000)
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    const button=name=>page.getByRole('button',{name,exact:true})
    const go=async word=>{
      await page.goto(pathToFileURL(file).href+'?case='+word)
      await page.waitForSelector('html[data-ready=yes]')
      assert.equal(await page.locator('strong').textContent(),word)
    }
    const capture=async name=>{
      const path=out+'/'+width+'-'+name+'.png'
      await page.screenshot({path})
      hash(path)
    }
    await go('sing')
    await page.waitForTimeout(400)
    await capture('start')
    const sizes=await page.locator('button').evaluateAll(bs=>bs.map(b=>[b.offsetWidth,b.offsetHeight]))
    assert.ok(sizes.every(pair=>Math.min(...pair)>=64))
    assert.deepEqual(sizes[2],sizes[3])
    for(let i=0;i<2;i++){
      await button('Jewellery').tap()
      assert.equal(await page.locator('footer span').textContent(),'ring')
      await button('Try again').click()
    }
    await button('Hint').click()
    assert.ok(await page.locator('.hint .sing').count())
    await button('Voice').focus()
    await page.keyboard.press('Enter')
    if(reducedMotion==='reduce') assert.equal(await page.evaluate(()=>document.getAnimations().filter(a=>a.animationName).length),0)
    await button('Again').waitFor()
    await capture('sing')
    await button('Book').tap()
    await page.getByText('Book',{exact:true}).waitFor()
    await button('Open test again').click()
    await page.waitForSelector('html[data-ready=yes]')
    assert.equal(await page.locator('footer span,.hint').count(),0)
    await go('ring')
    await button('Jewellery').dragTo(page.locator('header'),{targetPosition:{x:8,y:8}})
    assert.equal(await page.locator('footer span').count(),0)
    await button('Jewellery').dragTo(page.locator('.sign'))
    await button('Again').waitFor()
    await capture('ring')
    await button('Again').focus()
    await page.keyboard.press('Escape')
    assert.equal(await page.locator('main p').textContent(),'Home')
    assert.deepEqual(errors,[])
    await page.close()
  }
} finally {
  try {await browser?.close()} finally {if(readFileSync(lock,'utf8')===owner) unlinkSync(lock)}
}

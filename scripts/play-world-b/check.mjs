// scripts/play-world-b/check.mjs
import { build } from 'esbuild'
import { chromium } from 'playwright'
import { readFileSync, writeFileSync, unlinkSync, mkdirSync } from 'node:fs'
import { strict as assert } from 'node:assert'
import { fileURLToPath, pathToFileURL } from 'node:url'
process.chdir(fileURLToPath(new URL('../../', import.meta.url)))
const bundle = await build({ entryPoints:['scripts/play-world-b/preview.tsx'], bundle:true, write:false,
  outdir:'output/play-world-b', jsx:'automatic', tsconfig:'apps/web/tsconfig.json',
  define:{ 'process.env.NODE_ENV':'"development"' },
  plugins:[{ name:'public', setup(b) { b.onResolve({filter:/^\/kids\//}, a => ({path:a.path,external:true})) } }] })
const lock = 'D:/workspace/.play-browser.lock'
const owner = JSON.stringify({ owner:'play-world-b', pid:process.pid })
const out = 'output/play-world-b'
mkdirSync(out, {recursive:true})
const files = ['stage/paper','stage/stage-atlas','castle/castle-bg','castle/castle-atlas',
  'friends/hedgehog-atlas','friends/penguin-atlas','symbol/station-atlas','machine/machine-atlas','machine/machine-bg']
const art = Object.fromEntries(files.map(key => {
  const path='/kids/papercut/'+key+'.webp'
  return [path,'data:image/webp;base64,'+readFileSync('apps/web/public'+path).toString('base64')]
}))
const css = bundle.outputFiles.find(f=>f.path.endsWith('.css')).text.replaceAll('/kids/papercut/stage/paper.webp',art['/kids/papercut/stage/paper.webp'])
const js = bundle.outputFiles.find(f=>f.path.endsWith('.js')).text.replaceAll('</script','<\\/script')
const file=out+'/workshop.html'
writeFileSync(file,`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>EveryEN Play · Reading workshop</title><style>body{margin:0;background:#583434;color:#fff2ce}
main{width:100vw;height:100vh}nav{display:grid;justify-content:center;align-content:center;height:100%;gap:24px;font:700 24px system-ui}
nav{background:linear-gradient(#3e252541,#271c38b5),url(${art['/kids/papercut/machine/machine-bg.webp']}) center/cover;text-shadow:0 3px 6px #3d1725}nav button{padding:20px;border:4px solid #9b552d;box-shadow:0 6px #682e20,0 15px 12px #36182666;border-radius:24px;background:#ffe6b5;color:#4b2633;font:inherit;cursor:pointer}nav button:focus-visible{outline:6px solid white}
${css}</style><body><script>window.workshopArt=${JSON.stringify(art)};</script><script>${js}</script></body></html>`)
const url=pathToFileURL(file).href+'?test'
if (process.argv.includes('--build-only')) process.exit(0)
writeFileSync(lock,owner,{flag:'wx'})
let browser
try {
  browser = await chromium.launch({headless:true,channel:'chrome'})
  for (const [width,height,reduced] of [[1180,820,false],[1024,768,true],[1194,834,false]]) {
    const page = await browser.newPage({viewport:{width,height}, reducedMotion:reduced?'reduce':'no-preference',hasTouch:true})
    const errors = []
    page.on('pageerror', e=> { errors.push(e.message); console.error(e.message) })
    page.on('console', msg=> { if(msg.type()==='error') console.error(msg.text()) })
    if (width===1024) {
      await page.goto(pathToFileURL(file).href)
      await page.getByRole('button',{name:'First & end'}).click()
      await page.waitForSelector('.wb-piece[aria-disabled=false]')
    }
    await page.goto(url)
    page.setDefaultTimeout(15000)
    const btn = name => page.getByRole('button',{name,exact:true})
    const snap = name=>page.screenshot({path:out+'/'+width+'-'+name+'.png'})
    await page.waitForSelector('.wb-piece[aria-disabled=false]')
    async function checkControls() {
      const rects = await page.locator('.wb-piece').evaluateAll(nodes=>nodes.map(node=>{
        const box=node.getBoundingClientRect()
        return [box.x,box.y,box.width,box.height,node.scrollWidth-node.clientWidth]
      }))
      assert.ok(rects.length>=2)
      for (const [x,y,w,h,over] of rects) {
        assert.ok(w>=64 && h>=64 && x>=0 && x+w<=width && y+h<=height && over<=1)
        assert.equal(w,rects[0][2])
      }
    }
    await checkControls()
    await snap('start')
    for(const part of ['the ball','is in','the box']) await btn(part).tap()
    await btn('Try again').click()
    const drag = await btn('the ball').boundingBox()
    await page.mouse.move(drag.x+40,drag.y+30)
    await page.mouse.down()
    await page.mouse.move(width/2,height/2,{steps:8})
    await page.mouse.up()
    await page.waitForSelector('.wb-piece[aria-disabled=false]')
    await btn('is on').press('Enter')
    await page.waitForSelector('.wb-piece[aria-disabled=false]')
    await btn('the box').tap()
    await page.waitForTimeout(reduced?150:1080)
    await snap('train')
    await btn('Next').click()
    await page.waitForSelector('.wb-piece[aria-disabled=false]')
    await checkControls()
    await snap('read')
    await btn('ball on the box').tap()
    await btn('Try again').click()
    if (reduced) {
      await btn('ball on the box').tap()
      await btn('Try again').click()
      await btn('Hint').click()
    }
    await btn('ball in the box').tap()
    await page.waitForTimeout(reduced?150:1110)
    await snap('inside')
    await btn('Next').click()
    await btn('Back').click()
    await btn('Sentence train').waitFor()
    for (const mode of ['single','chain']) {
      await page.goto(url+'#'+mode)
      await page.reload()
      await page.waitForSelector('.wb-piece[aria-disabled=false]')
      const path = mode==='single' ? ['white'] : ['green','brown','white']
      if (mode==='chain') {
        await checkControls()
        await snap('controls')
        for (const part of [...path].reverse()) await btn(part).tap()
        await btn('Try again').click()
      }
      for (const part of path) await btn(part).tap()
      await page.waitForSelector('.wb-rack button:not([disabled]):not(.wb-piece)')
      await snap(mode)
      await btn('Next').click()
    }
    assert.deepEqual(errors,[])
    console.log('verified',width,height,reduced)
    await page.close()
  }
} finally {
  await browser?.close()
  if(readFileSync(lock,'utf8')===owner) unlinkSync(lock)
}

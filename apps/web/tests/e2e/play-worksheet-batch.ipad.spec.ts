// apps/web/tests/e2e/play-worksheet-batch.ipad.spec.ts
// Local private drafts only. No Auth, API requests, DB writes or publication.
import { test, expect } from '@playwright/test'
import { readFileSync } from 'node:fs'
import path from 'node:path'
const directory=path.resolve(__dirname,'../../content/play-worksheets')
const manifest=JSON.parse(readFileSync(path.join(directory,'island-one-s1-r2.draft.json'),'utf8')) as {units:{unitId:string;htmlPath:string}[]}
test.use({trace:'off',video:'off',screenshot:'only-on-failure'})
test('all 30 drafts fit two A4 sheets and preserve readable tracing and drawing space',async({page,browserName},info)=>{
  test.setTimeout(90000)
  const network:string[]=[];await page.route('**/*',route=>{network.push(route.request().url());return route.abort()})
  await page.emulateMedia({media:'print'})
  for(const unit of manifest.units){
    await page.setContent(readFileSync(path.join(directory,path.basename(unit.htmlPath)),'utf8'))
    await page.evaluate(()=>document.fonts.ready)
    const sheets=page.locator('.sheet');await expect(sheets).toHaveCount(2)
    const geometry=await sheets.evaluateAll(nodes=>nodes.map(node=>{
      const rect=node.getBoundingClientRect(),footer=node.querySelector('footer')!.getBoundingClientRect()
      return {width:rect.width,height:rect.height,overflowX:node.scrollWidth-node.clientWidth,overflowY:node.scrollHeight-node.clientHeight,
        overlaps:[...node.children].filter(child=>child.tagName!=='FOOTER').some(child=>child.getBoundingClientRect().bottom>footer.top-10),
        drawings:[...node.querySelectorAll('.drawing-area')].map(child=>child.getBoundingClientRect().height),
        traces:[...node.querySelectorAll('.trace-line svg text')].map(child=>{const box=(child as SVGGraphicsElement).getBBox();return {x:box.x,right:box.x+box.width}})}
    }))
    for(const sheet of geometry){expect(sheet.width,unit.unitId).toBeCloseTo(793.7,0);expect(sheet.height,unit.unitId).toBeCloseTo(1122.5,0);expect(sheet.overflowX,unit.unitId).toBeLessThanOrEqual(1);expect(sheet.overflowY,unit.unitId).toBeLessThanOrEqual(1);expect(sheet.overlaps,unit.unitId).toBe(false);for(const height of sheet.drawings)expect(height).toBeGreaterThanOrEqual(140);for(const trace of sheet.traces){expect(trace.x).toBeGreaterThanOrEqual(0);expect(trace.right,unit.unitId).toBeLessThanOrEqual(650)}}
    if(browserName==='chromium')await page.pdf({path:info.outputPath(`${unit.unitId}.pdf`),preferCSSPageSize:true,printBackground:true})
    if(['my-room','colors','my-family','warm-cold','together-review'].includes(unit.unitId))for(let index=0;index<2;index++)await sheets.nth(index).screenshot({path:info.outputPath(`${unit.unitId}-${index+1}.png`)})
  }
  expect(network).toEqual([])
})

// scripts/play-world/bake/perf.mjs
// One scene per browser context. No JPEG readback in the frame timing window.
import fs from 'node:fs'
import path from 'node:path'
export async function measure(browser, base, out, bundle, reduced) {
  const cases = [
    ['home','place','s=home&lv=5'],
    ['lesson','lesson',''],
    ['story','story','id=i1-open&h=pip'],
    ['cabin','cabin','g=1'],
  ]
  if (reduced) cases.push(
    ['book','book','m=open&f=pip'], ['book2','book','m=open&grown=1&f=pip'],
    ['friend','place','s=friend&f=tug'], ['growth','place','s=grow&g=1&done=3'],
    ['before','place','s=before&i=2'], ['after','place','s=after&i=2'],
    ['sail','place','s=sail&i=6'], ['diary','place','s=diary&i=6'],
    ['habit','place','s=home&p=friends&lv=3'],
    ...['tap','drag','say','trace','turn','pair'].map(w=>['how-'+w,'place','s=how&w='+w]),
    ['answer','lesson','answers=1'], ['hum','story','id=i6-close&cut=3'],
    ['pick','place','s=meet'], ['grown','place','s=grow&g=2&done=5'],

  )
  const rows = []
  for (const [name,demo,query] of cases) {
    if (process.env.CASES && !process.env.CASES.split(',').includes(name)) continue
    await bundle(demo)
    const page = await browser.newPage({ viewport:{width:1024,height:640},reducedMotion:reduced?'reduce':'no-preference' })
    const cdp = await page.context().newCDPSession(page)
    await cdp.send('Emulation.setCPUThrottlingRate',{rate:6})
    try {
      await page.addInitScript(() => {
        window.delays = []
        if (PerformanceObserver.supportedEntryTypes.includes('longtask')) {
          new PerformanceObserver(list => {
            for (const e of list.getEntries()) window.delays.push([Math.round(e.startTime),Math.round(e.duration)])
          }).observe({type:'longtask',buffered:true})
        }
      })
      await page.goto(base+'?perf=1&'+query+(reduced?'&r=1':''),{timeout:120000})
      await page.waitForFunction('window.ready||window.err',null,{timeout:120000,polling:20})
      const row = await page.evaluate(async ({name,reduced})=>{
        if (window.err) throw Error(window.err)
        if (name==='habit') window.touch(440,435)
        const raf = () => new Promise(resolve=>requestAnimationFrame(resolve))
        performance.mark('firstTick')
        await window.go(name === 'answer' ? .7 : 1/60)
        performance.mark('firstRender')
        await raf()
        const first = performance.now()
        const resources = performance.getEntriesByType('resource').filter(r=>r.startTime<=first)
        const marks = Object.fromEntries(performance.getEntriesByType('mark').map(m=>[m.name,Math.round(m.startTime)]))
        const slowest = resources.sort((a,b)=>b.duration-a.duration).slice(0,4).map(r=>({file:new URL(r.name).pathname.split('/').pop(),ms:Math.round(r.duration),end:Math.round(r.responseEnd)}))
        const textures = new Set()
        const scan = c => {
          const src = c.texture?.source ?? c._texture?.source
          if (src) textures.add(src)
          if(c.children) for(const child of c.children) scan(child)
        }
        scan(window.app.stage)
        let count=0, t0=await raf(), t=t0
        if(!reduced) do {
          await window.go(1/60)
          t=await raf()
          count++
        } while(t-t0<4000)
        scan(window.app.stage)
        const sizes = [...textures].map(s=>(s.pixelWidth ?? s.width)*(s.pixelHeight ?? s.height)*4)
        return { name, marks, slowest, delays:window.delays.filter(([at])=>at<=first), requests:resources.length, firstMs:Math.round(first), frames:count, ms:Math.round(t-t0), fps:count?Number((count*1000/(t-t0)).toFixed(1)):null,
          textures:sizes.length, MiB:Number((sizes.reduce((a,b)=>a+b,0)/1048576).toFixed(2)) }
      },{name,reduced})
      rows.push(row)
      console.log(row.name,row.firstMs,row.fps,row.MiB)
      await page.screenshot({path:path.join(out,name+'.jpg'),quality:85})
      fs.writeFileSync(path.join(out,'results.json'),JSON.stringify(rows,null,2))
    } finally { await page.close() }
  }
}

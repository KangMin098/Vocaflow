// scripts/play-world-b/blend/app-check.mjs
import { build } from 'esbuild'
import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync, mkdirSync, unlinkSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { createHash } from 'node:crypto'
process.chdir(fileURLToPath(new URL('../../../', import.meta.url)))
const out = 'output/play-world-b/blend'
mkdirSync(out, { recursive: true })
const sha = (b) => createHash('sha256').update(b).digest('hex')
const lock = 'D:/workspace/.play-browser.lock',
  owner = JSON.stringify({ owner: 'play-world-b', pid: process.pid })
const bundle = async (mock) => {
  const result = await build({
    entryPoints: ['scripts/play-world-b/blend/fixture.tsx'],
    outdir: out,
    write: false,
    bundle: true,
    tsconfig: 'apps/web/tsconfig.json',
    jsx: 'automatic',
    define: { 'process.env.NODE_ENV': '"production"' },
    plugins: mock
      ? [
          {
            name: 'contract-only',
            setup(b) {
              b.onLoad({ filter: /blend-b[\\/]release\.ts$/ }, () => ({
                contents: `export const accepted=['i3-l11-u4-day-3','i3-l11-u6-day-4'].map((course,i)=>({course,
       revision:'1',activity:course+'-activity-'+(i+1),audio:{ring:{src:'/kids/media/test/ring.wav',sha256:'1'.repeat(64)},
       sing:{src:'/kids/media/test/sing.wav',sha256:'2'.repeat(64)}}}))`,
              }))
              b.onLoad({ filter: /blend-b[\\/]listen\.ts$/ }, () => ({
                contents: `export async function listen(file,signal){
       console.info('mock',file.src)
       await new Promise(r=>setTimeout(r,180))
       return !signal.aborted&&!location.search.includes('fail')
     }`,
              }))
            },
          },
        ]
      : [],
  })
  const text = (ext) => result.outputFiles.find((f) => f.path.endsWith(ext)).text
  return (
    '<!doctype html><html lang="en"><meta charset="utf-8"><style>body{margin:0}main button{position:absolute;border:3px solid red;background:white;box-shadow:0 1px black}main{width:100vw;height:100vh}' +
    text('.css') +
    '</style><body><main></main><script>' +
    text('.js').replaceAll('</script', '<\\/script') +
    '</script></body></html>'
  )
}
const production = await bundle(false),
  fixture = await bundle(true)
assert.ok(!production.includes('/kids/media/test/') && !production.includes('Reading practice'))
console.log('test bundle', sha(fixture))
for(let i=0; ;i++){
  try{
    writeFileSync(lock,owner,{flag:'wx'})
    break
  }catch(error){
    if(error.code!=='EEXIST'||i>=180)throw error
    await new Promise(resolve=>setTimeout(resolve,2000))
  }
}
let browser
try {
  browser = await chromium.launch({ headless: true, channel: 'chrome' })
  for (const [width, height, reducedMotion] of [
    [1180, 820, 'no-preference'],
    [1024, 768, 'reduce'],
  ]) {
    const page = await browser.newPage({ viewport: { width, height }, hasTouch: true, reducedMotion })
    page.setDefaultTimeout(25000)
    const errors = [],
      responses = [],
      requests = []
    let clip = ''
    page.on('pageerror', (e) => {
      errors.push(e.message)
      console.error(e.message)
    })
    page.on('console', (e) => {
      if (e.text().startsWith('mock ')) clip = e.text().split('/').at(-1).split('.')[0]
      if (e.text().startsWith('response ')) responses.push(JSON.parse(e.text().slice(9)))
    })
    await page.route('**/*', (r) => {
      const { pathname, search } = new URL(r.request().url())
      if (pathname === '/')
        return r.fulfill({ contentType: 'text/html', body: search.includes('production') ? production : fixture })
      requests.push(pathname)
      if (
        [
          '/kids/papercut/stage-stump-island1.webp',
          '/kids/papercut/home1-front.webp',
          '/kids/papercut/friends/squirrel-atlas.webp',
        ].includes(pathname)
      )
        return r.fulfill({ path: 'apps/web/public' + pathname, contentType: 'image/webp' })
      return r.abort()
    })
    const button = (name) => page.getByRole('button', { name, exact: true })
    const go = (flags) => page.goto('http://localhost/?' + (width === 1024 ? 'review&' : '') + flags)
    const ended = async (why) => assert.equal(await page.locator('output').textContent(), why)
    const shot = async (name) => {
      const path = out + '/app-' + width + '-' + name + '.png'
      console.log(path, sha(await page.screenshot({ path })))
    }
    await go('production')
    await ended('unavailable')
    assert.deepEqual(requests, [])
    await go('assessment')
    await ended('unavailable')
    assert.deepEqual(requests, [])
    await go('demo')
    await ended('unavailable')
    await go('wrong')
    await page.locator('.ring.engaged').waitFor()
    await shot('ring')
    await ended('retry-mill')
    await go('fail')
    await button('Listen').tap()
    await ended('unavailable')
    await go('cancel')
    await button('Listen').tap()
    await page.keyboard.press('Escape')
    await ended('skip')
    await page.waitForTimeout(250)
    assert.equal(responses.length, 0)
    await go('ok')
    await page.locator('.sing.engaged').waitFor()
    await page.waitForTimeout(180)
    await shot('result')
    await button('Listen').tap()
    await button('Listen again').waitFor()
    const goal = clip
    assert.ok(['ring', 'sing'].includes(goal))
    assert.equal(await page.locator('strong').count(), 0)
    assert.equal(await page.locator('.engaged,.bHelp').count(), 0)
    assert.ok(
      await page
        .locator('button')
        .evaluateAll((bs) => bs.every((b) => Math.min(b.offsetWidth, b.offsetHeight) >= 64))
    )
    assert.equal(await page.locator('.bChoice:focus').count(), 0)
    await shot('choose')
    await button('Listen again').tap()
    await button('Listen again').waitFor()
    assert.equal(clip, goal)
    const choice = (right) => button((goal === 'ring') === right ? 'Jewellery' : 'Animal at a microphone')
    await choice(true).dragTo(page.locator('.bWorld'), { targetPosition: { x: 15, y: 30 } })
    assert.equal(responses.length, 0)
    for (let i = 0; i < 2; i++) {
      await choice(false).tap()
      await button('Try again').waitFor()
      assert.notEqual(await page.locator('strong').textContent(), goal)
      await button('Try again').click()
      await button('Listen again').waitFor()
    }
    await button('Hint').click()
    assert.ok(await choice(true).evaluate((b) => b.classList.contains('bHelp')))
    if (width === 1180) await choice(true).dragTo(page.locator('.bDock'))
    else {
      await choice(true).focus()
      await page.keyboard.press('Enter')
    }
    await button('Done').waitFor()
    assert.equal(responses.length, 3)
    assert.ok(responses[0].firstTry && !responses[0].right && !responses[0].hinted && responses[0].replays === 1)
    assert.equal(responses[0].priorHelp, width === 1024)
    assert.ok(responses[2].right && responses[2].hinted && !responses[2].firstTry)
    await button('Done').click()
    await ended('done')
    assert.deepEqual(errors, [])
    await page.close()
  }
} finally {
  try {
    await browser?.close()
  } finally {
    if (readFileSync(lock, 'utf8') === owner) unlinkSync(lock)
  }
}

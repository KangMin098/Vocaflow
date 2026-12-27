// scripts/play-world-c/theatre-screen.mjs
// Permanent isolated component check. Fixture uses existing art only; no learner session.
import { build } from 'esbuild'
import { chromium } from 'playwright'
import { writeFileSync, readFileSync, unlinkSync, mkdirSync } from 'node:fs'
import assert from 'node:assert/strict'
const bundle = await build({
  stdin: {
    contents: `
  import {createRoot} from 'react-dom/client'
  import {ShadowTheatre} from './src/components/kids/papercut/motion/story-theatre/ShadowTheatre'
  const pages=['cat','dog','bird'].map((name,i)=>({image:'/kids/media/'+name+'.webp',imageAlt:name,keywords:[name]}))
  const book={id:'screen-fixture',revision:1,pages,retell:pages,patterns:[{frame:'I see ___.',slot:['a cat']}],allowedSentences:['I see a cat.']}
  createRoot(document.querySelector('main')).render(<ShadowTheatre book={book} island={6} source="today" readFinished={true} completed={{bookId:book.id,revision:1}}
    question={{sceneLines:book.allowedSentences,pageImage:pages[0].image,prompt:'What do you see?'}} priorExposure={false} reduced={innerWidth===1024} onExit={()=>document.body.dataset.exited='true'}/>)
`,
    loader: 'tsx',
    resolveDir: process.cwd() + '/apps/web',
  },
  write: false,
  jsx: 'automatic',
  bundle: true,
  tsconfig: 'apps/web/tsconfig.json',
  outdir: 'out',
  external: ['/kids/*'],
  define: { 'process.env.NODE_ENV': '"production"' },
})
const lock = 'D:/workspace/.play-browser.lock'
const owner = JSON.stringify({ owner: 'play-world-c-theatre', pid: process.pid })
writeFileSync(lock, owner, { flag: 'wx' })
let browser
try {
  browser = await chromium.launch({ channel: 'chrome', headless: true })
  const dir = 'art-src/game/story-c-next/theatre'
  mkdirSync(dir, { recursive: true })
  for (const [width, height] of [
    [1180, 820],
    [1024, 768],
  ]) {
    const page = await browser.newPage({
      viewport: { width, height },
      hasTouch: true,
      reducedMotion: width === 1024 ? 'reduce' : 'no-preference',
    })
    page.setDefaultTimeout(5000)
    await page.route('**/*', (route) => {
      const path = new URL(route.request().url()).pathname
      if (path === '/') return route.fulfill({ contentType: 'text/html', body: '<main></main>' })
      const i = ['cat', 'dog', 'bird'].findIndex((name) => path === '/kids/media/' + name + '.webp')
      if (i >= 0)
        return route.fulfill({
          path: 'apps/web/public/kids/papercut/story/unit-fit-animals/p' + (i + 1) + '.webp',
        })
      if (
        ['/kids/papercut/paper-grain.webp', '/kids/papercut/stage-book-island1.webp'].includes(path)
      )
        return route.fulfill({ path: 'apps/web/public' + path })
      return route.abort()
    })
    await page.goto('http://localhost/')
    await page.addStyleTag({
      content: bundle.outputFiles.find((f) => f.path.endsWith('.css')).text,
    })
    await page.addScriptTag({
      content: bundle.outputFiles.find((f) => f.path.endsWith('.js')).text,
    })
    const button = (name) => page.getByRole('button', { name, exact: true })
    const check = async (stage) => {
      await page.locator('[data-stage="' + stage + '"]').waitFor()
      await page.evaluate(() => Promise.all(Array.from(document.images, (img) => img.decode())))
      const fits = await page.evaluate(() =>
        Array.from(document.querySelectorAll('button')).every((b) => {
          const r = b.getBoundingClientRect()
          return (
            r.width >= 64 &&
            r.height >= 64 &&
            r.right <= innerWidth &&
            r.bottom <= innerHeight &&
            r.x >= 0 &&
            r.y >= 0
          )
        })
      )
      assert(fits, stage)
      await page.screenshot({
        path: dir + '/' + width + '-' + stage + '.png',
        animations: 'disabled',
      })
    }
    await check('order')
    await page.keyboard.press('Tab')
    assert.equal(await page.evaluate(() => document.activeElement.textContent), 'Skip')
    for (const name of ['cat', 'dog', 'bird', 'Play my story']) await button(name).tap()
    await check('show')
    for (const name of ['Next scene', 'Next scene', 'Tell it']) await button(name).tap()
    await button('Move picture').tap()
    await check('say')
    await button('Write it').tap()
    await check('write')
    for (const name of ['I', 'see', 'a', 'cat.', 'Keep my sentence']) await button(name).tap()
    await check('bookmark')
    await button('Done').tap()
    assert.equal(await page.locator('body').getAttribute('data-exited'), 'true')
    console.log(width, height, 'five stages, touch and exit OK')
    await page.close()
  }
} finally {
  try {
    await browser?.close()
  } finally {
    if (readFileSync(lock, 'utf8') === owner) unlinkSync(lock)
  }
}

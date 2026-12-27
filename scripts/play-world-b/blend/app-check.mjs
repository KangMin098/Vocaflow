// scripts/play-world-b/blend/app-check.mjs
import './preview.mjs'
import { checkRecording } from './recording.mjs'
import { lessons } from './scope.mjs'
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
const mockLessons = lessons
  .filter((p) => p.pattern !== 'split')
  .map((p) => ({
    course: p.id,
    revision: '1',
    activity: p.id + '-activity-' + p.slot,
    audio: Object.fromEntries(
      p.pair.map(({ word }, i) => [
        word,
        { src: '/kids/media/test/' + word + '.wav', sha256: String(i + 1).repeat(64) },
      ])
    ),
  }))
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
                contents: 'export const accepted=' + JSON.stringify(mockLessons),
              }))
              b.onLoad({ filter: /blend-b[\\/]listen\.ts$/ }, () => ({
                contents: `export async function listen(file,signal,report){
       const start=performance.now()
       console.info('mock',file.src)
       await new Promise(r=>setTimeout(r,180))
       const ok=!signal.aborted&&!new URLSearchParams(location.search).has('fail')
       report({start,end:performance.now(),outcome: ok?'ended':'failed'})
       return ok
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
for (let i = 0; ; i++) {
  try {
    writeFileSync(lock, owner, { flag: 'wx' })
    break
  } catch (error) {
    if (error.code !== 'EEXIST' || i >= 180) throw error
    await new Promise((resolve) => setTimeout(resolve, 2000))
  }
}
let browser
try {
  browser = await chromium.launch({ headless: true, channel: 'chrome' })
  const recording = process.argv.includes('--recording')
  if (recording) await checkRecording(browser)
  for (const [width, height, reducedMotion] of recording
    ? []
    : [
        [1180, 820, 'no-preference'],
        [1024, 768, 'reduce'],
      ]) {
    const page = await browser.newPage({ viewport: { width, height }, hasTouch: true, reducedMotion })
    page.setDefaultTimeout(25000)
    const errors = [],
      presentations = [],
      playbacks = [],
      responses = [],
      requests = []
    let clip = ''
    page.on('pageerror', (e) => {
      errors.push(e.message)
      console.error(e.message)
    })
    page.on('console', (e) => {
      if (e.text().startsWith('presentation ')) presentations.push(JSON.parse(e.text().slice(13)))
      if (e.text().startsWith('playback ')) playbacks.push(JSON.parse(e.text().slice(9)))
      if (e.text().startsWith('mock ')) clip = e.text().split('/').at(-1).split('.')[0]
      if (e.text().startsWith('response ')) responses.push(JSON.parse(e.text().slice(9)))
    })
    await page.route('**/*', (r) => {
      const { pathname, search } = new URL(r.request().url())
      if (search.includes('gallery'))
        return r.fulfill({ contentType: 'text/html', body: readFileSync(out + '/workshop.html', 'utf8') })
      if (pathname === '/')
        return r.fulfill({
          contentType: 'text/html',
          body: search.includes('production') ? production : fixture,
        })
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
    if (!process.argv.includes('--additional')) {
      await go('production')
      await ended('unavailable')
      assert.deepEqual(requests, [])
      await go('unknown')
      await ended('unavailable')
      assert.deepEqual(requests, [])
      await go('assessment')
      await ended('unavailable')
      assert.deepEqual(requests, [])
      await go('production&kitchen')
      await ended('unavailable')
      assert.deepEqual(requests, [])
      await go('demo')
      await ended('unavailable')
      await go('wrong')
      await page.locator('.ring.engaged').waitFor()
      const contacts = await page.locator('.ring.engaged').evaluate((el) => {
        const box = (name) => el.querySelector(name).getBoundingClientRect()
        const animations = el.getAnimations({ subtree: true })
        const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
        if (reduced && animations.some((a) => a.animationName === 'blendB-carriage')) return false
        for (const ms of [0, 132, 620, 964, 1108, 1228, 1320, 462]) {
          for (const a of animations) {
            a.pause()
            a.currentTime = ms
          }
          const rod = box('.liftRod'),
            socket = box('.liftSocket'),
            cushion = box('.cushion')
          if (
            rod.top > cushion.bottom ||
            rod.bottom < socket.top + socket.height / 2 ||
            (!reduced && ms === 462 && cushion.bottom >= socket.top)
          )
            return { ms, rod: rod.toJSON(), socket: socket.toJSON(), cushion: cushion.toJSON() }
        }
        return true
      })
      assert.equal(contacts, true)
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
      presentations.length = 0
      playbacks.length = 0
      await go('ok')
      await page.locator('.sing.engaged').waitFor()
      await page.waitForTimeout(width === 1180 ? 330 : 180)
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
      assert.equal(presentations.length, 4)
      assert.ok(presentations.every((e) => e.end > e.start))
      assert.deepEqual(
        playbacks.map((e) => e.replay),
        [false, true, false, false]
      )
      assert.ok(playbacks.every((e) => e.word === goal && e.outcome === 'ended' && e.end > e.start))
      assert.equal(responses.length, 3)
      assert.ok(
        responses[0].firstTry && !responses[0].right && !responses[0].hinted && responses[0].replays === 1
      )
      assert.equal(responses[0].priorHelp, width === 1024)
      assert.ok(responses[2].right && responses[2].hinted && !responses[2].firstTry)
      await button('Done').click()
      await ended('done')
      if (process.argv.includes('--stage')) {
        await page.goto('http://localhost/?gallery')
        for (let i = 0; i < 3; i++) await button('Next').tap()
        await button('try').tap()
        if (width === 1180) await page.waitForTimeout(780)
        await shot('pair-try')
        await button('Next').tap()
        await button('fail').tap()
        if (width === 1180) await page.waitForTimeout(1000)
        await shot('pair-fail')
        assert.deepEqual(errors, [])
        await page.close()
        continue
      }
      await go('kitchen&wrong')
      await page.locator('.book.engaged').waitFor()
      assert.deepEqual(await page.locator('strong span').allTextContents(), ['b', 'oo', 'k'])
      if (width === 1180) await page.waitForTimeout(740)
      await shot('book')
      await ended('retry-mill')
      await go('kitchen')
      await page.locator('.cook.engaged').waitFor()
      assert.deepEqual(await page.locator('strong span').allTextContents(), ['c', 'oo', 'k'])
      if (width === 1180) await page.waitForTimeout(630)
      await shot('cook')
      await button('Listen').tap()
      await button('Listen again').waitFor()
      assert.ok(['book', 'cook'].includes(clip))
      assert.equal(await page.locator('strong,.engaged,.bHelp').count(), 0)
      await shot('kitchen')
      const hit = button(clip === 'book' ? 'Turning pages' : 'Stirring soup')
      if (width === 1180) await hit.dragTo(page.locator('.bDock'))
      else await hit.tap()
      await button('Done').waitFor()
      assert.equal(responses.length, 4)
      assert.ok(responses[3].firstTry && responses[3].right && responses[3].practice)
      await button('Done').click()
      await ended('done')
    }
    for (const pair of lessons.filter(
      (p) => p.pattern !== 'split' && !['book', 'ring'].includes(p.pair[0].word)
    )) {
      const [from, to] = pair.pair
      await go('pair=' + pair.id)
      await page.locator('.' + to.word + '.engaged').waitFor()
      assert.deepEqual(await page.locator('strong span').allTextContents(), to.spans)
      await button('Listen').tap()
      await button('Listen again').waitFor()
      assert.equal(await page.locator('strong,.engaged,.bHelp').count(), 0)
      assert.ok([from.word, to.word].includes(clip))
      await page.locator('.bChoice:has(.' + clip + ')').tap()
      await button('Done').waitFor()
      assert.equal(responses.at(-1).goal, clip)
      assert.ok(responses.at(-1).right)
      await button('Done').click()
      await ended('done')
    }
    await page.goto('http://localhost/?gallery')
    for (const [a, b] of [
      ['book', 'cook'],
      ['ship', 'shop'],
      ['pick', 'sick'],
      ['try', 'dry'],
      ['tail', 'fail'],
      ['park', 'dark'],
    ]) {
      await button(a).tap()
      assert.equal(await page.locator('strong').textContent(), a)
      if (width === 1180) await page.waitForTimeout(740)
      await shot('pair-' + a)
      await button(b).tap()
      assert.equal(await page.locator('strong').textContent(), b)
      if (width === 1180) await page.waitForTimeout(900)
      await shot('pair-' + b)
      await button('Next').tap()
      assert.equal(await page.locator('.engaged').count(), 0)
    }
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

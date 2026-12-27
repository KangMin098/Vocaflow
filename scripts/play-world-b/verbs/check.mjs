// scripts/play-world-b/verbs/check.mjs
import './build.mjs'
import { chromium } from 'playwright'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { writeFileSync, unlinkSync, readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
const lock = 'D:/workspace/.play-browser.lock',
  owner = JSON.stringify({ owner: 'play-world-b', pid: process.pid })
for (let i = 0; ; i++) {
  try {
    writeFileSync(lock, owner, { flag: 'wx' })
    break
  } catch (e) {
    if (e.code !== 'EEXIST' || i >= 580) throw e
    await new Promise((r) => setTimeout(r, 2000))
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
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    page.on('request', (r) => {
      if (r.url().startsWith('http')) errors.push(r.url())
    })
    await page.addInitScript(() => {
      window.answers = []
      document.addEventListener('practice', (e) => window.answers.push(e.detail))
    })
    await page.goto(pathToFileURL(resolve('output/play-world-b/verbs/birds.html')).href)
    const ready = () => page.waitForSelector('.bay[aria-disabled=false]')
    await ready()
    const shot = (name) =>
      page.screenshot({ path: 'output/play-world-b/verbs/' + width + '-' + name + '.png' })
    await shot('choose')
    await page.keyboard.press('Tab')
    await page.locator('output').click()
    await shot('rest')
    assert.ok(
      await page
        .locator('button:visible')
        .evaluateAll((bs) => bs.every((b) => b.clientHeight >= 44 && b.clientWidth >= 44))
    )
    const choices = page.locator('.bay')
    const target = async () =>
      page.evaluate(() => {
        const actions = [...document.querySelectorAll('.bay svg')].map((el) => {
          const crate = +el.querySelector('use[href="#cargo"]').getAttribute('x')
          const x = +el
            .querySelector('use[href="#wheel"]')
            .parentNode.getAttribute('transform')
            .split('(')[1]
            .split(' ')[0]
          return crate > 202 ? 'push' : x < 100 ? 'turn' : 'stop'
        })
        return actions.indexOf(document.querySelector('h1').textContent)
      })
    const correct = await target()
    assert.ok(correct >= 0)
    await page.locator('#again').tap()
    await ready()
    assert.equal(await target(), correct)
    for (let i = 0; i < 2; i++) {
      const index = await target()
      assert.ok(index >= 0)
      await choices.nth((index + 1) % 3).tap()
      await page.locator('#next').click()
      await ready()
    }
    await page.locator('#help').tap()
    const index = await target()
    assert.equal(await page.locator('.guide').count(), 1)
    await shot('help')
    if (width === 1180) await choices.nth(index).dragTo(page.locator('h1'))
    else {
      await choices.nth(index).focus()
      await page.keyboard.press('Enter')
    }
    await page.locator('#next').waitFor()
    const rows = await page.evaluate(() => window.answers)
    assert.deepEqual(
      rows.map((r) => r.right),
      [false, false, true]
    )
    assert.ok(
      rows[0].first &&
        !rows[0].independent &&
        rows[0].replays === 1 &&
        rows[2].assisted &&
        rows.every((r) => !r.heardFull)
    )
    await page.locator('#next').click()
    await page.keyboard.press('Escape')
    await page.locator('#start').tap()
    await ready()
    await choices.nth(await target()).tap()
    await page.locator('#next').waitFor()
    assert.equal(await page.evaluate(() => window.answers.at(-1).first), true)
    await shot('success')
    assert.deepEqual(errors, [])
    console.log(width, 'passed')
    await page.close()
  }
} finally {
  try {
    await browser?.close()
  } finally {
    if (readFileSync(lock, 'utf8') === owner) unlinkSync(lock)
  }
}

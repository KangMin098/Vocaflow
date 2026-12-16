// scripts/textbook/everyen-sample-qa.mjs
// Permanent local-file browser QA; no application login, DB or server mutation.
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { resolve, join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { createRequire } from 'node:module'

const requireWeb = createRequire(resolve('apps/web/package.json'))
const { chromium } = requireWeb('@playwright/test')
const base = resolve(process.argv[2] ?? '')
if (!process.argv[2]) throw new Error('usage: node scripts/textbook/everyen-sample-qa.mjs <generated-directory>')
const qa = join(base, 'browser-qa')
mkdirSync(qa) // fail on repeat to preserve previous observations
const content = JSON.parse(readFileSync(resolve('scripts/textbook/everyen-sample-content.json'), 'utf8'))
const browser = await chromium.launch({ headless: true })
const observations = []
try {
  for (const volume of content.volumes) {
    const page = await browser.newPage({ viewport: { width: 1280, height: 900 } })
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    await page.goto(pathToFileURL(join(base, volume.id, 'student.html')).href)
    assert.equal(await page.locator('section').count(), volume.activities.length)
    const evidence = page.locator('input[type=checkbox]').first()
    await evidence.focus()
    await page.keyboard.press('Space')
    assert.equal(await evidence.isChecked(), true)
    assert.notEqual(await evidence.locator('..').evaluate((e) => getComputedStyle(e).backgroundColor), 'rgba(0, 0, 0, 0)')
    const choice = page.locator('input[type=radio]').first()
    await choice.focus()
    await page.keyboard.press('Space')
    assert.equal(await choice.isChecked(), true)
    await page.screenshot({ path: join(qa, `${volume.id}-student-1280.png`), fullPage: true })
    await page.setViewportSize({ width: 390, height: 844 })
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)
    assert.equal(overflow, false, `${volume.id}: narrow overflow`)
    await page.goto(pathToFileURL(join(base, volume.id, 'teacher.html')).href)
    for (const a of volume.activities) assert.ok((await page.locator('body').innerText()).includes(`정답 ${a.answer}`))
    await page.setViewportSize({ width: 658, height: 986 })
    await page.emulateMedia({ media: 'print' })
    const heights = await page.locator('section').evaluateAll((els) => els.map((e) => Math.ceil(e.getBoundingClientRect().height)))
    assert.ok(heights.every((h) => h <= 986), `${volume.id}: activity taller than A4 printable area: ${heights}`)
    await page.screenshot({ path: join(qa, `${volume.id}-teacher-print.png`), fullPage: true })
    assert.deepEqual(errors, [])
    observations.push({ volume: volume.id, student_activities: volume.activities.length, keyboard_evidence_selection: true, keyboard_choice: true, narrow_overflow: overflow, teacher_keys_present: true, printable_activity_heights: heights, page_errors: errors })
    await page.close()
  }
  writeFileSync(join(qa, 'result.json'), `${JSON.stringify({ scope: 'local-file prototypes only; no live admin/auth/database or actual printer pagination', observations }, null, 2)}\n`, { flag: 'wx' })
  console.log(JSON.stringify({ volumes: observations.length, checks: 'passed', out: qa }))
} catch (error) {
  writeFileSync(join(qa, 'failed.json'), `${JSON.stringify({ error: String(error), completed: observations }, null, 2)}\n`, { flag: 'wx' })
  throw error
} finally {
  await browser.close()
}

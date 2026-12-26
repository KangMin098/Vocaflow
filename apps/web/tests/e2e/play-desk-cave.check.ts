// apps/web/tests/e2e/play-desk-cave.check.ts
/* eslint-disable @typescript-eslint/no-explicit-any -- Read-only browser matrix of real activity controllers. */
// From apps/web: node --experimental-strip-types tests/e2e/play-desk-cave.check.ts
import { createRequire } from 'node:module'
import { readFileSync, existsSync, mkdirSync, writeFileSync, openSync, closeSync, unlinkSync } from 'node:fs'
import path from 'node:path'
const web = path.resolve(import.meta.dirname, '../..'), root = path.resolve(web, '../..')
const req = createRequire(path.join(web, 'package.json')), { chromium } = req('@playwright/test')
const { build } = req(req.resolve('esbuild', { paths: [path.join(root, 'node_modules/.pnpm/node_modules')] }))
const data = JSON.parse(readFileSync(path.join(root, 'scripts/kids/phonics-island/phonics-island-release.bundle.json'), 'utf8'))
const sharp = req('sharp')
const selections: Record<string, any> = {}
for (const island of ['sound-island', 'letter-island', 'phonics-island']) {
  const units = new Set(data.islands.find((i: any) => i.id === island).levels.flatMap((l: any) => l.unitIds))
  for (const kind of ['trace', 'repeat', 'letter-tiles']) {
    for (const course of data.courses.filter((c: any) => units.has(c.unitId))) {
      const activity = course.activities.find((a: any) => a.kind === kind)
      if (!activity) continue
      const pic = activity.target?.picture
      if (pic) {
        const image = sharp(path.join(web, 'public', pic.src)), meta = await image.metadata()
        const width = Math.floor(meta.width / pic.columns), height = Math.floor(meta.height / pic.rows)
        const { data: pixels } = await image.extract({ left: width * pic.x, top: height * pic.y, width, height }).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
        if (!pixels.some((value: number, index: number) => index % 4 === 3 && value > 0)) continue
      }
      selections[island + '/' + kind] = { courseId: course.id, unitId: course.unitId, activity }; break
    }
  }
}
const shim = path.join(import.meta.dirname, 'fixtures/kids-curriculum-shims.tsx')
const forbidden = path.join(import.meta.dirname, 'fixtures/play-output-forbidden.ts')
const bundle = await build({ entryPoints: [path.join(import.meta.dirname, 'fixtures/play-desk-cave-entry.tsx')], outfile: 'stage.js', bundle: true, write: false, metafile: true, format: 'iife', jsx: 'automatic', external: ['/kids/*'], loader: { '.woff2': 'dataurl', '.woff': 'dataurl' }, alias: { '@/app/kids/_data/output-confirmation-actions': forbidden, '@': path.join(web, 'src'), 'next/image': shim, 'next/link': shim, 'next/navigation': shim, '@/lib/analytics/client': shim }, define: { 'process.env.NODE_ENV': '"development"', DESK_CAVE_ACTIVITIES: JSON.stringify(selections) }, logLevel: 'silent' })
if (Object.keys(bundle.metafile.inputs).some(file => file.replace(/\\/g, '/').endsWith('/server-only/index.js'))) throw Error('Server-only import in browser fixture')
const css = readFileSync(path.join(root, 'packages/design-tokens/src/tokens.css'), 'utf8') + ['kids.css', 'kids-tablet.css', 'play-motion.css'].map(f => readFileSync(path.join(web, 'src/components/kids', f), 'utf8')).join('\n') + bundle.outputFiles.filter((f: any) => f.path.endsWith('.css')).map((f: any) => f.text).join('\n')
const js = bundle.outputFiles.find((f: any) => f.path.endsWith('.js')).text
const html = `<html><head><style>html,body{margin:0;padding:0}*{box-sizing:border-box}${css}</style></head><body><div id="root"></div><script>window.process={env:{NODE_ENV:'development'}};</script><script>${js.replace(/<\/script/g, '<\\/script')}</script></body></html>`
const out = path.join(root, 'output/play-desk-cave/r32'), base = 'http://play-stage.localhost', lock = 'D:/workspace/.play-browser.lock'
mkdirSync(out, { recursive: true })
const fd = openSync(lock, 'wx'); writeFileSync(fd, JSON.stringify({ owner: 'play-desk-cave-r32', pid: process.pid })); closeSync(fd)
const failures: string[] = [], errors: string[] = [], missing: string[] = [], writes: string[] = [], results: any[] = []
let browser: any, page: any
try {
  browser = await chromium.launch({ channel: 'chrome', args: ['--mute-audio'] })
  const quick = process.argv.includes('--quick'), only = process.argv.find(a => a.startsWith('--case='))?.slice(7)
  for (const [w, h] of quick ? [[1180, 820]] : [[1180, 820], [1194, 834], [1024, 768]]) for (const reduced of quick ? [true] : [true, false]) {
    const cases = ['letter-island/letter-tiles', 'phonics-island/letter-tiles', 'letter-island/repeat', 'phonics-island/repeat', 'letter-island/trace', 'letter-island/letter-tiles/missing', 'phonics-island/letter-tiles/missing', 'letter-island/repeat/missing', 'phonics-island/repeat/missing', ...(w === 1024 && reduced ? ['sound-island/trace', 'sound-island/repeat', 'unknown/trace', 'unknown/repeat', 'letter-island/trace/off', 'letter-island/repeat/off'] : [])]
    for (const item of cases) {
      if (only && item !== only) continue
      const [island, kind, mode] = item.split('/'), name = `${w}x${h}-${reduced ? 'reduced' : 'normal'}-${item.replaceAll('/', '-')}`
      const context = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: true, reducedMotion: reduced ? 'reduce' : 'no-preference' })
      const variant = island === 'letter-island' ? 2 : island === 'phonics-island' ? 3 : 1
      const stem = kind === 'repeat' ? 'cave' : 'desk'
      await context.route('**/*', (route: any) => {
        const request = route.request(), url = new URL(request.url())
        if (request.method() !== 'GET') { writes.push(request.method() + ' ' + url.pathname); return route.abort() }
        if (url.origin !== base) return route.abort()
        if (url.pathname === '/__stage') return route.fulfill({ contentType: 'text/html', body: html })
        if (mode === 'missing' && url.pathname.endsWith(`/stage-${stem}-island${variant}.webp`)) return route.fulfill({ status: 404, body: '' })
        const file = path.resolve(web, 'public', '.' + decodeURIComponent(url.pathname))
        if (!file.startsWith(path.join(web, 'public') + path.sep) || !existsSync(file)) { missing.push(url.pathname); return route.fulfill({ status: 404, body: '' }) }
        const types: Record<string, string> = { '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.wav': 'audio/wav', '.mp3': 'audio/mpeg', '.m4a': 'audio/mp4' }
        return route.fulfill({ contentType: types[path.extname(file)] ?? 'application/octet-stream', body: readFileSync(file) })
      })
      page = await context.newPage(); page.on('pageerror', (e: any) => errors.push(name + ': ' + String(e)))
      await page.goto(`${base}/__stage?island=${island}&kind=${kind}&play_gameart=${mode === 'off' ? 'off' : 'on'}`)
      const expected = mode === 'off' ? null : `stage-${stem}-island${mode === 'missing' ? 1 : variant}`
      const ready = async (selector: string) => {
        await page.locator(selector).waitFor()
        if (expected) await page.waitForFunction(({ selector, key }: any) => document.querySelector(selector + ' [data-game-layer="' + key + '"]') !== null, { selector, key: expected })
        await page.waitForFunction(() => [...document.images].every(im => im.complete && im.naturalWidth > 0))
        await page.waitForTimeout(reduced ? 180 : 1000)
      }
      const checkHit = async (locator: any, label: string) => {
        const geometry = await locator.evaluate((el: HTMLElement) => { const b = el.getBoundingClientRect(), hit = document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2); return { x: b.x, y: b.y, w: b.width, h: b.height, hit: !!hit && el.contains(hit) } })
        if (geometry.w < 63.9 || geometry.h < 63.9 || geometry.x < 0 || geometry.y < 0 || geometry.x + geometry.w > w + 1 || geometry.y + geometry.h > h + 1 || !geometry.hit) failures.push(name + ': small/clipped/occluded ' + label)
        return geometry
      }
      await ready('.pc-invite')
      const start = page.getByRole('button', { name: '안내 듣고 활동 시작', exact: true })
      await checkHit(start, 'start'); await page.screenshot({ path: path.join(out, name + '-invite.png') }); await start.tap({ force: true })
      await ready(kind === 'letter-tiles' ? '.pc-tiles' : kind === 'trace' ? '.kids-trace-scene' : '.kids-repeat-scene')
      await page.waitForFunction(() => !document.querySelector('[data-pc-held="true"]'))
      const state = await page.evaluate(() => window.__deskCaveTest)
      await page.screenshot({ path: path.join(out, name + '-body.png') })
      if (kind === 'letter-tiles') {
        const activity = state.activity
        for (const tile of activity.tiles) await checkHit(page.getByRole('button', { name: `글자 ${tile.letter}`, exact: true }), tile.letter)
        const pressLetters = async (letters: string[]) => { for (const letter of letters) await page.getByRole('button', { name: `글자 ${letter}`, exact: true }).tap() }
        const letters = [...activity.target.word]
        const wrong = [...letters].reverse()
        if (wrong.join('') === letters.join('')) throw Error('Need non-palindrome authored target')
        await pressLetters(wrong)
        await pressLetters(letters)
        const next = page.getByRole('button', { name: '다음 활동', exact: true }); await checkHit(next, 'finish'); await next.tap()
        await page.waitForFunction(() => window.__deskCaveTest.attempts.length === 1)
        const attempt = await page.evaluate(() => window.__deskCaveTest.attempts[0])
        if (attempt.firstCorrect !== false || attempt.assisted !== false || JSON.stringify(attempt.firstResponse) !== JSON.stringify(wrong)) failures.push(name + ': changed first tile answer')
      } else if (kind === 'trace') {
        const pad = page.getByRole('application'); await checkHit(pad, 'trace-pad')
        // Genuine touch stroke through the controller, without changing its thresholds.
        const box = await pad.boundingBox(), cdp = await context.newCDPSession(page)
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: box.x + box.width * 0.5, y: box.y + box.height * 0.45 }] })
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: box.x + box.width * 0.55, y: box.y + box.height * 0.5 }] })
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await cdp.detach()
        await page.waitForFunction(() => document.querySelector('.kids-trace-pad')?.getAttribute('data-drawn') === 'true')
        // A CDP stroke followed by another session's touchscreen tap did not
        // emit click in this harness. Reset is verified by keyboard separately;
        // do not count that synthetic reset-tap as a passed touch check.
        const reset = page.getByRole('button', { name: '지우고 다시 그리기', exact: true }); await checkHit(reset, 'reset'); await reset.focus(); await page.keyboard.press('Enter')
        await page.waitForFunction(() => document.querySelector('.kids-trace-pad')?.getAttribute('data-drawn') === 'false')
        await pad.focus(); await page.keyboard.press('ArrowRight')
        const next = page.getByRole('button', { name: '다음 활동', exact: true }); await checkHit(next, 'finish'); await next.tap()
      } else {
        const model = page.getByRole('button', { name: /듣고 따라 말하기$/ }); await checkHit(model, 'model-replay'); await model.tap()
        const record = page.getByRole('button', { name: '내 목소리 녹음', exact: true }); await checkHit(record, 'record-control')
        // No microphone request or recording; exercise the real non-recording path.
        const next = page.getByRole('button', { name: '녹음 없이 소리 내어 말했어요', exact: true }); await checkHit(next, 'finish'); await next.tap()
      }
      await page.waitForFunction(() => window.__deskCaveTest.attempts.length === 1)
      const actual = await page.evaluate(() => window.__deskCaveTest)
      if (kind !== 'letter-tiles' && (actual.attempts[0].firstCorrect !== null || actual.attempts[0].assisted !== false)) failures.push(name + ': practice marked as correctness')
      results.push({ name, stage: expected, activity: actual })
      await context.close(); page = null
    }
  }
  if (errors.length || missing.length || writes.length) failures.push('Runtime errors, unexpected missing files or network writes')
  writeFileSync(path.join(out, 'results.json'), JSON.stringify({ fixtureOnly: true, selectedActivities: selections, noPhonicsTrace: !selections['phonics-island/trace'], results, failures, errors, missing, writes }, null, 2))
  console.log(JSON.stringify({ configurations: results.length, failures, errors: errors.length, missing: missing.length, writes: writes.length }))
  if (failures.length) process.exitCode = 1
} catch (error) {
  if (page) await page.screenshot({ path: path.join(out, 'failure.png') }).catch(() => {})
  writeFileSync(path.join(out, 'failure.json'), JSON.stringify({ error: String(error), results, failures, errors, missing, writes }, null, 2)); throw error
} finally {
  await browser?.close()
  if (existsSync(lock) && JSON.parse(readFileSync(lock, 'utf8')).pid === process.pid) unlinkSync(lock)
}

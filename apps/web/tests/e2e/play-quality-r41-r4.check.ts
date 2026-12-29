// apps/web/tests/e2e/play-quality-r41-r4.check.ts
/* eslint-disable @typescript-eslint/no-explicit-any -- Isolated real-controller quality acceptance fixture. */
import { createRequire } from 'node:module'
import { readFileSync, existsSync, mkdirSync, writeFileSync, openSync, closeSync, unlinkSync } from 'node:fs'
import path from 'node:path'
const web = path.resolve(import.meta.dirname, '../..'), root = path.resolve(web, '../..'), req = createRequire(path.join(web, 'package.json'))
const { chromium } = req('@playwright/test'), { build } = req(req.resolve('esbuild', { paths: [path.join(root, 'node_modules/.pnpm/node_modules')] }))
const read = (file: string) => JSON.parse(readFileSync(path.join(root, file), 'utf8'))
const factory = read('output/phonics-context/r35/current-factory.json').manifest
const plan = read('art-src/game/quality-r41/production-plan-r2.json'), selections: Record<string, any> = {}
for (const word of ['buy', 'come', 'hurry']) for (const course of factory.courses) {
  const index = course.activities.findIndex((activity: any) => activity.kind === 'letter-tiles' && activity.target.word === word)
  if (index >= 0) { selections[word] = { activity: course.activities[index], activities: course.activities, index, courseId: course.id, unitId: course.unitId }; break }
}
if (Object.keys(selections).length !== 3) throw Error('Exact authored 3/4/5-letter cases unavailable')
const shim = path.join(import.meta.dirname, 'fixtures/kids-curriculum-shims.tsx')
const bundle = await build({ absWorkingDir: root, entryPoints: [path.join(import.meta.dirname, 'fixtures/play-quality-r41-r2-entry.tsx')], outfile: 'quality.js', bundle: true, write: false, metafile: true, format: 'iife', jsx: 'automatic', external: ['/kids/*'], loader: { '.woff2': 'dataurl', '.woff': 'dataurl' }, alias: { '@/app/kids/_data/output-confirmation-actions': path.join(import.meta.dirname, 'fixtures/play-output-forbidden.ts'), '@': path.join(web, 'src'), 'next/image': shim, 'next/link': shim, 'next/navigation': shim, '@/lib/analytics/client': shim }, define: { 'process.env.NODE_ENV': '"development"', REUSE_ACTIVITIES: JSON.stringify(selections), REUSE_WORDS: '[]' }, logLevel: 'silent' })
if (Object.keys(bundle.metafile.inputs).some(file => file.replaceAll('\\', '/').endsWith('/server-only/index.js'))) throw Error('Server code in isolated preview')
const css = readFileSync(path.join(root, 'packages/design-tokens/src/tokens.css'), 'utf8') + ['kids.css', 'kids-tablet.css', 'play-motion.css'].map(file => readFileSync(path.join(web, 'src/components/kids', file), 'utf8')).join('\n') + bundle.outputFiles.filter((file: any) => file.path.endsWith('.css')).map((file: any) => file.text).join('\n')
const previewCss = readFileSync(path.join(root, 'art-src/game/quality-r41/preview-r4.css'), 'utf8'), js = bundle.outputFiles.find((file: any) => file.path.endsWith('.js')).text
const html = (quality: boolean) => `<html${quality ? ' data-quality-r41' : ''}><head><style>html,body{margin:0;padding:0}*{box-sizing:border-box}${css}${quality ? previewCss : ''}</style></head><body><div id="root"></div><script>window.process={env:{NODE_ENV:'development'}};</script><script>${js.replace(/<\/script/g, '<\\/script')}</script></body></html>`
const assets = new Map([...plan.items, plan.preserved_stage].map((item: any) => [item.id, item.candidates[1].path]))
const out = path.join(root, 'output/play-quality-r41/preview-r4'), origin = 'http://quality-r41.localhost', lock = 'D:/workspace/.play-browser.lock'
mkdirSync(out, { recursive: true })
const fd = openSync(lock, 'wx'); writeFileSync(fd, JSON.stringify({ owner: 'play-quality-r41', pid: process.pid })); closeSync(fd)
let browser: any
const results: any[] = [], failures: string[] = [], errors: string[] = [], missing: string[] = [], writes: string[] = []
try {
  browser = await chromium.launch({ channel: 'chrome', args: ['--mute-audio'] })
  for (const [width, height, reduced] of [[1180, 820, false], [1024, 768, true]] as const) {
    for (const quality of [false, true]) for (const [word, selection] of Object.entries(selections)) {
      if (!quality && word !== 'come') continue
      const context = await browser.newContext({ viewport: { width, height }, hasTouch: true, reducedMotion: reduced ? 'reduce' : 'no-preference' })
      await context.route('**/*', (route: any) => {
        const request = route.request(), url = new URL(request.url())
        if (request.method() !== 'GET') { writes.push(url.pathname); return route.abort() }
        if (url.origin !== origin) return route.abort()
        if (url.pathname === '/__quality') return route.fulfill({ contentType: 'text/html', body: html(quality) })
        let file = path.resolve(web, 'public', '.' + decodeURIComponent(url.pathname))
        if (quality && url.pathname === '/kids/papercut/stage-desk-island3.webp') file = path.join(root, assets.get('stage-desk-island3-quality-r41') as string)
        if (quality && url.pathname === '/__quality/tile.webp') file = path.join(root, assets.get('letter-tile-material-r41-r2') as string)
        if (quality && url.pathname === '/__quality/rail.webp') file = path.join(root, assets.get('progress-rail-material-r41') as string)
        if (!file.startsWith(root + path.sep) || !existsSync(file)) { missing.push(url.pathname); return route.fulfill({ status: 404, body: '' }) }
        const types: Record<string, string> = { '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.wav': 'audio/wav' }
        return route.fulfill({ contentType: types[path.extname(file)] ?? 'application/octet-stream', body: readFileSync(file) })
      })
      const page = await context.newPage()
      page.on('pageerror', (error: any) => errors.push(String(error)))
      const name = `${width}x${height}-${reduced ? 'reduced' : 'normal'}-${quality ? 'candidate' : 'baseline'}-${word}`
      async function settled() {
        await page.waitForFunction(() => [...document.images].every(image => image.complete && image.naturalWidth > 0))
        await page.evaluate(async () => {
          const animations = document.getAnimations().filter(animation => animation.playState === 'running' && animation.effect?.getComputedTiming().iterations !== Infinity)
          await Promise.race([Promise.all(animations.map(animation => animation.finished.catch(() => undefined))), new Promise((_, reject) => setTimeout(() => reject(Error('Finite preview animation did not settle')), 2000))])
        })
      }
      async function hit(control: any) {
        await control.click({ trial: true })
        const box = await control.evaluate((element: HTMLElement) => { const b = element.getBoundingClientRect(), point = document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2); return { x: b.x, y: b.y, width: b.width, height: b.height, visible: !!point && element.contains(point) } })
        if (box.width < 63.9 || box.height < 63.9 || box.x < 0 || box.y < 0 || box.x + box.width > width + 1 || box.y + box.height > height + 1 || !box.visible) failures.push(name + ': primary control clipped/small/occluded ' + JSON.stringify(box))
      }
      async function capture(state: string) {
        await settled()
        const picture = await page.locator('.pc-tiles-figure .kids-word-picture').evaluate((element: HTMLElement) => { const b = element.getBoundingClientRect(); return { x: b.x, y: b.y, width: b.width, height: b.height, src: element.style.backgroundImage } })
        if (quality && (picture.width < 200 || picture.height < 200)) failures.push(name + ': main illustration too small')
        if (quality) {
          const layout = await page.evaluate(() => {
            const box = (selector: string) => document.querySelector(selector)!.getBoundingClientRect();
            const prompt = box('.pc-tiles-prompt'), slots = box('.pc-tiles-slots'), pieces = box('.pc-tiles-pieces');
            const overlap = (a: DOMRect, b: DOMRect) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
            const actions = [...document.querySelectorAll('.pc-tiles-dock > button')].map(element => element.getBoundingClientRect());
            return { prompt_slot_gap: slots.top - prompt.bottom, slot_piece_gap: pieces.top - slots.bottom, action_overlap: actions.some(action => overlap(action, slots) || overlap(action, pieces)) };
          });
          if (layout.prompt_slot_gap < 20 || layout.slot_piece_gap < 20 || layout.action_overlap) failures.push(name + ': material controls crowded ' + JSON.stringify(layout));
        }
        const file = name + '-' + state + '.png'
        await page.screenshot({ path: path.join(out, file) })
        results.push({ name: name + '-' + state, file, quality_candidate: quality, word, state, picture, activity_id: selection.activity.id, course_id: selection.courseId, trace: await page.evaluate(() => window.__reuseTest) })
      }
      await page.goto(`${origin}/__quality?case=${word}&play_gameart=on`)
      const start = page.getByRole('button', { name: '안내 듣고 활동 시작', exact: true })
      await start.waitFor(); await settled(); await hit(start); await start.tap()
      await page.waitForFunction(() => !document.querySelector('[data-pc-held="true"]') && !document.querySelector('.pc-invite:not([data-pc-held])'))
      await settled()
      await capture('initial')
      if (!quality) { await context.close(); continue }
      const prompt = page.getByRole('button', { name: `${selection.activity.target.ko} 소리 듣기`, exact: true })
      await hit(prompt); await prompt.tap()
      const guide = page.getByRole('button', { name: '핍 안내 다시 듣기', exact: true }); await hit(guide)
      for (const tile of selection.activity.tiles) await hit(page.getByRole('button', { name: `글자 ${tile.letter}`, exact: true }).first())
      const pressLetter = async (letter: string) => { const button = page.getByRole('button', { name: `글자 ${letter}`, exact: true }).and(page.locator('button:not(:disabled)')).first(); await hit(button); await button.tap() }
      await pressLetter(word[0])
      const reset = page.getByRole('button', { name: '칸 비우기', exact: true }); await hit(reset); await reset.tap()
      if (await page.locator('.pc-tiles-slot[data-filled]').count()) failures.push(name + ': reset did not clear slots')
      const wrong = [...word.slice(1), word[0]]
      for (const letter of wrong) await pressLetter(letter)
      await page.waitForSelector('.pc-tiles[data-state="retry"]')
      if (await page.locator('.pc-guide[data-feedback="retry"][data-pip="shake"]').count() !== 1) failures.push(name + ': real guide retry pose missing')
      const retryRing = await page.locator('.pc-tiles-horn').evaluate((element: HTMLElement) => getComputedStyle(element, '::after').borderStyle)
      if (retryRing !== 'double') failures.push(name + ': persistent replay cue missing')
      await capture('retry')
      for (const letter of word) await pressLetter(letter)
      await page.waitForSelector('.pc-tiles[data-state="solved"]')
      await capture('solved')
      const actionRight = await page.locator('.pc-tiles-dock > button').evaluateAll((elements: HTMLElement[]) => Math.max(...elements.map(element => element.getBoundingClientRect().right)))
      const planeRight = width / 2 + 550 * Math.max(width / 1536, height / 1024) - 20
      if (actionRight > planeRight + .5) failures.push(name + ': completion control outside projected paper plane ' + actionRight + ' > ' + planeRight)
      const next = page.getByRole('button', { name: '다음 활동', exact: true }); await hit(next); await next.tap()
      await page.waitForFunction(() => window.__reuseTest.attempts.length === 1)
      const attempt = await page.evaluate(() => window.__reuseTest.attempts[0])
      if (attempt.activityId !== selection.activity.id || attempt.firstCorrect !== false || attempt.assisted || JSON.stringify(attempt.firstResponse) !== JSON.stringify(wrong)) failures.push(name + ': frozen first response changed')
      await context.close()
    }
  }
  if (errors.length || missing.length || writes.length) failures.push('Unexpected page error, missing file or attempted write')
} catch (error) { failures.push(String(error)) }
finally {
  await browser?.close()
  if (existsSync(lock) && JSON.parse(readFileSync(lock, 'utf8')).pid === process.pid) unlinkSync(lock)
  writeFileSync(path.join(out, 'results.json'), JSON.stringify({ scope: 'Real-controller local preview, candidate asset route overrides and CSS only; not production adoption or independent quality PASS', selections, plan, results, failures, errors, missing, writes, physical_pad_touch: false, live_auth_and_audio: false, production_adopted: false }, null, 2))
}
console.log(JSON.stringify({ captures: results.length, candidate_captures: results.filter(row => row.quality_candidate).length, failures, errors: errors.length, missing: missing.length, writes: writes.length, production_adopted: false }))
if (failures.length) process.exitCode = 1

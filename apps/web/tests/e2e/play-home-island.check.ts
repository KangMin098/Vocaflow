// apps/web/tests/e2e/play-home-island.check.ts
/* eslint-disable @typescript-eslint/no-explicit-any -- Standalone read-only browser check. */
// From apps/web: node --experimental-strip-types tests/e2e/play-home-island.check.ts
import { createRequire } from 'node:module'
import { readFileSync, existsSync, writeFileSync, mkdirSync, openSync, closeSync, unlinkSync } from 'node:fs'
import path from 'node:path'
const web = path.resolve(import.meta.dirname, '../..'), root = path.resolve(web, '../..')
const req = createRequire(path.join(web, 'package.json')), { chromium } = req('@playwright/test')
const { build } = req(req.resolve('esbuild', { paths: [path.join(root, 'node_modules/.pnpm/node_modules')] }))
const shim = path.join(import.meta.dirname, 'fixtures/kids-curriculum-shims.tsx')
const authored = JSON.parse(readFileSync(path.join(root, 'scripts/kids/phonics-island/phonics-island-release.bundle.json'), 'utf8'))
const unit = authored.units.find((u: any) => u.id === authored.islands.find((island: any) => island.id === 'phonics-island')?.levels[0]?.unitIds[0])
const course = authored.courses.find((c: any) => c.id === unit?.courseIds[0])
if (!course) throw Error('Existing authored Phonics course missing from local bundle')
const bundle = await build({ entryPoints: [path.join(import.meta.dirname, 'fixtures/play-home-island-entry.tsx')], outfile: 'home.js', bundle: true, write: false, metafile: true, format: 'iife', jsx: 'automatic', external: ['/kids/*'], loader: { '.woff2': 'dataurl', '.woff': 'dataurl' }, alias: { '@': path.join(web, 'src'), 'next/image': shim, 'next/link': shim, 'next/navigation': shim, '@/lib/analytics/client': shim }, define: { 'process.env.NODE_ENV': '"development"', PHONICS_HOME_COURSE: JSON.stringify(course) }, logLevel: 'silent' })
if (Object.keys(bundle.metafile.inputs).some(file => file.replace(/\\/g, '/').endsWith('/server-only/index.js'))) throw Error('Server module imported by client fixture')
const css = readFileSync(path.join(root, 'packages/design-tokens/src/tokens.css'), 'utf8') + ['kids.css', 'kids-tablet.css', 'play-motion.css'].map(f => readFileSync(path.join(web, 'src/components/kids', f), 'utf8')).join('\n') + bundle.outputFiles.filter((f: any) => f.path.endsWith('.css')).map((f: any) => f.text).join('\n')
const js = bundle.outputFiles.find((f: any) => f.path.endsWith('.js')).text
const html = `<html><head><style>html,body{margin:0;padding:0}*{box-sizing:border-box}${css}</style></head><body><div id="root"></div><script>window.process={env:{NODE_ENV:'development'}};</script><script>${js.replace(/<\/script/g, '<\\/script')}</script></body></html>`
const phonicsRun = process.argv.includes('--phonics')
const out = path.join(root, `output/play-home-island/${phonicsRun ? 'r30' : 'r29'}`), base = 'http://play-home.localhost', lock = 'D:/workspace/.play-browser.lock'
mkdirSync(out, { recursive: true })
const fd = openSync(lock, 'wx'); writeFileSync(fd, JSON.stringify({ owner: 'play-home-island-r29', pid: process.pid })); closeSync(fd)
const failures: string[] = [], errors: string[] = [], writes: string[] = [], missing: string[] = [], results: any[] = []
let browser: any
try {
  browser = await chromium.launch({ channel: 'chrome', args: ['--mute-audio'] })
  for (const [w, h] of [[1180, 820], [1194, 834], [1024, 768]]) for (const reduced of [true, false]) {
    const scenarios = phonicsRun
      ? ['phonics', 'phonics-missing-far', 'phonics-missing-mid', ...(w === 1024 && reduced ? ['letter', 'sound', 'art-off', 'unknown'] : [])]
      : ['letter', 'sound', 'missing-far', 'missing-mid', 'art-off', ...(w === 1024 && reduced ? ['unknown'] : [])]
    for (const scenario of scenarios) {
      const name = `${w}x${h}-${reduced ? 'reduced' : 'normal'}-${scenario}`
      const context = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: true, reducedMotion: reduced ? 'reduce' : 'no-preference' })
      await context.route('**/*', (route: any) => {
        const request = route.request(), url = new URL(request.url())
        if (request.method() !== 'GET') { writes.push(request.method() + ' ' + url.pathname); return route.abort() }
        if (url.origin !== base) return route.abort()
        if (url.pathname === '/__home') return route.fulfill({ contentType: 'text/html', body: html })
        const failed = scenario.endsWith('missing-far') ? 'home2-far' : scenario.endsWith('missing-mid') ? scenario.startsWith('phonics') ? 'home3-mid' : 'home2-mid' : null
        if (failed && url.pathname.endsWith(`/${failed}.webp`)) return route.fulfill({ status: 404, body: '' })
        const file = path.resolve(web, 'public', '.' + decodeURIComponent(url.pathname))
        if (!file.startsWith(path.join(web, 'public') + path.sep) || !existsSync(file)) { missing.push(url.pathname); return route.fulfill({ status: 404, body: '' }) }
        const types: Record<string, string> = { '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.woff': 'font/woff', '.wav': 'audio/wav', '.mp3': 'audio/mpeg', '.m4a': 'audio/mp4' }
        return route.fulfill({ contentType: types[path.extname(file)] ?? 'application/octet-stream', body: readFileSync(file) })
      })
      const page = await context.newPage(); page.on('pageerror', (e: any) => errors.push(name + ': ' + String(e)))
      const island = scenario.startsWith('phonics') ? 'phonics' : scenario === 'sound' || scenario === 'unknown' ? scenario : 'letter'
      await page.goto(`${base}/__home?island=${island}&play_gameart=${scenario === 'art-off' ? 'off' : 'on'}`)
      const expected = scenario === 'letter' || scenario === 'phonics' ? 'home2-far' : 'home1-far'
      const expectedMid = scenario === 'phonics' ? 'home3-mid' : expected.replace('far', 'mid')
      if (scenario !== 'art-off') await page.waitForFunction((key: string) => document.querySelector(`img[data-game-layer="${key}"]`) !== null, expected)
      await page.waitForFunction(() => [...document.images].every(im => im.complete && im.naturalWidth > 0))
      await page.waitForTimeout(reduced ? 300 : 1500)
      const layers = await page.locator('.ph-game-far,.ph-game-mid,.ph-game-front').evaluateAll((els: any[]) => els.map(el => ({ key: el.dataset.gameLayer, src: el.getAttribute('src'), w: el.naturalWidth, h: el.naturalHeight })))
      if (scenario === 'art-off' ? layers.length !== 0 : layers.map((x: any) => x.key).join(',') !== [expected, expectedMid, 'home1-front'].join(',')) failures.push(name + ': wrong background pair')
      const controls = await page.locator('[data-destination]').evaluateAll((els: any[]) => els.map(el => {
        const b = el.getBoundingClientRect(), x = b.x + b.width / 2, y = b.y + b.height / 2
        return { destination: el.dataset.destination, x, y, w: b.width, h: b.height, hit: document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-destination]')?.dataset.destination }
      }).filter(el => el.w > 0 && el.h > 0))
      for (const c of controls) if (c.w < 63.9 || c.h < 63.9 || c.x < 0 || c.x > w || c.y < 0 || c.y > h || c.hit !== c.destination) failures.push(name + ': small/clipped/occluded ' + c.destination)
      await page.screenshot({ path: path.join(out, name + '.png') })
      for (const destination of ['books', 'play', 'me', 'map', 'adult', ...(phonicsRun ? ['today-book-scene'] : []), 'start']) {
        await page.locator(`[data-destination="${destination}"]`).first().tap({ force: true })
        if (destination === 'today-book-scene') await page.waitForFunction(() => window.__homeTest.includes('today'))
        const events = await page.evaluate(() => window.__homeTest)
        if (!events.includes(destination === 'today-book-scene' ? 'today' : destination)) failures.push(name + ': no touch callback ' + destination)
      }
      results.push({ name, layers, controls, events: await page.evaluate(() => window.__homeTest) })
      await context.close()
    }
  }
  if (errors.length || writes.length || missing.length) failures.push('Runtime errors, network writes or unplanned missing files')
  writeFileSync(path.join(out, 'results.json'), JSON.stringify({ fixtureOnly: true, results, failures, errors, writes, missing }, null, 2))
  console.log(JSON.stringify({ configurations: results.length, failures, errors: errors.length, writes: writes.length, missing: missing.length }))
  if (failures.length) process.exitCode = 1
} finally {
  await browser?.close()
  if (existsSync(lock) && JSON.parse(readFileSync(lock, 'utf8')).pid === process.pid) unlinkSync(lock)
}

// apps/web/tests/e2e/play-stage-batch.check.ts
/* eslint-disable @typescript-eslint/no-explicit-any -- Read-only browser matrix of real activity controllers. */
// From apps/web: node --experimental-strip-types tests/e2e/play-stage-batch.check.ts
import { createRequire } from 'node:module'
import { readFileSync, existsSync, mkdirSync, writeFileSync, openSync, closeSync, unlinkSync } from 'node:fs'
import path from 'node:path'
const web = path.resolve(import.meta.dirname, '../..'), root = path.resolve(web, '../..')
const req = createRequire(path.join(web, 'package.json')), { chromium } = req('@playwright/test')
const { build } = req(req.resolve('esbuild', { paths: [path.join(root, 'node_modules/.pnpm/node_modules')] }))
const data = JSON.parse(readFileSync(path.join(root, 'scripts/kids/phonics-island/phonics-island-release.bundle.json'), 'utf8'))
const reviewedMedia = new Set(JSON.parse(readFileSync(path.join(root, 'art-src/game/runtime-r24.json'), 'utf8')).outputs.map((row: any) => row.file))
const courses = Object.fromEntries(['sound-island', 'letter-island', 'phonics-island'].map(id => {
  const units = new Set(data.islands.find((x: any) => x.id === id).levels.flatMap((l: any) => l.unitIds))
  const course = data.courses.find((c: any) => units.has(c.unitId) && c.activities.some((a: any) => a.kind === 'listen' && (id !== 'phonics-island' || a.choices.every((w: any) => w.picture && reviewedMedia.has('apps/web/public' + w.picture.src)))))
  if (!course) throw Error('Missing authored listening course: ' + id)
  return [id, course]
}))
// Decoding alone cannot detect an empty atlas cell. Never validate a blank choice.
const sharp = req('sharp')
for (const course of Object.values(courses) as any[]) for (const word of course.activities.find((a: any) => a.kind === 'listen').choices) {
  const pic = word.picture
  if (!pic) continue
  const file = path.join(web, 'public', pic.src), meta = await sharp(file).metadata()
  const width = Math.floor(meta.width / pic.columns), height = Math.floor(meta.height / pic.rows)
  const { data: rgba } = await sharp(file).extract({ left: width * pic.x, top: height * pic.y, width, height }).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  if (!rgba.some((value: number, index: number) => index % 4 === 3 && value > 0)) throw Error('Empty authored choice picture: ' + word.word)
}
const shim = path.join(import.meta.dirname, 'fixtures/kids-curriculum-shims.tsx')
const bundle = await build({ entryPoints: [path.join(import.meta.dirname, 'fixtures/play-stage-batch-entry.tsx')], outfile: 'stage.js', bundle: true, write: false, metafile: true, format: 'iife', jsx: 'automatic', external: ['/kids/*'], loader: { '.woff2': 'dataurl', '.woff': 'dataurl' }, alias: { '@': path.join(web, 'src'), 'next/image': shim, 'next/link': shim, 'next/navigation': shim, '@/lib/analytics/client': shim }, define: { 'process.env.NODE_ENV': '"development"', STAGE_COURSES: JSON.stringify(courses) }, logLevel: 'silent' })
if (Object.keys(bundle.metafile.inputs).some(file => file.replace(/\\/g, '/').endsWith('/server-only/index.js'))) throw Error('Server-only import in browser fixture')
const css = readFileSync(path.join(root, 'packages/design-tokens/src/tokens.css'), 'utf8') + ['kids.css', 'kids-tablet.css', 'play-motion.css'].map(f => readFileSync(path.join(web, 'src/components/kids', f), 'utf8')).join('\n') + bundle.outputFiles.filter((f: any) => f.path.endsWith('.css')).map((f: any) => f.text).join('\n')
const js = bundle.outputFiles.find((f: any) => f.path.endsWith('.js')).text
const html = `<html><head><style>html,body{margin:0;padding:0}*{box-sizing:border-box}${css}</style></head><body><div id="root"></div><script>window.process={env:{NODE_ENV:'development'}};</script><script>${js.replace(/<\/script/g, '<\\/script')}</script></body></html>`
const out = path.join(root, 'output/play-stage-batch/r31'), base = 'http://play-stage.localhost', lock = 'D:/workspace/.play-browser.lock'
mkdirSync(out, { recursive: true })
const fd = openSync(lock, 'wx'); writeFileSync(fd, JSON.stringify({ owner: 'play-stage-batch-r31', pid: process.pid })); closeSync(fd)
const failures: string[] = [], errors: string[] = [], missing: string[] = [], writes: string[] = [], results: any[] = []
let browser: any, page: any
try {
  browser = await chromium.launch({ channel: 'chrome', args: ['--mute-audio'] })
  for (const [w, h] of [[1180, 820], [1194, 834], [1024, 768]]) for (const reduced of [true, false]) {
    const cases = ['letter-island/choose', 'phonics-island/choose', 'letter-island/missing', 'phonics-island/missing', 'letter-island/book', 'phonics-island/book', ...(w === 1024 && reduced ? ['sound-island/choose', 'unknown/choose', 'letter-island/off'] : [])]
    for (const item of cases) {
      const [island, scene] = item.split('/'), name = `${w}x${h}-${reduced ? 'reduced' : 'normal'}-${island}-${scene}`
      const context = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: true, reducedMotion: reduced ? 'reduce' : 'no-preference' })
      const variant = island === 'letter-island' ? 2 : island === 'phonics-island' ? 3 : 1
      await context.route('**/*', (route: any) => {
        const request = route.request(), url = new URL(request.url())
        if (request.method() !== 'GET') { writes.push(request.method() + ' ' + url.pathname); return route.abort() }
        if (url.origin !== base) return route.abort()
        if (url.pathname === '/__stage') return route.fulfill({ contentType: 'text/html', body: html })
        if (scene === 'missing' && url.pathname.endsWith(`/stage-stump-island${variant}.webp`)) return route.fulfill({ status: 404, body: '' })
        const file = path.resolve(web, 'public', '.' + decodeURIComponent(url.pathname))
        if (!file.startsWith(path.join(web, 'public') + path.sep) || !existsSync(file)) { missing.push(url.pathname); return route.fulfill({ status: 404, body: '' }) }
        const types: Record<string, string> = { '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.wav': 'audio/wav', '.mp3': 'audio/mpeg', '.m4a': 'audio/mp4' }
        return route.fulfill({ contentType: types[path.extname(file)] ?? 'application/octet-stream', body: readFileSync(file) })
      })
      page = await context.newPage(); page.on('pageerror', (e: any) => errors.push(name + ': ' + String(e)))
      await page.goto(`${base}/__stage?island=${island}&scene=${scene === 'book' ? 'book' : 'choose'}&play_gameart=${scene === 'off' ? 'off' : 'on'}`)
      const expected = scene === 'off' ? null : scene === 'book' ? 'stage-book-island1' : `stage-stump-island${scene === 'missing' ? 1 : variant}`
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
      await ready(scene === 'book' ? '.pb-scene' : '.pc-choice')
      if (scene === 'book') {
        const image = page.locator('.pb-picture'), before = await image.getAttribute('src')
        const next = page.getByRole('button', { name: '다음 장면', exact: true }); await checkHit(next, 'next-page')
        await page.screenshot({ path: path.join(out, name + '-body.png') }); await next.tap({ force: true })
        await page.waitForFunction((src: string) => document.querySelector('.pb-picture')?.getAttribute('src') !== src, before)
        const back = page.getByRole('button', { name: '앞 장면', exact: true }); await checkHit(back, 'back-page'); await back.tap({ force: true })
        await page.waitForFunction((src: string) => document.querySelector('.pb-picture')?.getAttribute('src') === src, before)
      } else {
        const state = await page.evaluate(() => window.__stageTest)
        for (const value of Object.keys(state.choiceLabels)) await checkHit(page.getByRole('button', { name: state.choiceLabels[value], exact: true }), value)
        await page.screenshot({ path: path.join(out, name + '-body.png') })
        await page.getByRole('button', { name: state.choiceLabels[state.wrong], exact: true }).tap({ force: true })
        await page.getByRole('button', { name: state.choiceLabels[state.answer], exact: true }).tap({ force: true })
        const next = page.getByRole('button', { name: '다음 활동', exact: true }); await next.waitFor(); await page.waitForTimeout(1600); await checkHit(next, 'finish')
        await page.screenshot({ path: path.join(out, name + '-solved.png') }); await next.tap({ force: true })
        await page.waitForFunction(() => window.__stageTest.attempts.length === 1)
        const actual = await page.evaluate(() => window.__stageTest)
        if (actual.attempts[0].firstCorrect !== false || actual.attempts[0].firstResponse?.[0] !== state.wrong || actual.attempts[0].assisted !== false || !actual.feedback.includes('retry') || !actual.feedback.includes('correct')) failures.push(name + ': changed answer evidence')
      }
      results.push({ name, stage: expected, activity: await page.evaluate(() => window.__stageTest) })
      await context.close(); page = null
    }
  }
  if (errors.length || missing.length || writes.length) failures.push('Runtime errors, unexpected missing files or network writes')
  writeFileSync(path.join(out, 'results.json'), JSON.stringify({ fixtureOnly: true, selectedCourses: Object.fromEntries(Object.entries(courses).map(([id, c]: any) => [id, c.id])), results, failures, errors, missing, writes }, null, 2))
  console.log(JSON.stringify({ configurations: results.length, failures, errors: errors.length, missing: missing.length, writes: writes.length }))
  if (failures.length) process.exitCode = 1
} catch (error) {
  if (page) await page.screenshot({ path: path.join(out, 'failure.png') }).catch(() => {})
  writeFileSync(path.join(out, 'failure.json'), JSON.stringify({ error: String(error), results, failures, errors, missing, writes }, null, 2)); throw error
} finally {
  await browser?.close()
  if (existsSync(lock) && JSON.parse(readFileSync(lock, 'utf8')).pid === process.pid) unlinkSync(lock)
}

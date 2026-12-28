// apps/web/tests/e2e/play-phonics-scenes-r40.check.ts
/* eslint-disable @typescript-eslint/no-explicit-any -- Read-only real-controller fixture. */
import { createRequire } from 'node:module'
import { readFileSync, existsSync, mkdirSync, writeFileSync, openSync, closeSync, unlinkSync } from 'node:fs'
import path from 'node:path'
const web = path.resolve(import.meta.dirname, '../..'), root = path.resolve(web, '../..')
const req = createRequire(path.join(web, 'package.json')), { chromium } = req('@playwright/test')
const { build } = req(req.resolve('esbuild', { paths: [path.join(root, 'node_modules/.pnpm/node_modules')] }))
const read = (file: string) => JSON.parse(readFileSync(path.join(root, file), 'utf8'))
const factory = read('output/phonics-context/r35/current-factory.json').manifest
const inventory = read('art-src/game/phonics-reuse-r33/inventory.json')
const approved = read('apps/web/src/lib/play-content/reviewed-phonics-pictures.generated.json')
const prior = [...approved, ...read('apps/web/src/lib/play-content/reviewed-phonics-pictures-r34.generated.json'), ...read('apps/web/src/lib/play-content/reviewed-phonics-pictures-r35.generated.json'), ...read('apps/web/src/lib/play-content/reviewed-phonics-pictures-r36.generated.json'), ...read('apps/web/src/lib/play-content/reviewed-phonics-pictures-r37.generated.json'), ...read('apps/web/src/lib/play-content/reviewed-phonics-pictures-r38.generated.json'), ...read('apps/web/src/lib/play-content/reviewed-phonics-restriction-reuse.generated.json')]
const fresh = [...read('apps/web/src/lib/play-content/reviewed-phonics-pictures-r39.generated.json'), ...read('apps/web/src/lib/play-content/reviewed-phonics-pictures-r40.generated.json')]
const exposure = read('art-src/game/phonics-finish-r36/judge/terra-existing-exposure.json')
const restricted = new Set(exposure.items.filter((row: any) => row.restriction_verdict !== 'SAFE').map((row: any) => row.word))
const allApproved = [...prior, ...fresh]
const spotlight = new Set(fresh.map((r: any) => r.word))
const accepted = new Set(allApproved.map((r: any) => r.word))
const words = fresh.map((r: any) => ({ word: r.word, ko: r.meanings[0], picture: r.original, kind: 'shape', value: 'box', audio: `/kids/media/phonics-island/words/${r.word}.wav` }))
const usages = new Map<string, any[]>()
for (const row of inventory.rows) for (const use of row.uses) if (use.role === 'learning' && use.visual) {
  const key = use.course_id + '/' + use.activity_id
  usages.set(key, [...(usages.get(key) ?? []), row])
}
const selections: Record<string, any> = {}
const unavailableKinds: string[] = []
for (const kind of ['listen', 'read-pick', 'spell-pick', 'word-change', 'letter-tiles', 'repeat', 'read-match']) {
  for (const course of factory.courses) {
    const activity = course.activities.find((a: any) => {
      const refs = usages.get(course.id + '/' + a.id) ?? []
      return a.kind === kind && !refs.some(r => restricted.has(r.word) && !accepted.has(r.word)) && refs.some(r => spotlight.has(r.word)) && refs.every(r => r.state !== 'EMPTY_CELL' || accepted.has(r.word)) && (kind !== 'letter-tiles' || new Set(a.target.word).size === a.target.word.length)
    })
    if (activity) { selections[kind] = { activity, courseId: course.id, unitId: course.unitId }; break }
  }
  if (!selections[kind]) unavailableKinds.push(kind)
}
for (const course of factory.courses) {
  const activity = course.activities.find((a: any) => a.kind === 'book')
  if (!activity) continue
  const page = activity.pages.findIndex((p: any) => p.wordArt && p.words.some((w: any) => spotlight.has(w.word)) && p.words.every((w: any) => (!restricted.has(w.word) || accepted.has(w.word)) && !inventory.rows.some((r: any) => r.word === w.word && r.state === 'EMPTY_CELL' && !accepted.has(r.word))))
  if (page >= 0) { selections['book-resume'] = { activity, courseId: course.id, unitId: course.unitId, page }; break }
}
if (!selections['book-resume']) throw Error('No authored illustrated book page')
const shim = path.join(import.meta.dirname, 'fixtures/kids-curriculum-shims.tsx')
const forbidden = path.join(import.meta.dirname, 'fixtures/play-output-forbidden.ts')
const bundle = await build({ entryPoints: [path.join(import.meta.dirname, 'fixtures/play-phonics-reuse-entry.tsx')], outfile: 'reuse.js', bundle: true, write: false, metafile: true, format: 'iife', jsx: 'automatic', external: ['/kids/*'], loader: { '.woff2': 'dataurl', '.woff': 'dataurl' }, alias: { '@/app/kids/_data/output-confirmation-actions': forbidden, '@': path.join(web, 'src'), 'next/image': shim, 'next/link': shim, 'next/navigation': shim, '@/lib/analytics/client': shim }, define: { 'process.env.NODE_ENV': '"development"', REUSE_ACTIVITIES: JSON.stringify(selections), REUSE_WORDS: JSON.stringify(words) }, logLevel: 'silent' })
if (Object.keys(bundle.metafile.inputs).some(p => p.replaceAll('\\', '/').endsWith('/server-only/index.js'))) throw Error('Server code in fixture')
const css = readFileSync(path.join(root, 'packages/design-tokens/src/tokens.css'), 'utf8') + ['kids.css', 'kids-tablet.css', 'play-motion.css'].map(f => readFileSync(path.join(web, 'src/components/kids', f), 'utf8')).join('\n') + bundle.outputFiles.filter((f: any) => f.path.endsWith('.css')).map((f: any) => f.text).join('\n')
const js = bundle.outputFiles.find((f: any) => f.path.endsWith('.js')).text
const html = `<html><head><style>html,body{margin:0;padding:0}*{box-sizing:border-box}${css}</style></head><body><div id="root"></div><script>window.process={env:{NODE_ENV:'development'}};</script><script>${js.replace(/<\/script/g, '<\\/script')}</script></body></html>`
const cueOnly = process.argv.includes('--cue-only')
const out = path.join(root, cueOnly ? 'output/phonics-finish/r40/cue-regression' : 'output/phonics-finish/r40/browser'), base = 'http://phonics-reuse.localhost', lock = 'D:/workspace/.play-browser.lock'
mkdirSync(out, { recursive: true })
const fd = openSync(lock, 'wx'); writeFileSync(fd, JSON.stringify({ owner: 'phonics-finish-r40', pid: process.pid })); closeSync(fd)
let browser: any, page: any
const failures: string[] = [], errors: string[] = [], missing: string[] = [], writes: string[] = [], results: any[] = []
try {
  browser = await chromium.launch({ channel: 'chrome', args: ['--mute-audio'] })
  for (const [w, h, reduced] of [[1180, 820, false], [1024, 768, true]] as const) {
    const cases = cueOnly ? ['spell-pick', 'gallery-0'] : [...Object.keys(selections), ...Array.from({ length: Math.ceil(words.length / 15) }, (_, i) => 'gallery-' + i)]
    for (const item of cases) {
      const gallery = item.startsWith('gallery-'), number = gallery ? Number(item.slice(8)) : 0
      const name = `${w}x${h}-${reduced ? 'reduced' : 'normal'}-${item}`
      const context = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: true, reducedMotion: reduced ? 'reduce' : 'no-preference' })
      await context.route('**/*', (route: any) => {
        const request = route.request(), url = new URL(request.url())
        if (request.method() !== 'GET') { writes.push(url.pathname); return route.abort() }
        if (url.origin !== base) return route.abort()
        if (url.pathname === '/__reuse') return route.fulfill({ contentType: 'text/html', body: html })
        const file = path.resolve(web, 'public', '.' + decodeURIComponent(url.pathname))
        if (!file.startsWith(path.join(web, 'public') + path.sep) || !existsSync(file)) { missing.push(url.pathname); return route.fulfill({ status: 404, body: '' }) }
        const types: Record<string, string> = { '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.wav': 'audio/wav', '.mp3': 'audio/mpeg' }
        return route.fulfill({ contentType: types[path.extname(file)] ?? 'application/octet-stream', body: readFileSync(file) })
      })
      page = await context.newPage(); page.on('pageerror', (e: any) => errors.push(name + ': ' + e))
      await page.goto(`${base}/__reuse?case=${gallery ? 'gallery' : item}&page=${number}&play_gameart=on`)
      const hit = async (control: any) => {
        const box = await control.evaluate((el: HTMLElement) => { const b = el.getBoundingClientRect(), found = document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2); return { x: b.x, y: b.y, w: b.width, h: b.height, hit: !!found && el.contains(found) } })
        if (box.w < 63.9 || box.h < 63.9 || box.x < 0 || box.y < 0 || box.x + box.w > w + 1 || box.y + box.h > h + 1 || !box.hit) failures.push(name + ': small/clipped/occluded control')
      }
      if (!gallery) {
        const start = page.getByRole('button', { name: '안내 듣고 활동 시작', exact: true }); await start.waitFor(); await page.waitForTimeout(reduced ? 150 : 1100); await hit(start); await start.tap()
        await page.waitForFunction(() => !document.querySelector('[data-pc-held="true"]') && !document.querySelector('.pc-invite:not([data-pc-held])'))
      }
      await page.waitForFunction(() => [...document.images].every(im => im.complete && im.naturalWidth > 0))
      const pictures = await page.locator('.kids-word-picture').evaluateAll((nodes: HTMLElement[]) => nodes.map(el => ({ src: el.style.backgroundImage, size: el.style.backgroundSize, position: el.style.backgroundPosition })))
      for (const picture of pictures) if (picture.src.includes('/phonics-island/words-')) {
        const source = picture.src.match(/url\(["']?(.*?)["']?\)/)?.[1]
        // A still-unresolved binding in a selected page/activity invalidates that case.
        const [x, y] = picture.position.split(' ').map(Number.parseFloat)
        if (allApproved.some((r: any) => source?.endsWith(r.original.src) && picture.size === `${r.original.columns * 100}% ${r.original.rows * 100}%` && Math.abs(x - r.original.x / (r.original.columns - 1) * 100) < 0.001 && Math.abs(y - r.original.y / (r.original.rows - 1) * 100) < 0.001)) failures.push(name + ': approved word still using original empty cell')
      }
      await page.evaluate(async () => {
        const urls = [...document.querySelectorAll<HTMLElement>('.kids-word-picture,.kids-context-comparison')].map(el => el.style.backgroundImage.match(/url\(["']?(.*?)["']?\)/)?.[1]).filter(Boolean)
        await Promise.all(urls.map(src => new Promise<void>((resolve, reject) => { const image = new Image(); image.onload = () => resolve(); image.onerror = () => reject(Error('Word picture load failed')); image.src = src! })))
      })
      await page.evaluate(async () => { await Promise.all(document.getAnimations().filter(animation => animation.playState === 'running' && animation.effect?.getComputedTiming().iterations !== Infinity).map(animation => animation.finished.catch(() => undefined))) })
      const cueSizes = await page.locator('[data-kids-context-cue]').evaluateAll((nodes: SVGElement[]) => nodes.map(el => { const a = el.getBoundingClientRect(), b = el.parentElement!.getBoundingClientRect(); return { cue: el.getAttribute('data-kids-context-cue'), width: a.width, height: a.height, parentWidth: b.width, parentHeight: b.height } }))
      for (const box of cueSizes) if (Math.abs(box.width - box.parentWidth) > 0.5 || Math.abs(box.height - box.parentHeight) > 0.5) failures.push(name + ': annotation scaled away from original coordinates: ' + box.cue)
      await page.screenshot({ path: path.join(out, name + '.png') })
      if (gallery) {
        const shown = fresh.slice(number * 15, number * 15 + 15)
        if (pictures.length !== shown.length) failures.push(name + ': missing gallery picture')
        for (const row of shown) {
          const button = page.getByRole('button', { name: row.word, exact: true }); await hit(button)
          const actual = await button.locator('.kids-word-picture').evaluate((el: HTMLElement) => ({ src: el.style.backgroundImage, size: el.style.backgroundSize }))
          const expectedSize = `${row.picture.columns * 100}% ${row.picture.rows * 100}%`
          if (!actual.src.includes(row.picture.src.replace(/\.webp$/, '.svg')) && !actual.src.includes(row.picture.src) || actual.size !== expectedSize) failures.push(name + ': gallery binding differs for ' + row.word)
          await button.tap()
        }
      } else {
        const a = selections[item].activity
        if (item === 'book-resume') {
          const p = a.pages[selections[item].page]
          for (const word of p.words) { const button = page.getByRole('button', { name: `${word.word} 듣기`, exact: true }); await hit(button); await button.tap() }
        } else if (item === 'repeat') {
          const replay = page.getByRole('button', { name: /듣고 따라 말하기$/ }); await hit(replay); await replay.tap()
          await page.getByRole('button', { name: '녹음 없이 소리 내어 말했어요', exact: true }).tap()
        } else if (item === 'letter-tiles') {
          for (const letter of [...a.target.word]) { const button = page.getByRole('button', { name: `글자 ${letter}`, exact: true }); await hit(button); await button.tap() }
          await page.getByRole('button', { name: '다음 활동', exact: true }).tap()
        } else if (item === 'read-match') {
          for (const word of a.words) await page.getByRole('button', { name: `${word.ko} 그림`, exact: true }).tap()
          await page.getByRole('button', { name: '다음 활동', exact: true }).tap()
        } else {
          const answer = item === 'listen' || item === 'read-pick' ? a.target.word : a.answer
          const options = item === 'spell-pick' ? a.choices.map((v: string) => ({ value: v, label: `철자 ${[...v].join(' ')}` })) : item === 'word-change' ? a.choices.map((v: any) => ({ value: v.letter, label: `글자 ${v.letter}` })) : a.choices.map((v: any) => ({ value: v.word, label: item === 'listen' ? v.ko : `${v.ko} 그림` }))
          for (const value of [options.find((v: any) => v.value !== answer), options.find((v: any) => v.value === answer)]) { const button = page.getByRole('button', { name: value.label, exact: true }); await hit(button); await button.tap() }
          await page.getByRole('button', { name: '다음 활동', exact: true }).tap()
        }
        if (item !== 'book-resume') {
          await page.waitForFunction(() => window.__reuseTest.attempts.length === 1)
          const state = await page.evaluate(() => window.__reuseTest)
          if (state.attempts[0].activityId !== a.id || state.attempts[0].kind !== a.kind) failures.push(name + ': changed attempt identity')
          if (['listen', 'read-pick', 'spell-pick', 'word-change'].includes(item) && state.attempts[0].firstCorrect !== false) failures.push(name + ': lost wrong first answer')
        }
      }
      results.push({ name, pictures, state: await page.evaluate(() => window.__reuseTest) })
      await context.close(); page = null
    }
  }
  if (errors.length || missing.length || writes.length) failures.push('Unexpected error/missing file/network write')
  writeFileSync(path.join(out, 'results.json'), JSON.stringify({ fixtureOnly: true, selectedActivities: selections, bookScope: 'One exact authored resumed page, not a whole-book acceptance', bindings: fresh.length, unavailableKinds, results, failures, errors, missing, writes }, null, 2))
  console.log(JSON.stringify({ configurations: results.length, bindings: fresh.length, failures, errors: errors.length, missing: missing.length, writes: writes.length }))
  if (failures.length) process.exitCode = 1
} catch (error) {
  if (page) await page.screenshot({ path: path.join(out, 'failure.png') }).catch(() => {})
  writeFileSync(path.join(out, 'failure.json'), JSON.stringify({ error: String(error), results, failures, errors, missing, writes }, null, 2)); throw error
} finally { await browser?.close(); if (existsSync(lock) && JSON.parse(readFileSync(lock, 'utf8')).pid === process.pid) unlinkSync(lock) }

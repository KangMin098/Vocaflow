// apps/web/tests/e2e/play-unit-r43.check.mts
/* eslint-disable @typescript-eslint/no-explicit-any -- Isolated real-controller graphics fixture. */
import Module, { createRequire } from 'node:module'
import { readFileSync, existsSync, mkdirSync, writeFileSync, openSync, closeSync, unlinkSync } from 'node:fs'
import path from 'node:path'
const web = path.resolve(import.meta.dirname, '../..'), root = path.resolve(web, '../..')
const req = createRequire(path.join(web, 'package.json'))
const { chromium } = req('@playwright/test'), sharp = req('sharp')
const esbuild = req(req.resolve('esbuild', { paths: [path.join(root, 'node_modules/.pnpm/node_modules')] }))
const read = (file: string) => JSON.parse(readFileSync(path.join(root, file), 'utf8'))
const factory = read('output/course-r43/current-factory.json').manifest
const inventory = read('art-src/game/phonics-reuse-r33/inventory.json')
const permute = process.argv.includes('--permute')
const quizOnly = permute || process.argv.includes('--quiz-only')
const unitId = process.argv[2], courses = factory.courses.filter((course: any) => course.unitId === unitId)
const authoredQuiz = factory.quizzes.find((quiz: any) => quiz.unitId === unitId)
if (courses.length !== 5 || !authoredQuiz || authoredQuiz.questions.length !== 5) throw Error('Exact authored five-day unit/quiz required')
const displayQuestions = authoredQuiz.questions.map((q: any) => permute ? { ...q, choices: [...q.choices.slice(1), q.choices[0]] } : q)
const quiz = { ...authoredQuiz, questions: displayQuestions.map(({ answer: _answer, ...question }: any) => { void _answer; return question }) }
const absentQuizAudio = new Set<string>(authoredQuiz.questions.map((question: any) => question.promptAudio).filter((src: string) => src.startsWith('/kids/') && !existsSync(path.join(web, 'public', '.' + src))))
const selections = Object.fromEntries(courses.flatMap((course: any) => course.activities.map((activity: any) => [activity.id, { activity, courseId: course.id, unitId }])))
const fresh = [...read('apps/web/src/lib/play-content/reviewed-phonics-pictures-r43.generated.json'), ...read('apps/web/src/lib/play-content/reviewed-phonics-pictures-r44.generated.json')]
const words = fresh.map((row: any) => ({ word: row.word, ko: row.meanings[0], picture: row.original, kind: 'shape', value: 'box', audio: `/kids/media/phonics-island/words/${row.word}.wav` }))

// Audit each actual visual reference using the same exact-binding resolver as the app.
const adapter = await esbuild.build({ entryPoints: [path.join(web, 'src/lib/play-content/reviewed-phonics-pictures.ts')], bundle: true, write: false, platform: 'node', format: 'cjs', logLevel: 'silent' })
const adapterModule: any = new Module('unit-art-resolver')
adapterModule._compile(adapter.outputFiles[0].text, 'unit-art-resolver.cjs')
const flatModule: any = new Module('unit-flat-art')
flatModule._compile(esbuild.transformSync(readFileSync(path.join(web, 'src/lib/play-content/flat-art.ts'), 'utf8'), { loader: 'ts', format: 'cjs' }).code, 'unit-flat-art.cjs')
const resolveWord = adapterModule.exports.reviewedPhonicsWordPicture, flatArt = flatModule.exports.flatArt
const courseIds = new Set(courses.map((course: any) => course.id)), cells = new Map<string, any>(), visualRefs: any[] = []
for (const row of inventory.rows) for (const use of row.uses) {
  if (!use.visual || (!courseIds.has(use.course_id) && use.quiz_id !== authoredQuiz.id)) continue
  const base = use.quiz_id ? authoredQuiz : courses.find((course: any) => course.id === use.course_id)?.activities.find((activity: any) => activity.id === use.activity_id)
  const tokens = use.field.match(/[^.$\[\]]+/g) ?? []
  const authored = tokens.reduce((value: any, token: string) => value?.[token], base)
  if (!authored?.word || !authored.picture || !authored.ko) throw Error('Actual visual word path unavailable: ' + use.field)
  const word = resolveWord(authored), picture = { ...word.picture, src: flatArt(word.picture.src) }
  const key = JSON.stringify(picture)
  if (!cells.has(key)) {
    const file = 'apps/web/public' + picture.src, buffer = readFileSync(path.join(root, file)), meta = await sharp(buffer).metadata()
    const width = Math.floor(meta.width / picture.columns), height = Math.floor(meta.height / picture.rows)
    const rgba = await sharp(buffer).extract({ left: width * picture.x, top: height * picture.y, width, height }).ensureAlpha().raw().toBuffer()
    let visible = 0
    for (let at = 3; at < rgba.length; at += 4) if (rgba[at] > 0) visible++
    if (!visible) console.warn('HOLD empty:',authored.word)
    cells.set(key, { file, picture, visible_pixels: visible, width, height })
  }
  visualRefs.push({ word: authored.word, meaning: authored.ko, use, displayed: picture })
}
const shim = path.join(import.meta.dirname, 'fixtures/kids-curriculum-shims.tsx')
const forbidden = path.join(import.meta.dirname, 'fixtures/play-output-forbidden.ts')
const bundle = await esbuild.build({ entryPoints: [path.join(import.meta.dirname, 'fixtures/play-phonics-unit-entry.tsx')], outfile: 'unit.js', bundle: true, write: false, metafile: true, format: 'iife', jsx: 'automatic', external: ['/kids/*'], loader: { '.woff2': 'dataurl', '.woff': 'dataurl' }, alias: { '@/app/kids/_data/output-confirmation-actions': forbidden, '@': path.join(web, 'src'), 'next/image': shim, 'next/link': shim, 'next/navigation': shim, '@/lib/analytics/client': shim }, define: { 'process.env.NODE_ENV': '"development"', UNIT_ACTIVITIES: JSON.stringify(selections), UNIT_WORDS: JSON.stringify(words), UNIT_QUIZ: JSON.stringify(quiz) }, logLevel: 'silent' })
if (Object.keys(bundle.metafile.inputs).some(file => file.replaceAll('\\', '/').endsWith('/server-only/index.js'))) throw Error('Server code in graphics fixture')
const css = readFileSync(path.join(root, 'packages/design-tokens/src/tokens.css'), 'utf8') + ["kids.css","kids-tablet.css","kids-guardian.css","kids-delight.css","kids-world.css","play-board.css","kids-course-trail.css","kids-home-dock.css","play-library.css","play-screens.css","play-landscape.css","play-motion.css","play-rotate.css"].map(file => readFileSync(path.join(web, 'src/components/kids', file), 'utf8')).join('\n') + bundle.outputFiles.filter((file: any) => file.path.endsWith('.css')).map((file: any) => file.text).join('\n')
const js = bundle.outputFiles.find((file: any) => file.path.endsWith('.js')).text
const html = `<!doctype html><html><head><meta charset="utf-8"><style>html,body{margin:0;padding:0}*{box-sizing:border-box}${css}</style></head><body><div id="root"></div><script>window.process={env:{NODE_ENV:'development'}};</script><script>${js.replace(/<\/script/g, '<\\/script')}</script></body></html>`
const bookSmoke = process.argv.includes('--book-smoke')
const out = path.join(root, (permute?'output/course-r43/shuffled/':quizOnly?'output/course-r43/quiz/':'output/course-r43/units/')+unitId), origin = 'http://unit-art.localhost', lock = 'D:/workspace/.play-browser.lock'
mkdirSync(out, { recursive: true })
for(let attempt=0;;attempt++){
  try {
    const fd=openSync(lock,'wx')
    writeFileSync(fd,JSON.stringify({owner:'play-papercut-r43',pid:process.pid}))
    closeSync(fd)
    break
  } catch(error) {
    if((error as NodeJS.ErrnoException).code!=='EEXIST'||attempt>=1200)throw error
    await new Promise(resolve=>setTimeout(resolve,500))
  }
}

let browser: any
const results: any[] = [], failures: string[] = [], errors: string[] = [], missing: string[] = [], writes: string[] = [], secondaryFindings: any[] = []
try {
  browser = await chromium.launch({ channel: 'chrome', args: ['--mute-audio','--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows'] })
  for (const [width, height, reduced] of [[1180, 820, false], [1024, 768, true]] as const) {
    const context = await browser.newContext({ viewport: { width, height }, hasTouch: true, reducedMotion: reduced ? 'reduce' : 'no-preference' })
    await context.route('**/*', (route: any) => {
      const request = route.request(), url = new URL(request.url())
      if (request.method() !== 'GET') { writes.push(url.pathname); return route.abort() }
      if (url.origin !== origin) return route.abort()
      if (url.pathname === '/__unit') return route.fulfill({ contentType: 'text/html', body: html })
      const file = path.resolve(web, 'public', '.' + decodeURIComponent(url.pathname))
      if (!file.startsWith(path.join(web, 'public') + path.sep) || !existsSync(file)) { missing.push(url.pathname); return route.fulfill({ status: 404, body: '' }) }
      const types: Record<string, string> = { '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.wav': 'audio/wav', '.mp3': 'audio/mpeg' }
      return route.fulfill({ contentType: types[path.extname(file)] ?? 'application/octet-stream', body: readFileSync(file) })
    })
    const page = await context.newPage()
    page.on('pageerror', (error: any) => errors.push(String(error)))
    const tag = `${width}x${height}-${reduced ? 'reduced' : 'normal'}`
    async function hit(control: any, name: string, strict = true) {
      await control.click({ trial: true })
      await control.evaluate(async (element: HTMLElement) => {
        const animations = new Set<Animation>()
        for (let node: Element | null = element; node && node !== document.body; node = node.parentElement) {
          for (const animation of node.getAnimations()) if (animation.effect?.getComputedTiming().iterations !== Infinity) animations.add(animation)
        }
        await Promise.all([...animations].map(animation => animation.finished.catch(() => undefined)))
      })
      const box = await control.evaluate((element: HTMLElement) => { const b = element.getBoundingClientRect(), point = document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2); return { width: b.width, height: b.height, x: b.x, y: b.y, visible: !!point && element.contains(point) } })
      if (box.width < 63.9 || box.height < 63.9 || box.x < 0 || box.y < 0 || box.x + box.width > width + 1 || box.y + box.height > height + 1 || !box.visible) {
        if (strict) failures.push(name + ': small/clipped/occluded primary picture control ' + await control.getAttribute('aria-label') + ' ' + JSON.stringify(box))
        else secondaryFindings.push({ name, box })
      }
    }
    async function capture(name: string, extra: any = {}) {
      await page.waitForFunction(() => [...document.images].every(image => image.complete && image.naturalWidth > 0))
      await page.evaluate(async () => {
        const animations = document.getAnimations().filter(animation => animation.playState === 'running' && animation.effect?.getComputedTiming().iterations !== Infinity)
        await Promise.race([
          Promise.all(animations.map(animation => animation.finished.catch(() => undefined))),
          new Promise((_, reject) => setTimeout(() => reject(Error('Finite display animations did not settle within 2 seconds')), 2000)),
        ])
      })
      if (extra.kind === 'book') {
        const clipped = await page.locator('.pb-spot[data-art]').evaluateAll((elements: HTMLElement[]) => elements.flatMap(element => {
          const box = element.getBoundingClientRect(), parent = element.closest('.pb-page')?.getBoundingClientRect()
          if (!parent) return ['Missing book page']
          return box.left < parent.left - 1 || box.top < parent.top - 1 || box.right > parent.right + 1 || box.bottom > parent.bottom + 1 || Number(getComputedStyle(element).opacity) < .99 ? [element.getAttribute('aria-label')] : []
        }))
        if (clipped.length) failures.push(name + ': settled illustration clipped/faded inside book ' + JSON.stringify(clipped))
      }
      if (extra.kind === 'picture-match' || extra.kind === 'word-find') {
        const overlap = await page.evaluate(() => {
          const picture = document.querySelector('.kids-prompt .kids-word-picture')?.getBoundingClientRect()
          const slots = document.querySelector('.play-sequence')?.getBoundingClientRect()
          return !!picture && !!slots && picture.bottom > slots.top + 1
        })
        if (overlap) failures.push(name + ': visual prompt overlaps response slots')
      }
      const pictures = await page.locator('.kids-word-picture').evaluateAll((elements: HTMLElement[]) => elements.map(element => { const b = element.getBoundingClientRect(); return { src: element.style.backgroundImage, size: element.style.backgroundSize, position: element.style.backgroundPosition, bounds: { x: b.x, y: b.y, width: b.width, height: b.height } } }))
      const urls = [...new Set(pictures.map((picture: any) => picture.src.match(/url\(["']?(.*?)["']?\)/)?.[1]).filter(Boolean))]
      await page.evaluate(async (sources: string[]) => { await Promise.all(sources.map(src => new Promise<void>((resolve, reject) => { const image = new Image(); image.onload = () => resolve(); image.onerror = () => reject(Error('Word picture failed to load')); image.src = src }))) }, urls)
      for (const picture of pictures) if (picture.bounds.width < 1 || picture.bounds.height < 1 || picture.bounds.x < -1 || picture.bounds.y < -1 || picture.bounds.x + picture.bounds.width > width + 1 || picture.bounds.y + picture.bounds.height > height + 1) failures.push(name + ': word picture clipped outside viewport')
      if (extra.kind === 'book' && await page.locator('[data-word-art="pair"]').count()) for (const picture of pictures) if (picture.bounds.width < 145 || picture.bounds.height < 145) failures.push(name + ': paired word illustration smaller than reviewed145px')
      const file = name + '.jpg'
      await page.screenshot({ path: path.join(out, file),quality:90,type:'jpeg' })
      results.push({ name, file, pictures, ...extra })
    }
    const allSelections = Object.values(selections) as any[]
    const activitySelections = quizOnly ? [] : bookSmoke ? [allSelections.find(selection => selection.activity.kind === 'book')] : allSelections
    for (const selection of activitySelections) {
      const activity = selection.activity, name = tag + '-' + activity.id
      await page.goto(`${origin}/__unit?case=${encodeURIComponent(activity.id)}&play_gameart=on`)
      const start = page.getByRole('button', { name: '안내 듣고 활동 시작', exact: true })
      await start.waitFor(); await page.waitForTimeout(reduced ? 120 : 1100); await hit(start, name); await start.tap()
      await page.waitForFunction(() => !document.querySelector('[data-pc-held="true"]') && !document.querySelector('.pc-invite:not([data-pc-held])'))
      await page.waitForFunction(() => [...document.images].every(image => image.complete && image.naturalWidth > 0))
      if (activity.kind === 'book') {
        for (let index = 0; index < activity.pages.length; index++) {
          const authored = activity.pages[index]
          await page.getByRole('button', { name: `${authored.words[0].word} 듣기`, exact: true }).waitFor()
          const controls = page.locator('.pb-word-card,.kids-book-word-card,.kids-book-hotspot')
          for (let at = 0; at < await controls.count(); at++) await hit(controls.nth(at), name)
          const wordButton = page.getByRole('button', { name: `${authored.words[0].word} 듣기`, exact: true })
          await hit(wordButton, name); await wordButton.tap()
          await capture(name + '-page-' + index, { kind: 'book', course_id: selection.courseId, activity_id: activity.id, page_index: index, authored_page: authored })
          const next = page.getByRole('button', { name: '다음 장면', exact: true })
          await hit(next, name); await next.tap()
          await page.waitForFunction((pageIndex: number) => window.__unitArtTest.pages.includes(pageIndex), index)
        }
        await page.waitForFunction(() => window.__unitArtTest.attempts.length === 1)
      } else {
        const controls = page.locator('.kids-answer:visible,.kids-word-card:visible')
        for (let at = 0; at < await controls.count(); at++) await hit(controls.nth(at), name, false)
        await capture(name, { kind: activity.kind, course_id: selection.courseId, activity_id: activity.id, scope: 'Initial actual activity display; no completed learning claim' })
      }
    }
    if (bookSmoke) { await context.close(); continue }
    await page.goto(`${origin}/__unit?case=quiz&play_art=papercut&play_gameart=on`)
    const begin = page.getByRole('button', { name: '소리 찾기 시작', exact: true })
    await begin.waitFor(); if(quizOnly) await page.locator('.kids-unit-quiz[data-phonics-material]').waitFor(); await hit(begin, tag + '-quiz'); await begin.tap()
    const expected: { questionId: string; choiceWord: string }[] = []
    for (const [index, question] of displayQuestions.entries()) {
      const choices = page.locator('.kids-choices .kids-answer')
      await choices.first().waitFor()
      for (let at = 0; at < await choices.count(); at++) await hit(choices.nth(at), tag + '-quiz-' + index)
      await capture(tag + '-quiz-' + index, { kind: 'unit-quiz', question_id: question.id, words: question.choices.map((word: any) => word.word) })
      if (permute) {
        const rendered = await choices.evaluateAll((buttons: HTMLElement[]) => buttons.map(button => {
          const style = button.querySelector<HTMLElement>('.kids-word-picture')?.style
          return [button.getAttribute('aria-label'), style?.backgroundImage.split('"')[1], style?.backgroundSize, style?.backgroundPosition]
        }))
        const bindings = question.choices.map((word: any) => {
          const p = resolveWord(word).picture
          return [word.ko, flatArt(p.src), p.columns*100+'% '+p.rows*100+'%', [p.x,p.y].map(n => Number((p.columns===1?0:n*100/(p.columns-1)).toPrecision(6))+'%').join(' ')]
        })
        if (JSON.stringify(rendered)!==JSON.stringify(bindings)) failures.push(tag+' quiz cell '+index+' '+JSON.stringify({rendered, bindings}))
      }
      await choices.first().tap()
      if (!await choices.nth(1).isDisabled()) failures.push(tag + ': quiz did not lock first response')
      expected.push({ questionId: question.id, choiceWord: question.choices[0].word })
      const next = page.getByRole('button', { name: '다음 소리', exact: true }); await hit(next, tag + '-quiz-' + index); await next.tap()
    }
    await page.waitForFunction(() => window.__unitArtTest.quizAnswers !== null)
    if (JSON.stringify(await page.evaluate(() => window.__unitArtTest.quizAnswers)) !== JSON.stringify(expected)) failures.push(tag + ': quiz first responses changed')
    if(quizOnly){await context.close();continue}
    await page.goto(`${origin}/__unit?case=gallery&play_gameart=on`)
    await capture(tag + '-gallery', { kind: 'gallery', words: words.map((word: any) => word.word) })
    for (const word of words) { const control = page.getByRole('button', { name: word.word, exact: true }); await hit(control, tag + '-gallery'); await control.tap() }
    await context.close()
  }
  if ([...cells.values()].some(c=>!c.visible_pixels)) failures.push("Empty lesson binding")
  if (errors.length || missing.some(src => !absentQuizAudio.has(src)) || writes.length) failures.push('Unexpected page error, missing file or attempted network write')
} catch (error) { failures.push(String(error)) }
finally {
  await browser?.close()
  const owner = JSON.parse(readFileSync(lock, 'utf8'))
  if (owner.pid === process.pid) unlinkSync(lock)
  writeFileSync(path.join(out, 'results.json'), JSON.stringify({ fixture_only: true, quiz_only: quizOnly, book_smoke_only: bookSmoke, unit_id: unitId, courses: courses.map((course: any) => course.id), activity_count: Object.keys(selections).length, rendered_activity_count: new Set(results.map(row => row.activity_id).filter(Boolean)).size, book_count: courses.reduce((count: number, course: any) => count + course.activities.filter((activity: any) => activity.kind === 'book').length, 0), quiz_questions: authoredQuiz.questions.length, word_bindings: fresh, actual_visual_refs: visualRefs, displayed_cells: [...cells.values()], book_scope: quizOnly ? "No books" : bookSmoke ? 'One authored word-art book only' : 'All pages and ordered forward callbacks of the five authored word-art books; narration alignment and whole-book content acceptance are not claimed', results, failures, errors, missing, unexpected_missing: missing.filter(src => !absentQuizAudio.has(src)), missing_quiz_audio: [...new Set(missing.filter(src => absentQuizAudio.has(src)))], known_absent_quiz_audio: [...absentQuizAudio], writes, secondary_findings: secondaryFindings, live_auth_and_microphone: false, physical_pad_touch: false }, null, 2))
}
console.log(JSON.stringify({ configurations: results.length, activities: Object.keys(selections).length, displayed_cells: cells.size, visual_refs: visualRefs.length, failures, errors: errors.length, unexpected_missing: missing.filter(src => !absentQuizAudio.has(src)).length, missing_quiz_audio: [...absentQuizAudio], writes: writes.length, secondary_findings: secondaryFindings.length }))
if (failures.length) process.exitCode = 1

// scripts/kids/expansion/live-learner-ui.cjs
// Real development UI/Auth/DB. No API mocks, media stubs, traces, video or secret files.
const { readFileSync, mkdirSync } = require('node:fs')
const { randomUUID } = require('node:crypto')
const { resolve } = require('node:path')
const assert = require('node:assert/strict')
const { login, webRequire } = require('./live-auth.cjs')
const { chromium, webkit, devices, expect: baseExpect } = webRequire('@playwright/test')
const expect = baseExpect.configure({ timeout: 60000 })
const bundle = JSON.parse(readFileSync(resolve(__dirname, 'island-one.bundle.json'), 'utf8'))
const base = 'http://localhost:3230'
let stage = 'preflight'
const results = []
async function observe(page) {
  page.setDefaultTimeout(45000); page.setDefaultNavigationTimeout(120000)
  await page.addInitScript(() => {
    const native = HTMLMediaElement.prototype.play
    window.__playLiveAudio = { played: [], failed: [], media: [] }
    HTMLMediaElement.prototype.play = function () {
      if (!window.__playLiveAudio.media.includes(this)) window.__playLiveAudio.media.push(this)
      return native.call(this).then(value => { window.__playLiveAudio.played.push(new URL(this.src, location.href).pathname); return value }, error => {
        if (error.name !== 'AbortError') window.__playLiveAudio.failed.push(error.name)
        throw error
      })
    }
  })
}
async function frame(page) {
  const size = await page.evaluate(() => ({ w: innerWidth, h: innerHeight, sw: document.documentElement.scrollWidth, sh: document.documentElement.scrollHeight }))
  assert.ok(size.sw <= size.w + 1, 'Horizontal overflow')
  assert.ok(size.sh <= size.h + 1, 'Vertical overflow')
}
async function imagesReady(page) {
  await expect.poll(() => page.locator('main img:visible').evaluateAll(images => images.every(image => image.complete && image.naturalWidth > 0))).toBe(true)
  await page.evaluate(async () => { await Promise.all([...document.querySelectorAll('main img')].filter(image => image.getBoundingClientRect().width > 0).map(image => image.decode())); await Promise.all(document.getAnimations().filter(animation => Number.isFinite(animation.effect?.getComputedTiming().iterations)).map(animation => animation.finished.catch(() => {}))) })
}
async function expandedHome(page, config) {
  const dock = page.locator('.play-expansion-dock button')
  await expect(dock).toHaveCount(6)
  for (const button of await dock.all()) {
    await expect(button).toBeVisible()
    const box = await button.boundingBox(), size = page.viewportSize()
    assert.ok(box && box.x >= -1 && box.y >= -1 && box.x + box.width <= size.width + 1 && box.y + box.height <= size.height + 1, 'Expanded home dock control outside viewport')
  }
  for (const name of ['그림책 도서관 열기', '그림 이야기 극장', '내 단어 그림 사전', '놀이터 열기', '나의 방', '보호자 안내']) {
    await page.getByRole('button', { name, exact: true }).click()
    if (name === '보호자 안내') await gate(page)
    await expect(page.locator('dialog[open]')).toHaveCount(1)
    await page.keyboard.press('Escape')
    await expect(page.locator('dialog[open]')).toHaveCount(0)
  }
  for (const name of ['세계 지도 열기', '낱말 챈트 열기', '스티커북 열기', '칭찬 우편함 열기']) {
    await page.getByRole('button', { name, exact: true }).click()
    await expect(page.locator('dialog[open]')).toHaveCount(1)
    await page.keyboard.press('Escape')
    await expect(page.locator('dialog[open]')).toHaveCount(0)
  }
  await frame(page); await imagesReady(page)
  console.log(`PASS ${config.name}: actual expanded six-place dock and four world tools open/close`)
}
async function gate(page) {
  const dialog = page.getByRole('dialog', { name: '보호자 확인' })
  const words = ['영', '하나', '둘', '셋', '넷', '다섯', '여섯', '일곱', '여덟', '아홉']
  const instruction = await dialog.getByTestId('kids-gate-instruction').innerText()
  const digits = instruction.split(' 순서로')[0].split(', ').map(word => words.indexOf(word))
  assert.equal(digits.length, 3); assert.ok(digits.every(digit => digit >= 0))
  for (const digit of digits) await dialog.getByRole('button', { name: `숫자 ${digit}`, exact: true }).click()
}
async function begin(page, kind) {
  await expect(page.getByTestId('kids-activity-invitation')).toHaveAttribute('data-kind', kind)
  const before = await page.evaluate(() => window.__playLiveAudio.played.length)
  await page.getByRole('button', { name: '안내 듣고 활동 시작', exact: true }).click()
  await expect.poll(() => page.evaluate(() => window.__playLiveAudio.played.length)).toBeGreaterThan(before)
  await frame(page)
}
async function main() {
  assert.ok(process.argv.includes('--run-dev-write'), 'Requires --run-dev-write; creates and retains synthetic learner profiles')
  const configs = [
    { name: 'desktop-chrome', type: chromium, launch: { channel: 'chrome' }, options: { viewport: { width: 1440, height: 1000 } } },
    { name: 'ipad-webkit-landscape', type: webkit, options: { ...devices['iPad (gen 7) landscape'] } },
    { name: 'ipad-webkit-portrait', type: webkit, options: { ...devices['iPad (gen 7)'] } },
  ]
  // Can restrict a diagnostic rerun to one browser without changing the normal three-browser suite.
  const selected = process.argv.find(value => value.startsWith('--project='))?.split('=')[1]
  for (const config of configs.filter(item => !selected || item.name === selected)) {
    stage = `${config.name}: launch`
    const browser = await config.type.launch({ headless: true, ...config.launch })
    const context = await browser.newContext(config.options)
    let page = await context.newPage()
    const mediaFailures = [], answerLeaks = [], runtime = []
    const register = async target => {
      await observe(target)
      target.on('pageerror', error => runtime.push(error.name))
      target.on('response', response => {
        const url = new URL(response.url())
        if (url.pathname.startsWith('/kids/media/') && response.status() >= 400) mediaFailures.push(response.status())
        if (url.pathname.startsWith('/everyen/play') && /text\/html|text\/x-component/.test(response.headers()['content-type'] ?? '')) {
          // Activity.initial.answer is intentionally public local feedback. Quiz question answer
          // keys are private; bind the forbidden property to an authored question object.
          response.text().then(text => {
            const plain = text.replace(/\\"/g, '"')
            if (/"question[s]?"\s*:[\s\S]{0,500}"answer"\s*:/.test(plain) || /"promptAudio"\s*:[^{}]{0,1200}"answer"\s*:/.test(plain)) answerLeaks.push('serialized private quiz answer property')
          }).catch(() => {})
        }
      })
    }
    try {
      await register(page)
      stage = `${config.name}: actual login`
      await login(page, 'LEARNER_B', base)
      console.log(`PASS ${config.name}: normal private login`)
      await page.goto(`${base}/everyen/play`)
      stage = `${config.name}: normal parent gate and profile form`
      await page.getByRole('button', { name: '보호자와 프로필 보기', exact: true }).click()
      await gate(page)
      await page.getByLabel('부를 이름', { exact: true }).fill(`UI-${config.name.includes('portrait') ? '세로' : config.name.includes('landscape') ? '가로' : 'PC'}-${randomUUID().slice(0, 8)}`)
      await page.locator('dialog[open]').getByRole('checkbox', { name: /저는 아이의 보호자/ }).check()
      await page.getByRole('button', { name: '프로필 만들기', exact: true }).click()
      await expect(page.locator('dialog[open]')).toHaveCount(0)
      console.log(`PASS ${config.name}: normal parent-gated profile creation`)
      stage = `${config.name}: expanded home dock and spaces`
      await expandedHome(page, config)
      await frame(page)
      const output = resolve(__dirname, '../../../output/kids/expansion/live-ui')
      mkdirSync(output, { recursive: true })
      await page.screenshot({ path: resolve(output, `${config.name}-home.png`) })
      if (process.argv.includes('--home-only')) {
        results.push({ project: config.name, status: 'PASS', expandedDock: 6, worldTools: 4, openedAndClosed: 10, syntheticProfileRetained: true })
        console.log(JSON.stringify(results.at(-1)))
        continue
      }
      await page.getByRole('link', { name: '오늘 코스 시작', exact: true }).click()
      stage = `${config.name}: five raw placement responses`
      await expect(page.getByRole('dialog', { name: '처음 소리 여행', exact: true })).toHaveAttribute('open', '')
      await page.getByRole('button', { name: '평가 소리 듣기 시작', exact: true }).click()
      await expect(page.locator('.play-assessment .kids-answer')).toHaveCount(3)
      const level = bundle.islands[0].levels[0]
      const quiz = bundle.quizzes.find(item => item.unitId === level.unitIds.at(-1))
      for (let index = 0; index < 5; index++) {
        stage = `${config.name}: raw placement question ${index + 1}`
        const question = quiz.questions[index]
        const wrong = question.choices.find(word => word.word !== question.answer)
        await page.getByRole('button', { name: wrong.ko, exact: true }).click()
        await page.getByRole('button', { name: '다음 평가 소리', exact: true }).click()
      }
      stage = `${config.name}: placement receipt saved`
      await page.getByRole('button', { name: '소리 여행 홈으로', exact: true }).click()
      console.log(`PASS ${config.name}: actual placement receipt`)
      await page.getByRole('link', { name: '오늘 코스 시작', exact: true }).click()
      const course = bundle.courses[0]
      stage = `${config.name}: listen and trace`
      await begin(page, 'listen')
      await page.getByRole('button', { name: course.activities[0].target.ko, exact: true }).click()
      await page.getByRole('button', { name: '다음 활동', exact: true }).click()
      await begin(page, 'trace')
      const pad = page.getByRole('application'), box = await pad.boundingBox()
      assert.ok(box)
      await page.mouse.move(box.x + box.width * .65, box.y + box.height * .2); await page.mouse.down()
      for (const [x, y] of [[.45, .2], [.35, .35], [.5, .5], [.65, .65], [.55, .8], [.35, .8]]) await page.mouse.move(box.x + box.width * x, box.y + box.height * y, { steps: 3 })
      await page.mouse.up(); await expect(pad).toHaveAttribute('data-drawn', 'true')
      await page.getByRole('button', { name: '다음 활동', exact: true }).click()
      await expect(page.getByTestId('kids-activity-invitation')).toHaveAttribute('data-kind', 'initial')
      console.log(`PASS ${config.name}: first two activities saved`)
      stage = `${config.name}: new tab proves DB resume without session storage`
      const playedBeforeClose = await page.evaluate(() => window.__playLiveAudio.played.length)
      assert.ok(playedBeforeClose > 0)
      await page.close()
      page = await context.newPage(); await register(page)
      await page.goto(`${base}/everyen/play`)
      await page.getByRole('link', { name: '오늘 코스 이어하기', exact: true }).click()
      await expect(page.locator('.kids-activity-trail [data-done=true]')).toHaveCount(2)
      stage = `${config.name}: initial repeat and book`
      await begin(page, 'initial')
      console.log(`PASS ${config.name}: new tab resumed third activity`)
      await page.getByRole('button', { name: `글자 ${course.activities[2].answer}`, exact: true }).click()
      await page.getByRole('button', { name: '다음 활동', exact: true }).click()
      await begin(page, 'repeat')
      console.log(`PASS ${config.name}: initial saved`)
      await page.getByRole('button', { name: '녹음 없이 소리 내어 말했어요', exact: true }).click()
      await begin(page, 'book')
      console.log(`PASS ${config.name}: repeat saved without microphone`)
      const pages = course.activities[4].pages
      for (let index = 0; index < pages.length; index++) {
        stage = `${config.name}: book page ${index + 1}`
        await expect(page.locator('.kids-book-scene')).toHaveAttribute('data-book-ready', 'true')
        await expect.poll(() => page.locator('.kids-book-picture img').evaluate(image => image.naturalWidth)).toBeGreaterThan(0)
        const heard = await page.evaluate(() => window.__playLiveAudio.played.length)
        await page.getByRole('button', { name: '이 장면 읽어 주기', exact: true }).click()
        await expect.poll(() => page.evaluate(() => window.__playLiveAudio.played.length)).toBeGreaterThan(heard)
        const next = page.getByRole('button', { name: '다음 활동', exact: true })
        await next.click()
      }
      stage = `${config.name}: course completion scene`
      await expect(page.locator('.kids-complete')).toBeVisible()
      stage = `${config.name}: earned three stars`
      await expect(page.getByRole('img', { name: '이 코스 완료 별 3개', exact: true })).toBeVisible()
      await frame(page)
      await imagesReady(page)
      await page.screenshot({ path: resolve(output, `${config.name}-complete.png`) })
      await page.getByRole('link', { name: '섬으로 돌아가기', exact: true }).click()
      stage = `${config.name}: completed home state`
      await expect(page.getByRole('button', { name: '오늘 코스를 마쳤어요. 그림책 다시 읽기', exact: true })).toBeVisible()
      assert.deepEqual(mediaFailures, []); assert.deepEqual(answerLeaks, [])
      assert.deepEqual(await page.evaluate(() => window.__playLiveAudio.failed), [])
      // WebKit may report an unload-cancelled fetch from the deliberately closed tab.
      // Runtime errors are reported separately rather than silently counted as application success.
      results.push({ project: config.name, status: 'PASS', fiveActivities: true, newTabDbResume: true, realAudioPlayback: true, audioHttpErrors: mediaFailures.length, privateAnswerLeaks: answerLeaks.length, runtimeErrorNames: runtime, syntheticProfileRetained: true, microphoneVerified: false })
      console.log(JSON.stringify(results.at(-1)))
    } catch (error) {
      if (new URL(page.url()).pathname.startsWith('/everyen/play')) {
        const directory = resolve(__dirname, '../../../output/kids/expansion/live-ui')
        mkdirSync(directory, { recursive: true })
        await page.screenshot({ path: resolve(directory, `${config.name}-diagnostic.png`) }).catch(() => {})
        console.error(JSON.stringify({ stage, visibleControls: await page.locator('button:visible,a:visible').evaluateAll(elements => elements.map(element => element.getAttribute('aria-label')).filter(Boolean)).catch(() => []), alertCount: await page.getByRole('alert').count().catch(() => -1) }))
      }
      throw error
    } finally {
      // Native detached Audio objects can delay WebKit teardown on Windows. Dispose only
      // media observed by this test in its own context; no server or other process changes.
      for (const target of context.pages()) await target.evaluate(() => { for (const media of window.__playLiveAudio?.media ?? []) { media.pause(); media.removeAttribute('src'); media.load() } }).catch(() => {})
      await context.close(); await browser.close()
    }
  }
  assert.ok(results.length)
  console.log(JSON.stringify({ status: 'PASS', projects: results.length, evidence: 'real development browser/Auth/DB, no route or media mocks; no physical iPad/child usability/effect claim' }))
}
main().catch(error => { console.error(JSON.stringify({ status: 'FAIL', stage, completedProjects: results.length, error: error.name, summary: String(error.message).split('\n')[0].slice(0, 180), details: 'Credential-bearing call logs withheld' })); process.exitCode = 1 })

// apps/web/tests/e2e/kids-course.ipad.spec.ts
// Live development acceptance. Each explicit run creates one synthetic child per project;
// records are retained. Trace/video are off so login input values are not recorded.
import { readFileSync } from 'node:fs'
import { expect as baseExpect, test, type Page } from '@playwright/test'
import { KIDS_COURSES } from '../../src/app/kids/_data/catalog'
import { courseAssets } from '../../src/components/kids/contracts'

const accountFile = process.env.KIDS_QA_ACCOUNT_FILE
const expect = baseExpect.configure({ timeout: 30_000 })
const credentials = accountFile ? JSON.parse(readFileSync(accountFile, 'utf8')) as { email: string; password: string } : {
  email: process.env.KIDS_QA_EMAIL, password: process.env.KIDS_QA_PASSWORD,
}
test.use({ trace: 'off', video: 'off', screenshot: 'off' })

async function tabletFrame(page: Page) {
  const size = await page.evaluate(() => ({
    width: innerWidth, height: innerHeight,
    contentWidth: document.documentElement.scrollWidth,
    contentHeight: document.documentElement.scrollHeight,
  }))
  expect(size.contentWidth, 'Tablet stage must not scroll sideways').toBeLessThanOrEqual(size.width + 1)
  expect(size.contentHeight, 'One activity must fit the tablet screen').toBeLessThanOrEqual(size.height + 1)
  const controls = await page.locator('main button:visible, main a:visible').evaluateAll(elements => elements.map(element => {
    const { width, height } = element.getBoundingClientRect()
    return { label: element.getAttribute('aria-label'), width, height }
  }))
  for (const control of controls) {
    expect(control.width, `${control.label}: touch width`).toBeGreaterThanOrEqual(64)
    expect(control.height, `${control.label}: touch height`).toBeGreaterThanOrEqual(64)
  }
  const answers = page.locator('.kids-choices:visible .kids-answer')
  if (await answers.count() > 1) {
    const first = await answers.nth(0).boundingBox()
    const second = await answers.nth(1).boundingBox()
    expect(first && second).toBeTruthy()
    if (first && second) expect(second.x - first.x - first.width, 'Answer cards need finger space').toBeGreaterThanOrEqual(24)
  }
}

async function passParentGate(page: Page) {
  const gate = page.getByRole('dialog', { name: '보호자 확인' })
  const words = ['영', '하나', '둘', '셋', '넷', '다섯', '여섯', '일곱', '여덟', '아홉']
  const instruction = await gate.getByTestId('kids-gate-instruction').innerText()
  const sequence = instruction.split(' 순서로')[0].split(', ').map(word => words.indexOf(word))
  expect(sequence).toHaveLength(3)
  expect(sequence.every(value => value >= 0)).toBe(true)
  // A wrong adult sequence must not expose profile controls.
  for (const digit of [(sequence[0] + 1) % 10, sequence[1], sequence[2]]) await gate.getByRole('button', { name: `숫자 ${digit}`, exact: true }).click()
  await expect(gate.getByRole('status')).toBeVisible()
  await expect(page.getByLabel('부를 이름')).toHaveCount(0)
  for (const digit of sequence) await gate.getByRole('button', { name: `숫자 ${digit}`, exact: true }).click()
  await expect(gate).not.toBeVisible()
}

test('Kids live five-activity course survives closing its tab and completes with recorded audio', async ({ page, context }, testInfo) => {
  test.skip(!credentials.email || !credentials.password, 'Requires an explicitly configured development guardian account')
  test.setTimeout(300_000)
  const audioFailures: string[] = []
  const pageErrors: { message: string; page: number; at: number }[] = []
  const lifecycle: { event: string; page: number; at: number }[] = []
  const cancelled: { page: number; at: number; url: string }[] = []
  const usageSuccess: { page: number; at: number }[] = []
  let pageNumber = 0
  const observe = async (target: Page) => {
    const number = ++pageNumber
    target.setDefaultTimeout(30_000)
    target.setDefaultNavigationTimeout(90_000)
    // WebKit reports some cancelled fetch console errors as pageerror. Collect first;
    // only an independently observed unload cancellation may be classified below.
    target.on('pageerror', error => { pageErrors.push({ message: error.message, page: number, at: Date.now() }) })
    target.on('console', message => { if (message.text().startsWith('kids-qa-lifecycle:')) lifecycle.push({ event: message.text().slice('kids-qa-lifecycle:'.length), page: number, at: Date.now() }) })
    target.on('requestfailed', request => { if (/cancelled|canceled|ERR_ABORTED|NS_BINDING_ABORTED/i.test(request.failure()?.errorText ?? '')) cancelled.push({ page: number, at: Date.now(), url: request.url() }) })
    target.on('response', response => { if (new URL(response.url()).pathname === '/api/kids/usage' && response.status() === 200) usageSuccess.push({ page: number, at: Date.now() }) })
    target.on('response', response => { if (response.url().includes('/kids/media/') && response.status() >= 400) audioFailures.push(String(response.status())) })
    await target.addInitScript(() => {
      window.addEventListener('pagehide', () => console.debug('kids-qa-lifecycle:pagehide'))
      window.addEventListener('error', () => console.debug('kids-qa-lifecycle:window-error'))
      window.addEventListener('unhandledrejection', () => console.debug('kids-qa-lifecycle:unhandledrejection'))
      const nativePlay = HTMLMediaElement.prototype.play
      const state = { played: [] as string[], failed: [] as string[] }
      Object.assign(window, { __kidsAudio: state })
      HTMLMediaElement.prototype.play = function () {
        return nativePlay.call(this).then(() => { state.played.push(this.src) }, error => { if (error.name !== 'AbortError') state.failed.push(this.src); throw error })
      }
    })
  }
  await observe(page)
  await page.goto('/login?next=%2Feveryen%2Fplay')
  await page.locator('input[type=email]').fill(credentials.email!)
  await page.locator('input[type=password]').fill(credentials.password!)
  await page.locator('button[type=submit]').click()
  await page.waitForURL('**/everyen/play')
  await page.getByRole('button', { name: '보호자와 프로필 보기' }).click()
  await passParentGate(page)
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel('부를 이름').fill(`검증-${testInfo.project.name.includes('portrait') ? '세로' : testInfo.project.name.includes('landscape') ? '가로' : 'PC'}`)
  await dialog.getByRole('checkbox').check()
  await dialog.getByRole('button', { name: '프로필 만들기' }).click()
  await expect(dialog).not.toBeVisible()
  await expect(page.getByRole('link', { name: '오늘 코스 시작' })).toBeVisible()
  await expect(page.getByRole('list', { name: '오늘 코스의 다섯 활동' }).locator('li')).toHaveCount(5)
  const rewardsEnabled = await page.locator('.kids-wallet').count() > 0
  if (rewardsEnabled) await expect(page.locator('.kids-wallet')).toHaveAttribute('aria-label', '남은 별 0개')
  else await expect(page.getByRole('img', { name: 'Course stars: 0', exact: true })).toBeVisible()
  await tabletFrame(page)
  await expect.poll(() => page.locator('.kids-home-dock-cover img').evaluate(image => (image as HTMLImageElement).naturalWidth)).toBeGreaterThan(0)
  await page.screenshot({ path: testInfo.outputPath('kids-home.png') })
  const firstStop = page.locator('.kids-journey-node').first()
  await firstStop.click()
  await expect(firstStop).toHaveAttribute('data-speaking', 'true')
  await expect(page.locator('.kids-moru-home .kids-character')).toHaveAttribute('data-mood', 'wonder')
  await expect.poll(() => page.locator('.kids-moru-home [data-pose=wonder]').evaluate(image => (image as HTMLImageElement).naturalWidth)).toBeGreaterThan(0)
  await page.screenshot({ path: testInfo.outputPath('kids-home-listening.png'), animations: 'disabled' })
  await expect(firstStop).toHaveAttribute('data-speaking', 'false')
  await expect(page.locator('.kids-moru-home .kids-character')).toHaveAttribute('data-mood', 'welcome')
  await page.getByRole('button', { name: '그림책 다시 읽기', exact: true }).click()
  const earlyBook = page.getByRole('dialog', { name: 'Read the book again' })
  await expect(earlyBook.locator('.kids-book-picture img')).toBeVisible()
  if (rewardsEnabled) await expect(earlyBook.locator('.kids-book-scene')).toHaveAttribute('data-book-ready', 'true')
  await earlyBook.getByRole('button', { name: 'Close the book' }).click()
  await expect(page.getByRole('link', { name: '오늘 코스 시작' })).toBeVisible()
  if (rewardsEnabled) {
    // Merely opening/closing the book cannot earn its completion reward.
    await page.reload()
    await expect(page.locator('.kids-wallet')).toHaveAttribute('aria-label', '남은 별 0개')
  }
  await page.getByRole('button', { name: rewardsEnabled ? '핍의 방 꾸미기' : '핍의 방 미리보기' }).click()
  const room = page.getByRole('dialog', { name: rewardsEnabled ? '핍의 방' : "Peek at Pip's room", exact: true })
  if (rewardsEnabled) {
    await expect(room.getByTestId('kids-room-balance')).toHaveAttribute('aria-label', '쓸 수 있는 별 0개')
    await expect(room.locator('.kids-room-installed')).toHaveCount(0)
  } else await expect(room.getByRole('img', { name: 'Course stars: 0', exact: true })).toBeVisible()
  await room.getByRole('button', { name: rewardsEnabled ? '방 닫기' : 'Close the room' }).click()
  await page.getByRole('link', { name: '오늘 코스 시작' }).click()
  await expect(page.locator('.kids-activity-trail [role=listitem]')).toHaveCount(5)
  await expect(page.locator('.kids-activity-trail [aria-current=step]')).toHaveAttribute('data-kind', 'listen')

  // A short accidental tap cannot exit. Keyboard activation remains available.
  const exit = page.getByRole('button', { name: 'Leave the course' })
  await exit.click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await exit.press('Enter')
  await expect(page.getByRole('dialog', { name: '코스를 잠시 멈출까요?' })).toBeVisible()
  await page.getByRole('button', { name: '계속 놀기' }).click()
  const exitBounds = await exit.boundingBox()
  if (!exitBounds) throw new Error('Exit control is missing')
  await page.mouse.move(exitBounds.x + exitBounds.width / 2, exitBounds.y + exitBounds.height / 2)
  await page.mouse.down()
  await page.waitForTimeout(850) // The intentional hold interaction, not a loading workaround.
  await page.mouse.up()
  await expect(page.getByRole('dialog', { name: '코스를 잠시 멈출까요?' })).toBeVisible()
  await page.getByRole('button', { name: '계속 놀기' }).click()

  const begin = async (target: Page) => {
    const before = await target.evaluate(() => (window as unknown as { __kidsAudio: { played: string[] } }).__kidsAudio.played.length)
    await target.getByRole('button', { name: '안내 듣고 활동 시작' }).click()
    await expect.poll(() => target.evaluate(() => (window as unknown as { __kidsAudio: { played: string[] } }).__kidsAudio.played.length)).toBeGreaterThan(before)
  }
  const hear = async (target: Page, name: string, clip: string) => {
    const count = () => target.evaluate(file => (window as unknown as { __kidsAudio: { played: string[] } }).__kidsAudio.played.filter(src => src.endsWith(file)).length, `/${clip}.wav`)
    const before = await count()
    await target.getByRole('button', { name, exact: true }).click()
    await expect.poll(count).toBeGreaterThan(before)
  }
  await begin(page)
  await tabletFrame(page)
  await page.screenshot({ path: testInfo.outputPath('kids-listen.png') })
  await hear(page, '낱말 다시 듣기', 'sun')
  await hear(page, '달', 'sun')
  await expect(page.getByRole('button', { name: '달', exact: true })).toHaveAttribute('data-choice-state', 'retry')
  await expect(page.locator('.kids-guide .kids-character')).toHaveAttribute('data-mood', 'wonder')
  await expect(page.getByRole('button', { name: '낱말 다시 듣기' })).toBeFocused()
  await hear(page, '달', 'sun')
  await expect(page.getByRole('button', { name: '해', exact: true })).toHaveAttribute('data-choice-state', 'hint')
  await hear(page, '해', 'sun')
  await expect(page.locator('.kids-guide .kids-character')).toHaveAttribute('data-mood', 'happy')
  await page.getByRole('button', { name: '다음 활동' }).click()
  await begin(page)
  await tabletFrame(page)
  const pad = page.getByRole('application')
  const bounds = await pad.boundingBox()
  if (!bounds) throw new Error('Trace pad not visible')
  await page.mouse.move(bounds.x + bounds.width * .65, bounds.y + bounds.height * .2)
  await page.mouse.down()
  for (const [x, y] of [[.45, .2], [.35, .35], [.5, .5], [.65, .65], [.55, .8], [.35, .8]]) {
    await page.mouse.move(bounds.x + bounds.width * x, bounds.y + bounds.height * y, { steps: 3 })
  }
  await page.mouse.up()
  await expect(pad).toHaveAttribute('data-drawn', 'true')
  await page.screenshot({ path: testInfo.outputPath('kids-trace.png') })
  await page.getByRole('button', { name: '다음 활동' }).click()
  await expect(page.getByLabel('Activity 3 of 5')).toBeVisible()

  // A fresh tab has no sessionStorage. Only the authenticated DB cursor can resume it.
  await page.close()
  const resumed = await context.newPage()
  await observe(resumed)
  await resumed.goto('/everyen/play')
  await resumed.getByRole('link', { name: '오늘 코스 이어하기' }).click()
  await expect(resumed.getByLabel('Activity 3 of 5')).toBeVisible()
  await expect(resumed.locator('.kids-activity-trail [aria-current=step]')).toHaveAttribute('data-kind', 'initial')
  await expect(resumed.locator('.kids-activity-trail [data-done=true]')).toHaveCount(2)
  await begin(resumed)
  await tabletFrame(resumed)
  await resumed.screenshot({ path: testInfo.outputPath('kids-initial.png') })
  await hear(resumed, '글자 S', 'sun')
  await resumed.getByRole('button', { name: '다음 활동' }).click()
  await begin(resumed)
  await tabletFrame(resumed)
  await resumed.screenshot({ path: testInfo.outputPath('kids-repeat.png') })
  await hear(resumed, '해 듣고 따라 말하기', 'sun')
  await resumed.getByRole('button', { name: '녹음 없이 소리 내어 말했어요' }).click()
  await begin(resumed)
  await expect(resumed.locator('.kids-book-picture img')).toBeVisible()
  await tabletFrame(resumed)
  await resumed.screenshot({ path: testInfo.outputPath('kids-book.png') })
  await hear(resumed, 'sun 듣기', 'sun')
  await hear(resumed, 'moon 듣기', 'moon')
  await hear(resumed, '이 장면 읽어 주기', 'story')
  await resumed.getByRole('button', { name: '다음 활동' }).click()
  await expect(resumed.getByRole('heading', { name: '핍과 한 바퀴!' })).toBeVisible()
  await expect.poll(() => resumed.locator('.kids-complete [data-pose=happy]').evaluate(image => (image as HTMLImageElement).naturalWidth)).toBeGreaterThan(0)
  await expect(resumed.getByRole('img', { name: 'Course stars: 3', exact: true })).toBeVisible()
  await tabletFrame(resumed)
  await hear(resumed, '핍 인사 듣기', 'complete')
  await expect.poll(() => resumed.evaluate(() => (window as unknown as { __kidsAudio: { played: string[] } }).__kidsAudio.played.some(src => src.endsWith('/complete.wav')))).toBe(true)
  expect(await resumed.evaluate(() => (window as unknown as { __kidsAudio: { failed: string[] } }).__kidsAudio.failed)).toEqual([])
  expect(audioFailures).toEqual([])
  for (const asset of courseAssets(KIDS_COURSES[0])) expect((await context.request.get(asset)).ok(), asset).toBe(true)
  await resumed.screenshot({ path: testInfo.outputPath('kids-course-complete.png') })
  await resumed.getByRole('link', { name: '섬으로 돌아가기' }).click()
  await expect(resumed).toHaveURL(/\/everyen\/play$/)
  await resumed.reload()
  await expect(resumed.getByRole('button', { name: '오늘 코스를 마쳤어요. 그림책 다시 읽기' })).toBeVisible()
  if (rewardsEnabled) {
    // One completed course (3) plus the first completed book today (1).
    await expect(resumed.locator('.kids-wallet')).toHaveAttribute('aria-label', '남은 별 4개')
    await resumed.screenshot({ path: testInfo.outputPath('kids-b5-home-earned.png') })
  }
  await resumed.getByRole('button', { name: rewardsEnabled ? '핍의 방 꾸미기' : '핍의 방 미리보기' }).click()
  const completedRoom = resumed.getByRole('dialog', { name: rewardsEnabled ? '핍의 방' : "Peek at Pip's room", exact: true })
  if (rewardsEnabled) {
    await expect(completedRoom.getByTestId('kids-room-balance')).toHaveAttribute('aria-label', '쓸 수 있는 별 4개')
    await hear(resumed, '방 꾸미기 안내 듣기', 'room-intro')
    await completedRoom.getByTestId('kids-room-item-shell-seat').click()
    await expect(completedRoom.getByTestId('kids-room-balance')).toHaveAttribute('aria-label', '쓸 수 있는 별 4개')
    await hear(resumed, '별 3개로 조개 의자 구입', 'room-buy')
    await expect(completedRoom.getByTestId('kids-room-balance')).toHaveAttribute('aria-label', '쓸 수 있는 별 1개')
    await hear(resumed, '조개 의자 놓기', 'room-equipped')
    await expect(completedRoom.getByRole('img', { name: '조개 의자 놓여 있음' })).toBeVisible()
  } else await expect(completedRoom.getByRole('img', { name: 'Course stars: 3', exact: true })).toBeVisible()
  await resumed.screenshot({ path: testInfo.outputPath('kids-room.png') })
  await completedRoom.getByRole('button', { name: rewardsEnabled ? '방 닫기' : 'Close the room' }).click()
  if (rewardsEnabled) {
    await resumed.reload()
    await expect(resumed.locator('.kids-wallet')).toHaveAttribute('aria-label', '남은 별 1개')
    await resumed.getByRole('button', { name: '핍의 방 꾸미기' }).click()
    const savedRoom = resumed.getByRole('dialog', { name: '핍의 방', exact: true })
    await expect(savedRoom.getByRole('img', { name: '조개 의자 놓여 있음' })).toBeVisible()
    await expect(savedRoom.getByTestId('kids-room-item-shell-seat')).toHaveAttribute('aria-label', '조개 의자, 갖고 있음')
    await resumed.screenshot({ path: testInfo.outputPath('kids-b5-room-persisted.png') })
    await savedRoom.getByRole('button', { name: '방 닫기' }).click()
  }
  await resumed.getByRole('button', { name: '그림책 다시 읽기', exact: true }).click()
  await resumed.getByRole('dialog', { name: 'Read the book again' }).getByRole('button', { name: '다음 활동' }).click()
  await expect(resumed.getByRole('button', { name: '오늘 코스를 마쳤어요. 그림책 다시 읽기' })).toBeVisible()
  if (rewardsEnabled) {
    // Re-reading the same book on this KST day must not add another star.
    await resumed.reload()
    await expect(resumed.locator('.kids-wallet')).toHaveAttribute('aria-label', '남은 별 1개')
    const openGuardian = async () => {
      await resumed.getByRole('button', { name: '보호자 안내', exact: true }).click()
      await passParentGate(resumed)
      await expect(resumed.locator('.kids-guardian')).toBeVisible()
      return resumed.getByRole('dialog')
    }
    let guardian = await openGuardian()
    const report = resumed.locator('.kids-guardian')
    await expect(report.locator('.kids-guardian-evidence li')).toHaveCount(0)
    await expect(report.locator('.kids-guardian-evidence')).toContainText('아직 독립 퀴즈의 정답 기록이 없어요.')
    await expect(report.locator('.kids-guardian-records > div').filter({ has: resumed.locator('dt', { hasText: '완료한 코스' }) }).locator('dd')).toHaveText('1개')
    await expect(report.locator('.kids-guardian-records > div').filter({ has: resumed.locator('dt', { hasText: '끝까지 본 책' }) }).locator('dd')).toHaveText('1권')
    const recorded = await report.locator('.kids-guardian-records > div').filter({ has: resumed.locator('dt', { hasText: '기록된 활동 시간' }) }).locator('dd').innerText()
    expect(recorded).toMatch(/^(?:\d+분 )?\d+초$/)
    const parts = recorded.match(/\d+/g)!.map(Number)
    expect(parts.length === 2 ? parts[0] * 60 + parts[1] : parts[0]).toBeGreaterThan(0)
    await expect(report.getByRole('radio', { name: '30분', exact: true })).toBeChecked()
    await resumed.screenshot({ path: testInfo.outputPath('kids-b5-guardian-today.png') })
    await report.getByRole('button', { name: '지난주 월–일', exact: true }).click()
    await expect(report.locator('.kids-guardian-records > div').filter({ has: resumed.locator('dt', { hasText: '완료한 코스' }) }).locator('dd')).toHaveText('0개')
    await expect(report.locator('.kids-guardian-evidence li')).toHaveCount(0)
    await expect(report.locator('.kids-guardian-dates')).toContainText(' – ')
    await resumed.screenshot({ path: testInfo.outputPath('kids-b5-guardian-last-week.png') })
    await report.getByRole('button', { name: '오늘', exact: true }).click()
    for (const minutes of [15, 45, 30]) {
      await report.locator('.kids-guardian-settings label').filter({ hasText: `${minutes}분` }).click()
      await report.getByRole('button', { name: '사용 시간 저장', exact: true }).click()
      await expect(report.getByRole('status')).toHaveText(`하루 ${minutes}분으로 저장했어요.`)
      await report.locator('.kids-guardian-settings').scrollIntoViewIfNeeded()
      await resumed.screenshot({ path: testInfo.outputPath(`kids-b5-guardian-limit-${minutes}.png`) })
      await guardian.getByRole('button', { name: '닫기', exact: true }).click()
      await resumed.reload()
      guardian = await openGuardian()
      await expect(report.getByRole('radio', { name: `${minutes}분`, exact: true })).toBeChecked()
    }
    await guardian.getByRole('button', { name: '닫기', exact: true }).click()
    await expect(resumed.locator('.kids-wallet')).toHaveAttribute('aria-label', '남은 별 1개')
    expect(await resumed.evaluate(() => (window as unknown as { __kidsAudio: { failed: string[] } }).__kidsAudio.failed)).toEqual([])
    expect(audioFailures).toEqual([])
  } else await expect(resumed.getByRole('img', { name: 'Course stars: 3', exact: true })).toBeVisible()
  const width = await resumed.evaluate(() => ({ viewport: document.documentElement.clientWidth, content: document.documentElement.scrollWidth }))
  expect(width.content).toBeLessThanOrEqual(width.viewport)
  expect(lifecycle.filter(item => item.event === 'window-error' || item.event === 'unhandledrejection'), 'Actual window errors and unhandled rejections').toEqual([])
  await testInfo.attach('usage-navigation-diagnostics', { body: JSON.stringify({ pageErrors, lifecycle, cancelled: cancelled.map(item => ({ ...item, url: new URL(item.url).pathname })), usageSuccess }), contentType: 'application/json' })
  const usageURL = new URL('/api/kids/usage', process.env.PLAYWRIGHT_BASE_URL ?? 'http://localhost:3000')
  // Windows WebKit also emits a shortened URL-only console form. Both forms
  // still require the same pagehide, cancelled request and later successful tick.
  const unloadMessages = [
    `Fetch API cannot load ${usageURL.href} due to access control checks.`,
    `/${usageURL.host}${usageURL.pathname} due to access control checks.`,
  ]
  const unloadOnly = pageErrors.filter(error => {
    if (testInfo.project.name === 'chromium' || !unloadMessages.includes(error.message)) return false
    const hide = lifecycle.find(item => item.page === error.page && item.event === 'pagehide' && Math.abs(item.at - error.at) <= 2000)
    return !!hide && cancelled.some(item => item.page === error.page && new URL(item.url).pathname === '/api/kids/usage' && Math.abs(item.at - error.at) <= 2000) && usageSuccess.some(item => item.at > hide.at)
  })
  if (unloadOnly.length) await testInfo.attach('observed-webkit-unload-cancellations', { body: JSON.stringify({ count: unloadOnly.length, cancelled: cancelled.filter(item => new URL(item.url).pathname === '/api/kids/usage'), pagehide: lifecycle.filter(item => item.event === 'pagehide'), subsequentSuccessfulUsage: usageSuccess.length }), contentType: 'application/json' })
  expect(pageErrors.filter(error => !unloadOnly.includes(error)), 'Unresolved browser runtime errors').toEqual([])
  // Close the remaining page before context teardown; Windows WebKit may otherwise
  // leave its page/network cleanup waiting on each other after a navigation-heavy run.
  console.info('everyen-play-qa: learning assertions complete')
  await test.step('close the completed learning page', async () => { await resumed.close({ runBeforeUnload: false }) })
  console.info('everyen-play-qa: completed page closed')
})

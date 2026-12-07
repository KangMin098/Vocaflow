// apps/web/tests/e2e/kids-course.ipad.spec.ts
// Live development acceptance. Each explicit run creates one synthetic child per project;
// records are retained. Trace/video are off so login input values are not recorded.
import { readFileSync } from 'node:fs'
import { expect, test, type Page } from '@playwright/test'
import { KIDS_COURSES } from '../../src/app/kids/_data/catalog'
import { courseAssets } from '../../src/components/kids/contracts'

const accountFile = process.env.KIDS_QA_ACCOUNT_FILE
const credentials = accountFile ? JSON.parse(readFileSync(accountFile, 'utf8')) as { email: string; password: string } : {
  email: process.env.KIDS_QA_EMAIL, password: process.env.KIDS_QA_PASSWORD,
}
test.use({ trace: 'off', video: 'off' })

test('Kids live five-activity course survives closing its tab and completes with recorded audio', async ({ page, context }, testInfo) => {
  test.skip(!credentials.email || !credentials.password, 'Requires an explicitly configured development guardian account')
  test.setTimeout(120_000)
  const audioFailures: string[] = []
  const observe = async (target: Page) => {
    target.setDefaultTimeout(15_000)
    target.on('pageerror', error => { throw error })
    target.on('response', response => { if (response.url().includes('/kids/media/') && !response.ok()) audioFailures.push(String(response.status())) })
    await target.addInitScript(() => {
      const nativePlay = HTMLMediaElement.prototype.play
      const state = { played: [] as string[], failed: [] as string[] }
      Object.assign(window, { __kidsAudio: state })
      HTMLMediaElement.prototype.play = function () {
        return nativePlay.call(this).then(() => { state.played.push(this.src) }, error => { if (error.name !== 'AbortError') state.failed.push(this.src); throw error })
      }
    })
  }
  await observe(page)
  await page.goto('/login?next=%2Fkids')
  await page.locator('input[type=email]').fill(credentials.email!)
  await page.locator('input[type=password]').fill(credentials.password!)
  await page.locator('button[type=submit]').click()
  await page.waitForURL('**/kids')
  await page.getByRole('button', { name: '보호자와 프로필 보기' }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel('부를 이름').fill(`검증-${testInfo.project.name.includes('portrait') ? '세로' : testInfo.project.name.includes('landscape') ? '가로' : 'PC'}`)
  await dialog.getByRole('checkbox').check()
  await dialog.getByRole('button', { name: '프로필 만들기' }).click()
  await expect(dialog).not.toBeVisible()
  await expect(page.getByRole('link', { name: '오늘 코스 시작' })).toBeVisible()
  await page.screenshot({ path: testInfo.outputPath('kids-home.png') })
  await page.getByRole('link', { name: '오늘 코스 시작' }).click()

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
  await page.screenshot({ path: testInfo.outputPath('kids-listen.png') })
  await hear(page, '낱말 다시 듣기', 'sun')
  await hear(page, '해', 'sun')
  await page.getByRole('button', { name: '다음 활동' }).click()
  await begin(page)
  const pad = page.getByRole('application')
  const bounds = await pad.boundingBox()
  if (!bounds) throw new Error('Trace pad not visible')
  await page.mouse.move(bounds.x + bounds.width * .65, bounds.y + bounds.height * .2)
  await page.mouse.down()
  for (const [x, y] of [[.45, .2], [.35, .35], [.5, .5], [.65, .65], [.55, .8], [.35, .8]]) {
    await page.mouse.move(bounds.x + bounds.width * x, bounds.y + bounds.height * y, { steps: 3 })
  }
  await page.mouse.up()
  await page.getByRole('button', { name: '다음 활동' }).click()
  await expect(page.getByLabel('5개 활동 중 3번째')).toBeVisible()

  // A fresh tab has no sessionStorage. Only the authenticated DB cursor can resume it.
  await page.close()
  const resumed = await context.newPage()
  await observe(resumed)
  await resumed.goto('/kids')
  await resumed.getByRole('link', { name: '오늘 코스 이어하기' }).click()
  await expect(resumed.getByLabel('5개 활동 중 3번째')).toBeVisible()
  await begin(resumed)
  await hear(resumed, '글자 S', 'sun')
  await resumed.getByRole('button', { name: '다음 활동' }).click()
  await begin(resumed)
  await hear(resumed, '해 듣고 따라 말하기', 'sun')
  await resumed.getByRole('button', { name: '녹음 없이 소리 내어 말했어요' }).click()
  await begin(resumed)
  await expect(resumed.locator('.kids-book-picture img')).toBeVisible()
  await resumed.screenshot({ path: testInfo.outputPath('kids-book.png') })
  await hear(resumed, 'sun 듣기', 'sun')
  await hear(resumed, 'moon 듣기', 'moon')
  await hear(resumed, '이 장면 읽어 주기', 'story')
  await resumed.getByRole('button', { name: '다음 활동' }).click()
  await expect(resumed.getByRole('heading', { name: '핍과 한 바퀴!' })).toBeVisible()
  await hear(resumed, '핍 인사 듣기', 'complete')
  await expect.poll(() => resumed.evaluate(() => (window as unknown as { __kidsAudio: { played: string[] } }).__kidsAudio.played.some(src => src.endsWith('/complete.wav')))).toBe(true)
  expect(await resumed.evaluate(() => (window as unknown as { __kidsAudio: { failed: string[] } }).__kidsAudio.failed)).toEqual([])
  expect(audioFailures).toEqual([])
  for (const asset of courseAssets(KIDS_COURSES[0])) expect((await context.request.get(asset)).ok(), asset).toBe(true)
  await resumed.screenshot({ path: testInfo.outputPath('kids-course-complete.png') })
  await resumed.getByRole('link', { name: '섬으로 돌아가기' }).click()
  await expect(resumed).toHaveURL(/\/kids$/)
  await resumed.reload()
  await expect(resumed.getByRole('button', { name: '오늘 코스를 마쳤어요. 보호자 안내' })).toBeVisible()
  const width = await resumed.evaluate(() => ({ viewport: document.documentElement.clientWidth, content: document.documentElement.scrollWidth }))
  expect(width.content).toBeLessThanOrEqual(width.viewport)
})

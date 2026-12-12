// apps/web/tests/e2e/play-device.ipad.spec.ts
import { expect, test, type Page } from '@playwright/test'

async function guardian(page: Page) {
  await page.getByRole('button', { name: '보호자와 프로필 보기' }).click()
  const gate = page.getByRole('dialog', { name: '보호자 확인' })
  const names = ['영', '하나', '둘', '셋', '넷', '다섯', '여섯', '일곱', '여덟', '아홉']
  const sequence = (await gate.getByTestId('kids-gate-instruction').innerText()).split(' 순서로')[0].split(', ').map(word => names.indexOf(word))
  expect(sequence).toHaveLength(3)
  for (const digit of sequence) await gate.getByRole('button', { name: `숫자 ${digit}`, exact: true }).click()
  await expect(page.getByRole('dialog').getByRole('heading', { name: '보호자 안내', exact: true })).toBeVisible()
}

test('Play guardian checks real audio and handles microphone availability', async ({ page }, info) => {
  test.setTimeout(90_000)
  const errors: string[] = []
  page.on('pageerror', error => errors.push(error.message))
  await page.addInitScript(() => {
    const state = { requests: 0, stopped: 0, resolve: null as null | (() => void), reject: null as null | (() => void) }
    Object.assign(window, { __playDeviceQA: state })
    Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: { getUserMedia: () => {
      state.requests += 1
      return new Promise((resolve, reject) => {
        state.resolve = () => resolve({ getTracks: () => [{ stop: () => { state.stopped += 1 } }] })
        state.reject = () => reject(new DOMException('Denied for this QA scenario', 'NotAllowedError'))
      })
    } } })
  })
  const state = () => page.evaluate(() => {
    const qa = (window as unknown as { __playDeviceQA: { requests: number; stopped: number } }).__playDeviceQA
    return { requests: qa.requests, stopped: qa.stopped }
  })
  await page.goto('/everyen/play')
  await expect(page.getByRole('button', { name: '패드 준비 확인' })).toHaveCount(0)
  await guardian(page)
  const panel = page.getByRole('region', { name: '패드 준비 확인' })
  const toggle = panel.getByRole('button', { name: /패드 준비 확인/ })
  await expect(toggle).toHaveAttribute('aria-expanded', 'false')
  expect(await state()).toEqual({ requests: 0, stopped: 0 })
  await toggle.click()
  const heard = panel.getByRole('button', { name: '소리가 들려요', exact: true })
  await expect(heard).toBeDisabled()
  await panel.getByRole('button', { name: '안내 소리 듣기' }).click()
  await expect(heard).toBeEnabled()
  await expect(heard).toHaveAttribute('aria-pressed', 'false')
  await heard.click()
  await expect(heard).toHaveAttribute('aria-pressed', 'true')
  expect((await state()).requests).toBe(0)
  const supported = await page.evaluate(() => typeof MediaRecorder !== 'undefined')
  await panel.getByRole('button', { name: '녹음하기', exact: true }).click()
  if (supported) {
  await expect(panel.getByRole('button', { name: '마이크 허용 기다리는 중' })).toBeDisabled()
  await panel.getByRole('button', { name: '녹음 취소' }).click()
  await page.evaluate(() => (window as unknown as { __playDeviceQA: { resolve: () => void } }).__playDeviceQA.resolve())
  await expect.poll(state).toEqual({ requests: 1, stopped: 1 })
  await expect(panel.getByRole('button', { name: '녹음 다시 듣기' })).toHaveCount(0)
  await panel.getByRole('button', { name: '녹음하기', exact: true }).click()
  await page.evaluate(() => (window as unknown as { __playDeviceQA: { reject: () => void } }).__playDeviceQA.reject())
  await expect(panel.getByRole('status')).toContainText('마이크를 허용하지 않았어요')
  } else {
    await expect(panel.getByRole('status')).toContainText('이 브라우저는 녹음 기능을 제공하지 않아요')
    expect(await state()).toEqual({ requests: 0, stopped: 0 })
  }
  await panel.getByRole('button', { name: 'Android · Chrome' }).click()
  await expect(panel).toContainText('설치 및 바로가기 만들기')
  await panel.getByRole('button', { name: 'iPad · Safari' }).click()
  await expect(panel).toContainText('Safari의 공유')
  await panel.getByRole('heading', { name: '홈 화면에서 열기' }).scrollIntoViewIfNeeded()
  await page.screenshot({ path: info.outputPath('play-device-install.png') })
  await toggle.scrollIntoViewIfNeeded()
  await page.screenshot({ path: info.outputPath('play-device-sound.png') })
  for (const box of await panel.locator('button:visible').evaluateAll(buttons => buttons.map(button => { const rect = button.getBoundingClientRect(); return { width: rect.width, height: rect.height } }))) {
    expect(box.width).toBeGreaterThanOrEqual(64); expect(box.height).toBeGreaterThanOrEqual(64)
  }
  const width = await page.getByRole('dialog').evaluate(dialog => ({ client: dialog.clientWidth, content: dialog.scrollWidth }))
  expect(width.content).toBeLessThanOrEqual(width.client)
  await toggle.click()
  await toggle.click()
  await expect(panel.getByRole('button', { name: '소리가 들려요', exact: true })).toBeDisabled()
  expect(errors).toEqual([])
})

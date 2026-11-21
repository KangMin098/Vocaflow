// apps/web/tests/e2e-lineart/lineart-on.spec.ts
// 작업 L-4 ②–⑥ — 「라인아트 보기」 켬.
//   ② 켜면 그림이 그려지고 콘솔 오류 0
//   ③ 문장 클릭 · 이전/다음 문장 · 패널 ◀ ▶ 로 장면 · 줄이 바뀐다(서버가 준 줄 → 문장 표로 기대값 계산)
//   ④ 문장/단락/전체/따라하기 — 켬과 끔의 재생 흐름이 같다(결정적 가짜 음성으로 단계별 비교)
//   ⑤ 좁은 화면(390): 그림이 위에 붙는다 · 모션 감소: 정지 그림 · 숨김/화면 밖: rAF 멈춤
//   ⑥ 스펙 없는 책은 토글 · 청크 · API 호출이 없다
import { test, expect, request, type Browser, type BrowserContextOptions, type Page } from '@playwright/test'

import { NO_SPEC_BOOK_ID, seedReader, settleReader, type SeedReader } from './seed-reader'
import { endUtterance, installFakeTts } from './fake-tts'

let seed: SeedReader
let lineStarts: number[] = []
let sceneOfLine: string[] = []

test.beforeAll(async ({ browser }) => {
  test.setTimeout(300_000)
  seed = await seedReader(browser, 'lineart-on')
  // 서버 표(줄 → 화면 문장) — 같은 세션 쿠키로. 기대값 계산에 쓴다
  const rq = await request.newContext({ baseURL: process.env.PLAYWRIGHT_BASE_URL || 'http://localhost:3100', storageState: seed.statePath })
  const res = await rq.get(`/api/lineart/spec?text=${seed.textPath.split('/').pop()}`)
  expect(res.status()).toBe(200)
  const body = (await res.json()) as { ok: boolean; lineStarts: number[]; spec: { lines: Array<{ s: string }> } }
  lineStarts = body.lineStarts
  sceneOfLine = body.spec.lines.map((l) => l.s)
  await rq.dispose()
})

async function readerPage(browser: Browser, opts: { on: boolean; viewport?: { width: number; height: number }; extra?: BrowserContextOptions } = { on: true }): Promise<Page> {
  const ctx = await browser.newContext({
    baseURL: process.env.PLAYWRIGHT_BASE_URL || 'http://localhost:3100',
    storageState: seed.statePath,
    viewport: opts.viewport ?? { width: 1440, height: 900 },
    locale: 'ko-KR',
    timezoneId: 'Asia/Seoul',
    colorScheme: 'light',
    ...opts.extra,
  })
  const page = await ctx.newPage()
  await installFakeTts(page)
  if (opts.on) await page.addInitScript(() => { try { localStorage.setItem('vocaflow:lineart:on', '1') } catch { /* 무시 */ } })
  return page
}

async function open(page: Page) {
  await page.goto(`${seed.textPath}?mode=read`, { waitUntil: 'domcontentloaded', timeout: 120_000 })
  await settleReader(page)
}

const box = (page: Page) => page.getByTestId('lineart-stage-box')
const stageSvg = (page: Page) => page.locator('svg[data-lineart-stage]')

async function waitReady(page: Page) {
  await expect(page.locator('[data-lineart-panel="ready"]')).toBeVisible({ timeout: 60_000 })
  await expect(stageSvg(page)).toHaveCount(1)
}

/** 지금 재생 표시(aria-pressed) 중인 문장 id(0부터) — 없으면 null */
async function pressedSentence(page: Page): Promise<number | null> {
  const label = await page.locator('article button[aria-pressed="true"][aria-label^="문장 "]').first().getAttribute('aria-label', { timeout: 500 }).catch(() => null)
  const m = label?.match(/^문장 (\d+) 듣기$/)
  return m ? Number(m[1]) - 1 : null
}

function expectedLine(sentence: number): number {
  let ans = 0
  lineStarts.forEach((s, i) => { if (s <= sentence) ans = i })
  return ans
}

async function expectPictureAt(page: Page, sentence: number) {
  const line = expectedLine(sentence)
  await expect(box(page)).toHaveAttribute('data-line', String(line), { timeout: 5_000 })
  // 장면 전환 페이드(0.6초) 뒤 무대의 장면 이름
  await expect(stageSvg(page)).toHaveAttribute('data-scene', sceneOfLine[line]!, { timeout: 5_000 })
}

test.describe.serial('라인아트 켬', () => {
  test('② 켜면 그려지고 콘솔 오류 0 · 스위치 · 칩 · 저장', async ({ browser }) => {
    const page = await readerPage(browser, { on: false })
    const errors: string[] = []
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 200)) })
    page.on('pageerror', (e) => errors.push(`pageerror: ${e.message.slice(0, 200)}`))
    await open(page)

    expect(lineStarts.length).toBe(30)

    // 꺼짐: 토글 둘은 있고 패널은 없다
    const sw = page.getByRole('switch', { name: '라인아트 보기' })
    const chip = page.getByRole('button', { name: '라인아트', exact: true })
    await expect(sw).toHaveAttribute('aria-checked', 'false')
    await expect(chip).toHaveAttribute('aria-pressed', 'false')
    await expect(page.locator('[data-lineart-panel]')).toHaveCount(0)

    await sw.click()
    await waitReady(page)
    await expect(chip).toHaveAttribute('aria-pressed', 'true')
    await expect(stageSvg(page)).toHaveAttribute('data-scene', 'london78')
    await expect(page.getByTestId('lineart-scene-title')).toContainText('런던')
    expect(await page.evaluate(() => localStorage.getItem('vocaflow:lineart:on'))).toBe('1')
    // 두 단: 그림이 본문 왼쪽
    const pic = await box(page).boundingBox()
    const art = await page.locator('article').first().boundingBox()
    expect(pic && art && pic.x + pic.width <= art.x + 1).toBeTruthy()
    expect(pic!.width / pic!.height).toBeCloseTo(4 / 3, 1)
    await page.waitForTimeout(1500)
    await page.screenshot({ path: 'test-results/lineart/on-desktop.png' })

    // 칩으로 끄면 패널이 사라지고 본문은 그대로 있다
    await chip.click()
    await expect(page.locator('[data-lineart-panel]')).toHaveCount(0)
    await expect(page.locator('article .reading-prose').first()).toBeVisible()
    await chip.click()
    await waitReady(page)

    expect(errors).toEqual([])
  })

  test('③ 문장 클릭 · 이전/다음 문장 · 패널 ◀ ▶ 가 그림을 옮긴다', async ({ browser }) => {
    const page = await readerPage(browser)
    await open(page)
    await waitReady(page)

    // 문장 클릭 — 장면 경계를 넘나든다(뒤로 · 앞으로 · 같은 장면 안)
    for (const sid of [4, 12, 2, 20, 9, 28, 24, 0]) {
      await page.getByRole('button', { name: `문장 ${sid + 1} 듣기`, exact: true }).click()
      await expect.poll(() => pressedSentence(page)).toBe(sid)
      await expectPictureAt(page, sid)
    }

    // 플레이어 다음/이전 문장 — 문장 7 부터 차례로
    await page.getByRole('button', { name: '문장 8 듣기', exact: true }).click()
    await expectPictureAt(page, 7)
    const player = page.getByRole('region', { name: '오디오 플레이어' })
    for (const want of [8, 9, 10]) {
      await player.getByRole('button', { name: '다음 문장' }).click()
      await expect.poll(() => pressedSentence(page)).toBe(want)
      await expectPictureAt(page, want)
    }
    await player.getByRole('button', { name: '이전 문장' }).click()
    await expect.poll(() => pressedSentence(page)).toBe(9)
    await expectPictureAt(page, 9)

    // 마이완드 구출 줄(문장 8)은 페이드 없이 앞 장면 상태를 재적용한 끝 상태로 섰다
    // 패널 ◀ ▶ — 소리와 무관하게 그림만 넘긴다(원어민 성우처럼 문장 표시가 없을 때의 길)
    const before = Number(await box(page).getAttribute('data-line'))
    await page.getByRole('button', { name: '다음 그림' }).click()
    await expect(box(page)).toHaveAttribute('data-line', String(before + 1))
    await page.getByRole('button', { name: '이전 그림' }).click()
    await page.getByRole('button', { name: '이전 그림' }).click()
    await expect(box(page)).toHaveAttribute('data-line', String(before - 1))
    await expect(stageSvg(page)).toHaveAttribute('data-scene', sceneOfLine[before - 1]!)
  })

  test('④ 문장/단락/전체/따라하기 — 켬과 끔의 재생 흐름이 같다', async ({ browser }) => {
    test.setTimeout(240_000)
    const run = async (on: boolean) => {
      const page = await readerPage(browser, { on })
      await open(page)
      if (on) await waitReady(page)
      const player = page.getByRole('region', { name: '오디오 플레이어' })
      const modes = player.getByRole('tablist', { name: '듣기 모드' })
      const trace: Record<string, Array<string>> = {}
      for (const mode of ['문장', '단락', '전체', '따라하기']) {
        const t: string[] = []
        const snap = async (tag: string) => {
          const id = await pressedSentence(page)
          const play = await player.getByRole('button', { name: /^(재생|일시정지)$/ }).first().getAttribute('aria-label')
          t.push(`${tag}:${id}:${play}`)
          if (on && id !== null) await expectPictureAt(page, id)
        }
        // 눌 수 없는 단추(멈춘 뒤의 이전/다음)는 누르지 않고 「꺼짐」으로 기록한다 — 그것도 비교 대상이다
        const press = async (name: string) => {
          const b = player.getByRole('button', { name }).first()
          if ((await b.count()) === 0) { t.push(`${name}:absent`); return }
          if (!(await b.isEnabled())) { t.push(`${name}:disabled`); return }
          await b.click({ timeout: 5_000 })
          await page.waitForTimeout(200)
        }
        await modes.getByRole('tab', { name: mode }).click()
        await expect(modes.getByRole('tab', { name: mode })).toHaveAttribute('aria-selected', 'true')
        await press('재생')
        await snap('play')
        for (let k = 0; k < 3; k++) {
          await endUtterance(page)
          if (mode === '따라하기') await press('다음 문장')
          await snap(`end${k}`)
        }
        if (mode !== '따라하기') {
          await press('다음 문장')
          await snap('next')
          await press('이전 문장')
          await snap('prev')
        }
        // 다음 모드 전에 멈춘다(일시정지 → 정지 상태로 두지 않고 문장 하나 끝까지)
        const pause = player.getByRole('button', { name: '일시정지' })
        if (await pause.count()) await pause.first().click()
        trace[mode] = t
      }
      await page.context().close()
      return trace
    }
    const off = await run(false)
    const on = await run(true)
    test.info().annotations.push({ type: 'trace-off', description: JSON.stringify(off) })
    expect(on).toEqual(off)
    // 흐름이 실제로 움직였는지(전부 null 이면 비교가 무의미)
    expect(Object.values(off).flat().filter((s) => !s.includes(':null:')).length).toBeGreaterThan(8)
  })

  test('⑤-a 좁은 화면(390) — 그림이 위에 붙고 스크롤해도 남는다', async ({ browser }) => {
    const page = await readerPage(browser, { on: true, viewport: { width: 390, height: 844 } })
    await open(page)
    await waitReady(page)
    const b1 = (await box(page).boundingBox())!
    expect(b1.width).toBeLessThanOrEqual(390)
    expect(b1.height).toBeLessThanOrEqual(844 * 0.37) // 그림은 화면 높이의 36% 안
    await page.waitForTimeout(1200)
    await page.screenshot({ path: 'test-results/lineart/on-mobile.png' })
    await page.mouse.wheel(0, 2400)
    await page.waitForTimeout(600)
    const b2 = (await box(page).boundingBox())!
    // 스크롤해도 그림은 고정 머리 아래 위쪽에 붙어 있고, 아래 절반 이상은 본문이다
    expect(b2.y).toBeGreaterThanOrEqual(0)
    expect(b2.y + b2.height).toBeLessThan(844 * 0.6)
    const prose = await page.locator('article .reading-prose').first().boundingBox()
    expect(prose!.y + prose!.height).toBeGreaterThan(844 * 0.6)
    // 위로 붙은 그림 아래로 본문이 이어서 보인다
    await page.getByRole('button', { name: '문장 13 듣기', exact: true }).click()
    await expectPictureAt(page, 12)
    await page.screenshot({ path: 'test-results/lineart/on-mobile-scrolled.png' })
  })

  test('⑤-b 모션 감소 — 정지 그림(rAF 없음) · 줄은 그대로 따라간다', async ({ browser }) => {
    const page = await readerPage(browser, { on: true, extra: { reducedMotion: 'reduce' } })
    await open(page)
    await waitReady(page)
    await expect(box(page)).toHaveAttribute('data-still', 'true')
    await expect(box(page)).toHaveAttribute('data-running', 'false')
    await page.getByRole('button', { name: '문장 11 듣기', exact: true }).click()
    await expectPictureAt(page, 10)
  })

  test('⑤-c 탭 숨김 · 화면 밖이면 rAF 를 멈추고 돌아오면 다시 돈다', async ({ browser }) => {
    const page = await readerPage(browser)
    await open(page)
    await waitReady(page)
    await expect(box(page)).toHaveAttribute('data-running', 'true')
    // rAF 호출 수로도 확인
    const rafCount = () => page.evaluate(() => new Promise<number>((resolve) => {
      let n = 0
      const orig = window.requestAnimationFrame.bind(window)
      const patched = (cb: FrameRequestCallback) => { n++; return orig(cb) }
      window.requestAnimationFrame = patched
      setTimeout(() => { window.requestAnimationFrame = orig; resolve(n) }, 500)
    }))
    expect(await rafCount()).toBeGreaterThan(5)

    await page.evaluate(() => {
      Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' })
      document.dispatchEvent(new Event('visibilitychange'))
    })
    await expect(box(page)).toHaveAttribute('data-running', 'false')
    await page.evaluate(() => {
      Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'visible' })
      document.dispatchEvent(new Event('visibilitychange'))
    })
    await expect(box(page)).toHaveAttribute('data-running', 'true')

    // 화면 밖(IntersectionObserver) — 그림 칸을 잠시 접는다
    await page.evaluate(() => { (document.querySelector('aside[aria-label="라인아트 그림"]') as HTMLElement).style.display = 'none' })
    await expect(box(page)).toHaveAttribute('data-running', 'false')
    expect(await rafCount()).toBeLessThanOrEqual(2)
    await page.evaluate(() => { (document.querySelector('aside[aria-label="라인아트 그림"]') as HTMLElement).style.display = '' })
    await expect(box(page)).toHaveAttribute('data-running', 'true')
  })

  test('⑦ 장면 표본 캡처(보고용 · 판정 아님) — 장면마다 배우가 그려진다', async ({ browser }) => {
    test.setTimeout(180_000)
    const page = await readerPage(browser)
    await open(page)
    await waitReady(page)
    // 장면마다 첫 줄 문장을 눌러 4초 뒤 그림 칸만 찍는다. 배우(사람 · 말)가 무대에 1명 이상 있어야 한다
    const firstLineOfScene = new Map<string, number>()
    sceneOfLine.forEach((sc, i) => { if (!firstLineOfScene.has(sc)) firstLineOfScene.set(sc, i) })
    for (const [scene, line] of firstLineOfScene) {
      const sid = lineStarts[line]!
      await page.getByRole('button', { name: `문장 ${sid + 1} 듣기`, exact: true }).click()
      await expect(stageSvg(page)).toHaveAttribute('data-scene', scene)
      await page.waitForTimeout(4000)
      expect(await stageSvg(page).locator('[data-actor]').count(), scene).toBeGreaterThan(0)
      await box(page).screenshot({ path: `test-results/lineart/scene-${String(line).padStart(2, '0')}-${scene}.png` })
    }
  })

  test('⑥ 스펙 없는 책 — 토글 · 라인아트 청크 · API 호출이 없다', async ({ browser }) => {
    test.setTimeout(300_000)
    const other = await seedReader(browser, 'lineart-nospec', NO_SPEC_BOOK_ID)
    const ctx = await browser.newContext({
      baseURL: process.env.PLAYWRIGHT_BASE_URL || 'http://localhost:3100',
      storageState: other.statePath,
      viewport: { width: 1440, height: 900 },
    })
    const page = await ctx.newPage()
    await page.addInitScript(() => { try { localStorage.setItem('vocaflow:lineart:on', '1') } catch { /* 무시 */ } })
    const lineartRequests: string[] = []
    page.on('request', (r) => { if (/lineart/i.test(r.url())) lineartRequests.push(r.url()) })
    await page.goto(`${other.textPath}?mode=read`, { waitUntil: 'domcontentloaded', timeout: 120_000 })
    await settleReader(page)
    await expect(page.locator('[data-lineart-toggle]')).toHaveCount(0)
    await expect(page.locator('[data-lineart-panel]')).toHaveCount(0)
    expect(lineartRequests).toEqual([])
    await ctx.close()
  })
})

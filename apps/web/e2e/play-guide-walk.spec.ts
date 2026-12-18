// apps/web/e2e/play-guide-walk.spec.ts
// UI FIXTURE ONLY — 앱 지시 2 끝 기준의 아이 걷기를 패드(1180×820 · 820×1180)에서 실제 GuideBookFlow 로 지난다:
// 핍이랑(한국어 소리 없이) 열기 → 듣기로 읽기 → 짚기(세기) → 나란히 보기 → 잇기 → 끝 → 받아쓰기, 그리고 내 책장 다시 읽기.
// 계정·DB·서버 없음(모든 요청을 route 로 채운다). 실제 로그인·DB 기록은 이 시험의 범위가 아니다.
// 실행: pnpm exec playwright test -c e2e/play-guide-walk.config.ts
import { test, expect, type Page } from '@playwright/test'
import { createRequire } from 'node:module'
import { existsSync, mkdirSync, readFileSync } from 'node:fs'
import path from 'node:path'

const web = path.resolve(__dirname, '..'), root = path.resolve(web, '../..')
const requireTool = createRequire(path.join(web, 'package.json'))
const shotDir = path.join(root, 'output/play-guide-walk', process.env.PLAY_GUIDE_WEBKIT === '1' ? 'webkit' : '')
const MIME: Record<string, string> = { '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.woff2': 'font/woff2' }
let script: string, css: string

test.use({ trace: 'off', video: 'off', screenshot: 'off' })
test.beforeAll(async () => {
  const { build } = requireTool(requireTool.resolve('esbuild', { paths: [path.join(root, 'node_modules/.pnpm/node_modules')] })) as { build: (options: Record<string, unknown>) => Promise<{ outputFiles: { text: string; path: string }[] }> }
  const shim = path.join(web, 'tests/e2e/fixtures/kids-curriculum-shims.tsx')
  // 클라이언트가 묶어 가는 서버 전용 모듈(node:*)은 브라우저에서 쓰이지 않는다 — 빈 대역으로 채운다
  const nodeStub = { name: 'node-stub', setup(b: { onResolve: (o: { filter: RegExp }, f: (a: { path: string }) => unknown) => void; onLoad: (o: { filter: RegExp; namespace: string }, f: () => unknown) => void }) {
    b.onResolve({ filter: /^node:/ }, args => ({ path: args.path, namespace: 'node-stub' }))
    b.onLoad({ filter: /.*/, namespace: 'node-stub' }, () => ({ contents: 'export class AsyncLocalStorage { run(_s, f) { return f() } getStore() { return undefined } }; export default {}', loader: 'js' }))
  } }
  // Next가 치환하는 공개 저장소 원점만 실제 음성 픽스처에서 가져온다.
  const entry = path.join(__dirname, 'play-guide-walk-entry.tsx')
  const origin = readFileSync(entry, 'utf8').match(/https:\/\/[\w-]+\.supabase\.co(?=\/storage\/v1\/object\/public\/play-book-audio\/)/)?.[0]
  if (!origin) throw new Error('이끎 음성 픽스처의 공개 저장소 주소가 없습니다.')
  const result = await build({ plugins: [nodeStub], entryPoints: [entry], outfile: 'play-guide-walk.js', bundle: true, write: false, format: 'iife', jsx: 'automatic', loader: { '.webp': 'file', '.png': 'file' }, alias: { '@': path.join(web, 'src'), 'next/image': shim, 'next/link': shim, 'next/navigation': shim, '@/lib/analytics/client': shim, 'server-only': shim }, define: { 'process.env.NEXT_PUBLIC_SUPABASE_URL': JSON.stringify(origin), 'process.env.NODE_ENV': '"development"' } })
  script = result.outputFiles.find(file => file.path.endsWith('.js'))!.text
  css = 'html,body{margin:0;padding:0}button,input{font:inherit}button{cursor:pointer}*{box-sizing:border-box}.kids-sr,.sr-only{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)}'
    + ['kids.css', 'kids-tablet.css'].map(name => readFileSync(path.join(web, 'src/components/kids', name), 'utf8')).join('\n')
    + result.outputFiles.filter(file => file.path.endsWith('.css')).map(file => file.text).join('\n')
  mkdirSync(shotDir, { recursive: true })
})

async function open(page: Page, errors: string[], fixture: '' | 'collection' | 'collection-retry' | 'shelf-long' | 'shelf' | 'reread' | 'stem' | 'focus' | 'today' | 'today-alone' | 'today-long') {
  page.on('pageerror', error => errors.push(error.message))
  await page.route('**/*', async route => {
    const url = new URL(route.request().url())
    if (url.pathname === '/') return route.fulfill({ contentType: 'text/html', body: `<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>${css}</style></head><body><div id="root"></div></body></html>` })
    const file = path.join(web, 'public', decodeURIComponent(url.pathname))
    if (existsSync(file)) return route.fulfill({ contentType: MIME[path.extname(file)] ?? 'application/octet-stream', body: readFileSync(file) })
    return route.fulfill({ status: 404, body: '' })
  })
  await page.goto(fixture ? `/?fixture=${fixture}` : '/')
  await page.addScriptTag({ content: script })
  if (fixture === 'collection' || fixture === 'collection-retry') return
  if (fixture.startsWith('shelf')) await page.getByRole('button', { name: 'Birds 다시 읽기' }).click()
  if (fixture.startsWith('today')) await page.locator('[data-destination="today-book"]').click()
  await expect(page.locator('.play-guide-flow')).toBeVisible()
}

/** 아이에게 보이는 글(화면 낭독 전용·aria-hidden·어른 띠 제외)에 한글이 있으면 그 글 */
async function visibleHangul(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const out: string[] = []
    const flow = document.querySelector('.play-guide-flow')!
    for (const pseudo of ['::before', '::after']) {
      const label = getComputedStyle(flow, pseudo).content
      if (/[가-힣]/.test(label)) out.push(label)
    }
    const walker = document.createTreeWalker(flow, NodeFilter.SHOW_TEXT)
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const el = n.parentElement!
      if (el.closest('.kids-sr,[aria-hidden="true"],.guide-band')) continue
      const style = getComputedStyle(el)
      if (style.display === 'none' || style.visibility === 'hidden' || !el.getClientRects().length) continue
      if (/[가-힣]/.test(n.textContent ?? '')) out.push((n.textContent ?? '').trim())
    }
    return out
  })
}

test('긴 책 · 읽은 범위에서 쪽을 오가고 다시 열어도 책갈피만 남는다', async ({ page }) => {
  const errors: string[] = []
  await page.setViewportSize({ width: 390, height: 700 })
  await open(page, errors, 'today-long')
  const reader = page.locator('.guide-reader')
  await expect(reader.locator('.reader-page-position')).toHaveText('1 / 18')
  const mark = reader.getByRole('button', { name: '이 쪽 책갈피' })
  const trigger = reader.getByRole('button', { name: /^그림으로 쪽 찾기/ })
  const panel = reader.getByRole('dialog', { name: '그림으로 쪽 찾기' })
  await mark.click()
  for (let i = 1; i < 16; i++) await reader.getByRole('button', { name: '다음 쪽' }).click()
  await trigger.click()
  await expect(panel.locator('[aria-current="page"]')).toBeInViewport()
  await expect(panel.getByRole('button', { name: '18쪽', exact: true })).toHaveCount(0)
  await panel.getByRole('button', { name: '1쪽, 책갈피', exact: true }).click()
  await expect(mark).toHaveAttribute('aria-pressed', 'true')
  await trigger.click()
  await panel.getByRole('button', { name: '16쪽', exact: true }).click()
  await expect(trigger).toHaveAccessibleName('그림으로 쪽 찾기, 18쪽 중 16쪽')
  await open(page, errors, 'today-long')
  await expect(mark).toHaveAttribute('aria-pressed', 'true')
  await trigger.click()
  await expect(panel.getByRole('button', { name: '16쪽', exact: true })).toHaveCount(0)
  await panel.getByRole('button', { name: '쪽 목록 닫기' }).click()
  await mark.click()
  await expect(mark).toHaveAttribute('aria-pressed', 'false')
  expect(errors).toEqual([])
})

test('첫 화면에서 읽는 방식과 본문, 쪽 이동이 가려지지 않는다', async ({ page }) => {
  const errors: string[] = []
  await page.setViewportSize({ width: 390, height: 844 })
  await open(page, errors, 'today')
  const reader = page.locator('.guide-reader')
  await reader.locator('.guide-reader-picture').evaluate(el => (el as HTMLImageElement).decode())
  for (const [width, height] of [[390, 844], [320, 568], [820, 820], [360, 740]]) {
    await page.setViewportSize({ width, height })
    await expect.poll(() => reader.evaluate(el => {
      const rect = (selector: string) => el.querySelector(selector)!.getBoundingClientRect()
      const art = rect('.guide-reader-picture')
      const text = rect('.guide-reader-text')
      const primary = rect('.reader-primary')
      const modes = rect('.guide-reader-modes')
      return modes.top >= 80 && modes.bottom <= art.top && art.height >= 108 && art.bottom <= text.top
        && text.bottom <= primary.top && primary.bottom <= innerHeight
        && el.closest('.play-guide-flow')!.scrollWidth <= innerWidth
    })).toBe(true)
    expect(await smallTargets(page)).toEqual([])
  }
  expect(errors).toEqual([])
})

test('그림 쪽 목록 · 돌아보기와 책갈피는 질문이나 완료를 열지 않는다', async ({ page }) => {
  const errors: string[] = []
  await page.setViewportSize({ width: 390, height: 844 })
  await open(page, errors, 'today')
  const reader = page.locator('.guide-reader')
  const position = reader.locator('.reader-primary .reader-page-position')
  await expect(position).toHaveText('1 / 2')
  await expect(position.locator('i')).toHaveAttribute('style', /width: 50%/)
  const mark = reader.getByRole('button', { name: '이 쪽 책갈피' })
  const trigger = reader.getByRole('button', { name: /^그림으로 쪽 찾기/ })
  const panel = reader.getByRole('dialog', { name: '그림으로 쪽 찾기' })
  await mark.click()
  await expect(mark).toHaveAttribute('aria-pressed', 'true')
  await reader.getByRole('button', { name: '다음 쪽' }).click()
  await expect(position).toHaveText('2 / 2')
  await expect(position.locator('i')).toHaveAttribute('style', /width: 100%/)
  await expect(mark).toHaveAttribute('aria-pressed', 'false')
  await trigger.click()
  await expect(panel.locator('[aria-current="page"]')).toBeFocused()
  expect(await smallTargets(page)).toEqual([])
  expect(await visibleHangul(page)).toEqual([])
  await page.screenshot({ path: path.join(shotDir, 'pages-390.png') })
  await page.keyboard.press('Escape')
  await expect(trigger).toBeFocused()
  await trigger.click()
  await panel.getByRole('button', { name: '1쪽, 책갈피' }).click()
  await expect(mark).toHaveAttribute('aria-pressed', 'true')
  await expect(reader.getByRole('button', { name: '앞 쪽' })).toBeDisabled()
  await trigger.click()
  await panel.getByRole('button', { name: '2쪽' }).click()
  await expect(reader.getByRole('button', { name: '질문으로' })).toBeVisible()
  expect(await page.evaluate(() => (window as unknown as { __walk: { saves: unknown[] } }).__walk.saves.length)).toBe(0)
  expect(errors).toEqual([])
})

test('낭독이 멎으면 자동으로 넘어가지 않고 같은 소리부터 재시도한다', async ({ page }) => {
  const errors: string[] = []
  await page.clock.install()
  await open(page, errors, 'today')
  const reader = page.locator('.guide-reader')
  await expect(reader).toHaveAttribute('data-mode', 'listen')
  await page.evaluate(() => {
    const Native = window.Audio
    window.Audio = function (src: string) {
      const audio = new Native()
      audio.play = () => {
        document.body.dataset.clips = JSON.stringify([...JSON.parse(document.body.dataset.clips ?? '[]'), src])
        return new Promise<void>(() => {})
      }
      return audio
    } as unknown as typeof Audio
  })
  await reader.getByRole('button', { name: '이 쪽 다시 듣기', exact: true }).click()
  const clips = () => page.evaluate(() => JSON.parse(document.body.dataset.clips ?? '[]') as string[])
  await expect.poll(clips).toHaveLength(1)
  const [first] = await clips()
  expect(first).toBeTruthy()
  await page.clock.fastForward(500)
  await expect(reader.getByRole('button', { name: '소리 준비 중' })).toBeDisabled()
  await expect(reader.getByRole('button', { name: '재생 멈추기' })).toBeEnabled()
  await page.clock.fastForward(30_500)
  const retry = reader.getByRole('button', { name: '끊긴 소리부터 다시 듣기' })
  await expect(retry).toBeVisible()
  await expect(reader.getByRole('button', { name: '소리 준비 중' })).toHaveCount(0)
  expect(await clips()).toEqual([first])
  await retry.click()
  await expect.poll(clips).toEqual([first, first])
  await expect(retry).toBeHidden()
  expect(errors).toEqual([])
})

for (const scenario of ['today', 'today-alone', 'today-help'] as const) {
  test(`오늘의 책 · 공통 읽기에서 첫 응답까지 · ${scenario}`, async ({ page }) => {
    const errors: string[] = []
    const early = scenario === 'today'
    await page.setViewportSize({ width: early ? 390 : 1180, height: early ? 844 : 820 })
    await open(page, errors, early ? 'today' : 'today-alone')
    const reader = page.locator('.guide-reader')
    await expect(reader).toHaveAttribute('data-mode', early ? 'listen' : 'alone')
    await expect(reader.getByRole('button', { name: '읽기 설정' })).toBeVisible()
    if (early) {
      expect(await visibleHangul(page)).toEqual([])
      await expect(reader.getByRole('radio', { name: '혼자 읽기' })).toHaveCount(0)
      const primary = reader.getByRole('group', { name: '쪽 이동과 재생' })
      async function checkRow() {
        for (const width of [320, 360, 390, 820, 1180]) {
          await page.setViewportSize({ width, height: 844 })
          const sentence = reader.locator('.guide-reader-text button')
          await expect(sentence).toHaveCount(1)
          await expect(sentence).toHaveText('Look at the tree.')
          expect(await sentence.evaluate(el => {
            const words = [...el.querySelectorAll('span')].map(word => word.getBoundingClientRect())
            const size = parseFloat(getComputedStyle(el).fontSize)
            return el.clientWidth >= 64 && el.clientHeight >= 64 && words.length === 4 &&
              words.every((word, i) => !i || word.top !== words[i - 1].top ||
                word.left - words[i - 1].right < size)
          })).toBe(true)
          const boxes = await primary.locator('button').evaluateAll(nodes => nodes.map(node => {
            const { top, left, right, width, height } = node.getBoundingClientRect()
            return { top, left, right, width, height }
          }))
          expect(boxes.length).toBeGreaterThanOrEqual(3)
          expect(boxes.every((box, i) => box.top === boxes[0].top && box.width >= 64 && box.height >= 64
            && box.left >= (i ? boxes[i - 1].right : 0) && box.right <= width)).toBe(true)
        }
        await page.setViewportSize({ width: 390, height: 844 })
      }
      await checkRow()
      await reader.getByRole('radio', { name: '따라 읽기' }).click()
      await expect(reader.getByRole('button', { name: '내 목소리 녹음' })).toBeVisible()
      await checkRow()
    }
    if (scenario === 'today-help') await reader.getByRole('button', { name: 'Look 다시 듣기' }).click()
    await reader.getByRole('button', { name: '다음 쪽' }).click()
    await reader.getByRole('button', { name: '질문으로' }).click()
    const flow = page.locator('.kids-today-book')
    const choices = flow.getByRole('group', { name: '그림 고르기' })
    for (let i = 0; i < (early ? 1 : 3); i++) {
      await expect(choices.getByRole('button').first()).toBeEnabled()
      expect(await smallTargets(page)).toEqual([])
      if (early) expect(await visibleHangul(page)).toEqual([])
      await choices.getByRole('button').first().click()
    }
    await expect(flow).toHaveAttribute('data-step', 'done')
    const saves = await page.evaluate(() => (window as unknown as { __walk: { saves: { mode: string; responses: unknown[] }[] } }).__walk.saves)
    expect(saves).toHaveLength(1)
    expect(saves[0].mode).toBe(early ? 'aloud' : scenario === 'today-help' ? 'together' : 'alone')
    expect(saves[0].responses).toHaveLength(early ? 1 : 3)
    expect(errors).toEqual([])
  })
}

test('소리 없는 책에서 내 구간으로 나눠 읽고 다시 합친다', async ({ page }) => {
  const errors: string[] = []
  await page.setViewportSize({ width: 320, height: 640 })
  await open(page, errors, 'focus')
  const flow = page.locator('.play-guide-flow')
  const button = (name: string) => flow.getByRole('button', { name, exact: true })
  await flow.getByRole('group', { name: '보기' }).getByRole('button').first().click()
  await flow.getByRole('radio', { name: '혼자 읽기' }).click()
  await button('읽을 구간 편집').click()
  await expect(button('2번째 문장 앞에서 구간 나누기')).toBeFocused()
  await button('3번째 문장 앞에서 구간 나누기').click()
  await expect(flow.locator('.reader-repeat')).toHaveCount(0)
  await page.keyboard.press('Escape')
  await expect(button('읽을 구간 편집')).toBeFocused()
  await button('읽기 설정').click()
  await button('내 구간에 집중').click()
  await button('설정 닫기').click()
  const lines = flow.locator('.guide-reader-sentence')
  await expect(lines).toHaveCount(2)
  await expect(flow.locator('.reader-group-listen,.reader-quick-echo')).toHaveCount(0)
  await button('다음 내 구간').click()
  await expect(lines).toHaveCount(1)
  await expect(lines).toContainText('bridge')
  await expect(flow.locator('.reader-group-nav output')).toHaveText('2 / 2')
  await expect(flow.locator('.reader-transport')).toHaveCount(0)
  await page.screenshot({ path: path.join(shotDir, 'silent-groups-320.png') })
  await button('읽을 구간 편집').click()
  await button('3번째 문장 앞에서 구간 합치기').click()
  await button('읽을 구간 편집').click()
  await expect(lines).toHaveCount(3)
  await expect(flow.locator('.reader-group-nav')).toHaveCount(0)
  expect(errors).toEqual([])
})

test('집중 읽기 · 큰 글자와 밤 테마 · 소리 없는 책', async ({ page }) => {
  const errors: string[] = []
  await page.setViewportSize({ width: 1180, height: 820 })
  await open(page, errors, 'focus')
  const flow = page.locator('.play-guide-flow')
  await flow.getByRole('group', { name: '보기' }).getByRole('button').first().click()
  await expect(flow).toHaveAttribute('data-step', 'read')
  const button = (name: string) => flow.getByRole('button', { name, exact: true })
  await flow.getByRole('radio', { name: '혼자 읽기' }).click()
  await page.setViewportSize({ width: 390, height: 844 })
  const lines = await flow.locator('.guide-reader-sentence').evaluateAll(sentences =>
    sentences.map(sentence => {
      const counts = new Map<number, number>()
      for (const word of sentence.querySelectorAll('button')) {
        const y = Math.round(word.getBoundingClientRect().top)
        counts.set(y, (counts.get(y) ?? 0) + 1)
      }
      return [...counts.values()]
    }))
  expect(lines[0]).toEqual([4])
  expect(lines[1]).toHaveLength(2)
  expect(lines.flat().every(n => n > 1)).toBe(true)
  expect(await smallTargets(page)).toEqual([])
  const picture = flow.locator('.guide-reader-picture')
  await picture.evaluate(async el => (el as HTMLImageElement).decode())
  const textTop = () => flow.locator('.guide-reader-text').evaluate(el => el.getBoundingClientRect().top)
  const loadedTop = await textTop()
  const src = await picture.evaluate(el => {
    const img = el as HTMLImageElement
    const url = img.src
    img.removeAttribute('src')
    return url
  })
  expect(await textTop()).toBe(loadedTop)
  await picture.evaluate(async (el, url) => {
    const img = el as HTMLImageElement
    img.src = url
    await img.decode()
  }, src)
  expect(await textTop()).toBe(loadedTop)
  await page.screenshot({ path: path.join(shotDir, 'balanced-lines-390.png') })
  await page.setViewportSize({ width: 1180, height: 820 })
  await button('읽기 설정').click()
  await button('글자 크기 140%').click()
  await button('한 문장에 집중').click()
  await button('낱말 간격 넓히기').click()
  await button('어두운 바탕').click()
  expect(await smallTargets(page)).toEqual([])
  expect(await visibleHangul(page)).toEqual([])
  await page.keyboard.press('Escape')
  await expect(button('읽기 설정')).toBeFocused()
  await button('다음 문장').click()
  await expect(flow.locator('.guide-reader-text')).toContainText('river')
  await expect(flow.locator('.guide-reader-text')).not.toContainText('bridge')
  for (const [width, height] of [[1180, 820], [820, 1180], [390, 844]]) {
    await page.setViewportSize({ width, height })
    await expect(flow.locator('.reader-focus-nav')).toBeVisible()
    await expect(flow.locator('.guide-reader-next')).toBeInViewport({ ratio: 1 })
    await expect(flow.locator('.reader-focus-nav')).toBeInViewport({ ratio: 1 })
    expect(await flow.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true)
    expect(await smallTargets(page)).toEqual([])
    await page.screenshot({ path: path.join(shotDir, `focus-${width}.png`) })
  }
  await button('이전 문장').click()
  await expect(flow.locator('.guide-reader-text')).toContainText('map')
  expect(errors).toEqual([])
})

test('STEM 그림 비교와 확대에서 선택과 초점을 유지한다', async ({ page }) => {
  const errors: string[] = []
  await page.setViewportSize({ width: 320, height: 640 })
  await open(page, errors, 'stem')
  const choices = page.locator('.stem-choices button')
  const toggle = page.getByRole('button', { name: '장면 크게 보기' })
  const next = page.locator('.stem-next')
  await expect(next).toBeInViewport({ ratio: 1 })
  await expect(choices).toHaveCount(3)
  const row = () => choices.evaluateAll(items => items.map(item => item.getBoundingClientRect().top))
  expect(new Set(await row()).size).toBe(1)
  await choices.nth(1).click()
  await toggle.focus()
  await page.keyboard.press('Enter')
  await expect(choices.nth(1)).toBeFocused()
  await expect(choices.nth(1)).toBeInViewport({ ratio: 1 })
  expect(new Set(await row()).size).toBe(3)
  await choices.last().click()
  await toggle.click()
  await expect(choices.last()).toHaveAttribute('aria-pressed', 'true')
  await expect(next).toBeEnabled()
  await next.click()
  const story = page.locator('.stem-story')
  await expect(story.getByRole('heading')).toBeFocused()
  await expect(story.getByRole('heading')).toContainText('2 / 5')
  for (const width of [320, 390]) {
    await page.setViewportSize({ width, height: width === 320 ? 640 : 844 })
    await expect(story.locator('.guide-reader-picture')).toBeInViewport({ ratio: 1 })
    await expect(story.locator('.guide-reader-next')).toBeInViewport({ ratio: 1 })
    await expect(story.locator('.reader-settings>button')).toBeInViewport({ ratio: 1 })
    expect(await story.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true)
    await story.locator('.guide-reader-next').click()
  }
  expect(errors).toEqual([])
})

test('STEM 예측 → 읽기 → 장면 순서 → 근거 → 말하고 쓰기', async ({ page }) => {
  const errors: string[] = []
  await page.setViewportSize({ width: 1180, height: 820 })
  await open(page, errors, 'stem')
  const choose = (n: number) => page.locator('.stem-choices button').filter({ has: page.getByAltText(['Ara reads a book.', 'She takes a photo.', 'She checks the map.'][n - 1]) }).click()
  const next = page.locator('.stem-next')
  await expect(next).toBeDisabled()
  await choose(3)
  await next.click()
  for (const name of ['다음 쪽', '다음 쪽', '다 읽었어요']) await page.getByRole('button', { name, exact: true }).click()
  await choose(2)
  await choose(2)
  await choose(1)
  await choose(2)
  await expect(next).toBeDisabled()
  const reread = page.getByRole('button', { name: '책 다시 보기' })
  const review = page.getByRole('dialog', { name: '이야기 다시 읽기' })
  await reread.click()
  await expect(review.locator('.guide-reader-text')).toContainText('She takes a photo.')
  await expect(page.locator('.stem-evidence')).toHaveCount(0)
  const task = review.getByRole('region', { name: '탐험 질문' })
  const current = task.locator('[aria-current=page]')
  await expect(task).toContainText('Put the scenes in story order.')
  await expect(current).toHaveAttribute('aria-pressed', 'true')
  await current.click()
  await expect(task).toContainText('내 선택 1 / 3')
  await current.click()
  await expect(current.locator('strong')).toHaveText('2')
  await review.getByRole('button', { name: '다음 쪽' }).click()
  await expect(current.getByAltText('She checks the map.')).toBeVisible()
  await expect(current).toHaveAttribute('aria-pressed', 'false')
  await page.setViewportSize({ width: 320, height: 844 })
  await task.scrollIntoViewIfNeeded()
  const row = () => task.locator('.stem-choices button').evaluateAll(nodes => nodes.map(node => node.getBoundingClientRect().left))
  const positions = await row()
  expect(new Set(positions).size).toBe(3)
  await review.getByRole('button', { name: '앞 쪽' }).click()
  await expect(current.getByAltText('She takes a photo.')).toBeVisible()
  expect(await row()).toEqual(positions)
  await task.scrollIntoViewIfNeeded()
  expect(await review.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true)
  expect(await smallTargets(page)).toEqual([])
  await page.screenshot({ path: path.join(shotDir, 'stem-choose-book-320.png') })
  await page.setViewportSize({ width: 1180, height: 820 })
  await review.getByRole('button', { name: '탐험으로 돌아가기' }).click()
  await expect(reread).toBeFocused()
  await expect(page.locator('.stem-choices [aria-pressed=true]')).toHaveCount(2)
  expect(await smallTargets(page)).toEqual([])
  await page.screenshot({ path: path.join(shotDir, 'stem-order.png') })
  await choose(3)
  await next.click()
  await reread.click()
  await expect(task).toContainText('Which tool shows Ara the way?')
  await expect(current).toHaveCount(0)
  await review.getByRole('button', { name: '다음 쪽' }).click()
  await current.click()
  await review.getByRole('button', { name: '다음 쪽' }).click()
  await current.click()
  await expect(task.locator('[aria-pressed=true]')).toHaveCount(1)
  await task.getByRole('button', { name: '선택으로 돌아가기' }).click()
  await expect(reread).toBeFocused()
  await expect(page.locator('.stem-choices [aria-pressed=true] img')).toHaveAttribute('alt', 'She checks the map.')
  expect(await page.evaluate(() => (window as unknown as { __walk: { saves: unknown[] } }).__walk.saves)).toEqual([])
  await next.click()
  await expect(next).toBeDisabled()
  await page.setViewportSize({ width: 820, height: 1180 })
  await page.getByLabel('문장 1').fill('She checks the map.')
  await page.evaluate(() => {
    // 권한 대기 중 취소만 시험한다. 녹음 API가 없는 브라우저도 같은 대기 상태를 만든다.
    if (typeof MediaRecorder === 'undefined') {
      Object.defineProperty(window, 'MediaRecorder', { configurable: true, value: class {
        constructor() { throw new Error('권한을 받기 전에 녹음을 시작했습니다') }
      } })
    }
    Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: { getUserMedia: () => new Promise(() => {}) } })
  })
  await page.getByRole('button', { name: '말해 보기' }).click()
  await expect(reread).toBeDisabled()
  await expect(next).toBeDisabled()
  await page.getByRole('button', { name: '녹음 취소' }).click()
  await expect(next).toBeEnabled()
  await page.getByRole('button', { name: '이전 선택' }).click()
  await choose(2)
  await next.click()
  await expect(page.getByLabel('문장 1')).toHaveValue('She checks the map.')
  await reread.click()
  await expect(review.locator('.guide-reader-text')).toContainText('She takes a photo.')
  await expect(task).toContainText('Say and write how Ara finds her way.')
  await expect(task.locator('.stem-choices')).toHaveCount(0)
  await review.getByRole('button', { name: '읽기 설정' }).click()
  await page.keyboard.press('Escape')
  await expect(review).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(reread).toBeFocused()
  await expect(page.getByLabel('문장 1')).toHaveValue('She checks the map.')
  await page.getByRole('button', { name: '이전 선택' }).click()
  await choose(3)
  await next.click()
  expect(await smallTargets(page)).toEqual([])
  await page.screenshot({ path: path.join(shotDir, 'stem-write.png') })
  await next.click()
  await expect(page.locator('.stem-evidence figure')).toHaveCount(3)
  const clues = page.getByRole('group', { name: '질문별 단서' })
  await expect(page.locator('.stem-picks button')).toHaveText(['1쪽', '2쪽', '3쪽'])
  await page.getByRole('button', { name: '내 선택 2번째, 2쪽 다시 보기' }).click()
  await expect(review.locator('.guide-reader-text')).toContainText('She takes a photo.')
  await review.getByRole('button', { name: '탐험으로 돌아가기' }).click()
  await clues.getByRole('button', { name: '정말일까?' }).click()
  await expect(page.locator('.stem-prompt')).toHaveText('Which tool shows Ara the way?')
  await expect(page.locator('.stem-picks button')).toHaveText(['3쪽'])
  await expect(page.locator('.stem-evidence figure')).toHaveCount(1)
  await page.getByRole('button', { name: '3쪽 그림 확대' }).click()
  await page.getByRole('button', { name: '그림 닫기' }).click()
  await expect(page.getByRole('button', { name: '3쪽 그림 확대' })).toBeFocused()
  await expect(page.locator('.stem-picks button')).toHaveText(['3쪽'])
  await expect(page.locator('.stem-evidence')).not.toContainText('She takes a photo.')
  await expect(reread).toHaveCount(0)
  await page.setViewportSize({ width: 390, height: 844 })
  await clues.scrollIntoViewIfNeeded()
  await page.screenshot({ path: path.join(shotDir, 'stem-clue-390.png') })
  const openScene = page.getByRole('button', { name: '3쪽 펼치기' })
  const mark = page.locator('.stem-evidence').getByRole('button', { name: '3쪽 1번째 문장 표시 She checks the map.' })
  await page.setViewportSize({ width: 320, height: 700 })
  await mark.click()
  await expect(mark).toHaveAttribute('aria-pressed', 'true')
  expect(await mark.evaluate(button => {
    const a = button.getBoundingClientRect()
    const b = button.previousElementSibling!.getBoundingClientRect()
    return a.width >= 64 && a.height >= 64 && a.right <= innerWidth && b.left >= 0 &&
      (a.left >= b.right || a.top >= b.bottom)
  })).toBe(true)
  await page.setViewportSize({ width: 390, height: 844 })
  await openScene.scrollIntoViewIfNeeded()
  await page.screenshot({ path: path.join(shotDir, 'stem-review-scene.png') })
  await openScene.click()
  await expect(task).toHaveCount(0)
  await expect(review.locator('.guide-reader-text')).toContainText('She checks the map.')
  await expect(review.getByRole('radio', { name: /^따라 읽기/ })).toBeDisabled()
  await expect(review.locator('[data-marked]')).toContainText('She checks the map.')
  await review.getByRole('button', { name: '문장 표시와 모아 듣기' }).click()
  await review.getByRole('button', { name: '3쪽 1번째 문장 표시 She checks the map.' }).click()
  await page.keyboard.press('Escape')
  await review.getByRole('button', { name: '다 읽었어요' }).click()
  await expect(mark).toHaveAttribute('aria-pressed', 'false')
  await expect(openScene).toBeFocused()
  expect(await smallTargets(page)).toEqual([])
  expect(await page.evaluate(() => (window as unknown as { __walk: { saves: unknown[] } }).__walk.saves)).toEqual([
    { revision: 1, wonder: 3, find: [1, 2, 3], really: [3], writing: ['She checks the map.'] },
  ])
  await next.click()
  await expect(page.locator('#root')).toHaveAttribute('data-closed', 'true')
  expect(errors).toEqual([])
})

/** 보이는 단추 중 64px 미만(가로나 세로) */
async function smallTargets(page: Page): Promise<string[]> {
  return page.evaluate(() => [...document.querySelectorAll<HTMLElement>('.play-guide-flow button')].filter(b => b.getClientRects().length && getComputedStyle(b).visibility !== 'hidden')
    .map(b => ({ b, r: b.getBoundingClientRect() })).filter(({ r }) => r.width > 0 && (r.width < 64 || r.height < 64))
    .map(({ b, r }) => `${b.getAttribute('aria-label') ?? b.textContent?.trim()} ${Math.round(r.width)}×${Math.round(r.height)}`))
}

const step = (page: Page) => page.locator('.play-guide-flow').getAttribute('data-step')

for (const viewport of [{ width: 1180, height: 820, name: 'landscape' }, { width: 820, height: 1180, name: 'portrait' }]) {
  test(`핍 판 한 권 걷기 · 내 책장 다시 읽기 — ${viewport.name}`, async ({ page }) => {
    test.setTimeout(120_000)
    await page.setViewportSize({ width: viewport.width, height: viewport.height })
    const errors: string[] = [], hangul: string[] = [], small: string[] = [], seen: string[] = []
    await open(page, errors, '')
    // 핍 판 — 한국어 소리 클립을 찾지 않는다(요청된 소리 주소 기록)
    const requested: string[] = []
    page.on('request', r => requested.push(new URL(r.url()).pathname))

    for (let guard = 0; guard < 40; guard++) {
      if (await page.locator('#root[data-closed="true"]').count()) break
      const now = await step(page)
      if (!now) break
      if (seen.at(-1) !== now) {
        seen.push(now)
        await page.waitForTimeout(300)
        await page.screenshot({ path: path.join(shotDir, `${viewport.name}-${seen.length}-${now}.png`) })
      }
      hangul.push(...(await visibleHangul(page)).map(t => `${now}: ${t}`))
      small.push(...(await smallTargets(page)).map(t => `${now}: ${t}`))
      const flow = page.locator('.play-guide-flow')
      if (now === 'who') { await flow.locator('[data-lead="pip"]').click(); continue }
      if (now === 'open') {
        // 예측 뒤 1.2초면 자동 전환한다. 사라지는 단추와 경합하지 않고 실제 도착을 확인한다.
        await flow.getByRole('group', { name: '보기' }).getByRole('button').first().click()
        await expect(flow).toHaveAttribute('data-step', 'read')
        continue
      }
      if (now === 'read') {
        const next = flow.locator('button[aria-label^="다음 쪽"], button[aria-label="이어 읽기"]').first()
        if (await next.count() && await next.isEnabled()) { await next.click(); continue }
        await flow.getByRole('button', { name: '다 읽었어요', exact: true }).click(); continue
      }
      if (now === 'check') {
        const tap = flow.locator('.guide-check-tap-area')
        if (await tap.count() && await tap.isEnabled()) {
          for (const [x, y] of [[30, 30], [60, 40], [45, 70]]) { const box = (await tap.boundingBox())!; await page.mouse.click(box.x + box.width * x / 100, box.y + box.height * y / 100) }
          await flow.locator('.guide-check-choice').filter({ hasText: /^3$/ }).click()
          await page.waitForTimeout(400)
          continue
        }
        await page.waitForTimeout(300)
        for (const name of ['다음', '말해 봤어요', '건너뛰기']) { const b = flow.getByRole('button', { name, exact: true }); if (await b.count()) { await b.first().click(); break } }
        continue
      }
      if (now === 'link') { await flow.locator('.guide-close').click(); continue }
      if (now === 'end') {
        const choice = flow.locator('.guide-dictation-choice')
        if (await choice.count()) { await choice.first().click(); continue }
        const tile = flow.locator('.guide-dictation-tile:enabled')
        if (await tile.count()) { await tile.first().click(); continue }
        await flow.locator('.play-guide-end button, .guide-dictation-after .guide-next').first().click(); continue
      }
      throw new Error(`알 수 없는 단계 ${now}`)
    }

    const walk = await page.evaluate(() => (window as unknown as { __walk: { checks: { response: string[]; assisted: boolean }[]; dictations: unknown[]; closed: boolean } }).__walk)
    expect(seen, '처음 읽기 단계').toEqual(expect.arrayContaining(['open', 'read', 'check', 'link', 'end']))
    expect(walk.closed, '책을 끝까지 지나 닫힘').toBe(true)
    expect(walk.checks.length, '짚기 첫 응답 한 번').toBe(1)
    expect(walk.dictations.length, '받아쓰기 응답 한 번').toBe(1)
    expect(requested.filter(p => /guide\/.*pip|pip-?ko/i.test(p)), '핍 한국어 클립 요청 없음').toEqual([])
    expect(hangul, '섬 1 아이 화면에 보이는 한글 없음').toEqual([])
    expect(small, '64px 미만 단추 없음').toEqual([])
    expect(errors).toEqual([])

    // 내 책장에서 다시 열기 — 열기·짚기·잇기 없이 읽기와 받아쓰기만
    const again = await page.context().newPage()
    await again.setViewportSize({ width: viewport.width, height: viewport.height })
    const errors2: string[] = []
    await open(again, errors2, 'reread')
    await expect(again.locator('.play-guide-flow')).toHaveAttribute('data-reread', 'true')
    expect(await step(again)).toBe('read')
    await again.screenshot({ path: path.join(shotDir, `${viewport.name}-reread.png`) })
    await again.getByRole('button', { name: /^그림으로 쪽 찾기/ }).click()
    await again.getByRole('button', { name: '3쪽', exact: true }).click()
    await expect(again.getByRole('button', { name: '다 읽었어요', exact: true })).toBeVisible()
    expect(await step(again)).toBe('read')
    expect(errors2).toEqual([])
  })
}

// S3 — 실제 낭독 v2 클립(공개 저장소)으로 두 목소리: 처음 듣기는 story, 낱말 짚기는 그 문장의 clear 만. 소리가 실제로 끝까지 재생됐는지(ended) 센다.
async function observeVoice(page: Page) {
  await page.addInitScript(() => {
    const log: string[] = []
    ;(window as unknown as { __audio: string[] }).__audio = log
    const verified = new Set<string>()
    const create = URL.createObjectURL.bind(URL)
    URL.createObjectURL = blob => {
      const url = create(blob)
      if (blob instanceof Blob && blob.type === 'audio/wav') verified.add(url)
      return url
    }
    const observed = new WeakSet<HTMLMediaElement>()
    const play = HTMLMediaElement.prototype.play
    HTMLMediaElement.prototype.play = function (this: HTMLMediaElement) {
      // 앱의 onended가 다음 play를 호출하기 전에 종료 이벤트를 관측한다.
      ;(window as unknown as { __currentClip: HTMLMediaElement }).__currentClip = this
      log.push(verified.has(this.src) ? 'play' : this.src.startsWith('blob:') ? 'local' : 'remote')
      // 일시 정지 후 재개할 때 같은 요소에 종료 감시를 중복 등록하지 않는다.
      if (!observed.has(this)) {
        observed.add(this)
        this.addEventListener('ended', () => log.push(`ended:${this.duration.toFixed(2)}`), { capture: true })
      }
      return play.call(this).catch(error => { log.push(`fail:${(error as Error).name}`); throw error })
    }
  })
  const fetched: string[] = []
  page.on('requestfinished', async r => { const u = r.url(); if (u.includes('play-book-audio')) { const res = await r.response(); fetched.push(`${res?.status()} ${u.split('/').slice(-2).join('/')}`) } })
  const errors: string[] = []
  page.on('pageerror', error => errors.push(error.message))
  await page.route('**/*', async route => {
    const url = new URL(route.request().url())
    if (url.hostname.endsWith('supabase.co')) return route.continue()
    if (url.pathname === '/') return route.fulfill({ contentType: 'text/html', body: `<!doctype html><html lang="ko"><head><meta charset="utf-8"><style>${css}</style></head><body><div id="root"></div></body></html>` })
    const file = path.join(web, 'public', decodeURIComponent(url.pathname))
    if (existsSync(file)) return route.fulfill({ contentType: MIME[path.extname(file)] ?? 'application/octet-stream', body: readFileSync(file) })
    return route.fulfill({ status: 404, body: '' })
  })
  return { errors, fetched }
}

test('두 목소리 실제 클립 재생 — 처음 story · 짚기 clear', async ({ page }) => {
  test.setTimeout(90_000)
  await page.setViewportSize({ width: 1180, height: 820 })
  const { errors, fetched } = await observeVoice(page)
  await page.goto('/?fixture=voice')
  await page.addScriptTag({ content: script })
  const flow = page.locator('.play-guide-flow')
  await expect.poll(async () => errors.length ? errors : await flow.count()).toEqual(1)
  await flow.getByRole('group', { name: '보기' }).getByRole('button').first().click({ timeout: 5000 })
  await expect(flow).toHaveAttribute('data-step', 'read')
  await expect(page.locator('.guide-reader')).not.toHaveAttribute('data-single-voice', 'true')
  await page.getByRole('button', { name: '이 쪽 다시 듣기' }).click()
  await expect.poll(() => fetched.filter(f => f.includes('story/')).length, { timeout: 20_000 }).toBeGreaterThanOrEqual(2)
  await expect.poll(async () => (await page.evaluate(() => (window as unknown as { __audio: string[] }).__audio)).filter(x => x.startsWith('ended')).length, { timeout: 20_000 }).toBeGreaterThanOrEqual(2)
  await page.setViewportSize({ width: 390, height: 640 })
  await flow.getByRole('button', { name: '읽기 설정' }).click()
  await flow.getByRole('button', { name: '글자 크기 140%' }).click()
  await flow.getByRole('button', { name: '낱말 간격 넓히기' }).click()
  await page.keyboard.press('Escape')
  await flow.getByRole('button', { name: '이 쪽 다시 듣기' }).click()
  const pause = flow.getByRole('button', { name: '일시 정지' })
  await expect(pause).toBeInViewport({ ratio: 1 })
  const ring = flow.locator('.reader-clip-progress circle').last()
  await expect.poll(() => ring.evaluate(el => Number(el.getAttribute('stroke-dashoffset')))).toBeLessThan(95)
  await pause.click()
  const resume = flow.getByRole('button', { name: '이어서 듣기' })
  await expect(resume).toBeVisible()
  await expect(flow.locator('.guide-reader-sentence[data-lit] button').first()).toBeInViewport({ ratio: 1 })
  await expect.poll(() => flow.locator('.guide-reader-picture').evaluate(el => el.getBoundingClientRect().top)).toBeGreaterThanOrEqual(80)
  const media = () => page.evaluate(() => {
    const clip = (window as unknown as { __currentClip: HTMLMediaElement }).__currentClip
    return { speed: clip.playbackRate, time: clip.currentTime, paused: clip.paused, offset: 100 - Math.round(clip.currentTime * 100 / clip.duration) }
  })
  const frozen = await media()
  const artToggle = flow.getByRole('button', { name: '그림 가리기' })
  await artToggle.click()
  await expect(flow.locator('.guide-reader-picture')).toHaveCount(0)
  await expect(flow.locator('.guide-reader-sentence[data-lit] button').first()).toBeInViewport({ ratio: 1 })
  expect(await media()).toEqual(frozen)
  await page.screenshot({ path: path.join(shotDir, 'text-only-390.png') })
  await artToggle.click()
  await expect(flow.locator('.guide-reader-picture')).toBeVisible()
  expect(await media()).toEqual(frozen)
  await flow.getByRole('button', { name: '읽기 설정' }).click()
  await flow.getByRole('button', { name: '책 크게 보기' }).click({ timeout: 5000 })
  await expect(flow.getByRole('button', { name: '읽기 도구 다시 보기' })).toBeFocused()
  await expect(flow.locator('.reader-paragraph-play').first()).toBeHidden()
  await expect(flow.locator('.reader-prose').first()).toBeVisible()
  await expect(resume).toBeInViewport({ ratio: 1 })
  expect(await media()).toEqual(frozen)
  await page.keyboard.press('Escape')
  await expect(flow.getByRole('button', { name: '읽기 설정' })).toBeFocused()
  expect(await media()).toEqual(frozen)
  await flow.getByRole('button', { name: '낭독 속도 1배, 느리게 듣기' }).click()
  expect(await media()).toEqual({ ...frozen, speed: 0.8, paused: true })
  await expect(ring).toHaveAttribute('stroke-dashoffset', String(frozen.offset))
  await page.screenshot({ path: path.join(shotDir, 'transport-390.png') })
  await flow.getByRole('button', { name: '낭독 속도 0.8배, 기본 속도로 돌아가기' }).click()
  expect(await media()).toEqual(frozen)
  await flow.getByRole('button', { name: '읽기 설정' }).click()
  const slider = flow.getByRole('slider', { name: '낭독 속도 세밀하게 조절' })
  await slider.press('ArrowLeft')
  await expect(slider).toHaveValue('0.95')
  expect(await media()).toEqual({ ...frozen, speed: 0.95 })
  await slider.press('End')
  expect(await media()).toEqual({ ...frozen, speed: 1.5 })
  await slider.press('Home')
  expect(await media()).toEqual({ ...frozen, speed: 0.5 })
  await slider.press('ArrowRight')
  await page.keyboard.press('Escape')
  await flow.getByRole('button', { name: '낭독 속도 0.55배, 기본 속도로 돌아가기' }).click()
  for (const width of [320, 360, 390, 420, 452, 600, 820, 1180]) {
    await page.setViewportSize({ width, height: 640 })
    await flow.evaluate(el => { el.scrollTop = el.scrollHeight })
    await expect(resume).toBeInViewport({ ratio: 1 })
    const rateButton = flow.locator('.reader-rate')
    await expect(rateButton).toBeInViewport({ ratio: 1 })
    await rateButton.click({ timeout: 4000 })
    expect(await media()).toEqual({ ...frozen, speed: 0.8 })
    if (width === 320) await page.screenshot({ path: path.join(shotDir, 'speed-320.png') })
    await rateButton.click({ timeout: 4000 })
    expect(await media()).toEqual(frozen)
    await expect(flow.getByRole('button', { name: '재생 멈추기' })).toBeInViewport({ ratio: 1 })
    if (width <= 600) {
      const covered = await flow.locator('.reader-transport button, .reader-settings>button, .play-guide-close').evaluateAll(buttons =>
        buttons.filter(button => {
          const rect = button.getBoundingClientRect()
          return rect.width > 0 && !button.contains(document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2))
        }).map(button => button.getAttribute('aria-label')))
      expect(covered).toEqual([])
    }
    expect(await smallTargets(page)).toEqual([])
  }
  await flow.getByRole('button', { name: '읽기 설정' }).click()
  const positionSlider = flow.getByRole('slider', { name: '멈춘 낭독 위치' })
  await positionSlider.press('Home')
  await positionSlider.press('ArrowRight')
  expect((await media()).time).toBeCloseTo(0.05)
  expect((await media()).paused).toBe(true)
  await page.screenshot({ path: path.join(shotDir, 'clip-seek.png') })
  await page.keyboard.press('Escape')
  await expect(ring).toHaveAttribute('stroke-dashoffset', String((await media()).offset))
  await resume.click()
  await flow.getByRole('button', { name: '재생 멈추기' }).click()
  await expect(flow.locator('.reader-transport')).toHaveCount(0)
  await page.setViewportSize({ width: 1180, height: 820 })
  await flow.getByRole('button', { name: '읽기 설정' }).click()
  await flow.getByRole('button', { name: '글자 크기 100%' }).click()
  await flow.getByRole('button', { name: '낱말 간격 넓히기' }).click()
  await page.keyboard.press('Escape')
  await flow.locator('.reader-prose').first().click()
  await pause.click()
  const tappedTime = await media()
  await flow.getByRole('button', { name: '그림 확대' }).click()
  await page.keyboard.press('Escape')
  await expect(resume).toBeVisible()
  expect(await media()).toEqual(tappedTime)
  await flow.getByRole('button', { name: '재생 멈추기' }).click()
  await page.setViewportSize({ width: 390, height: 760 })
  await flow.getByRole('button', { name: '문장 표시와 모아 듣기' }).click()
  const marks = page.getByRole('dialog', { name: '표시한 문장' })
  await marks.locator('.reader-mark').nth(1).click()
  await marks.locator('.reader-mark').first().click()
  await marks.getByRole('button', { name: '표시한 문장만 보기' }).click()
  const markStart = await page.evaluate(() => (window as unknown as { __audio: string[] }).__audio.length)
  await marks.getByRole('button', { name: '표시한 문장 이어 듣기' }).click()
  await expect(marks.locator('[data-speaking]')).toHaveCount(1)
  await page.screenshot({ path: path.join(shotDir, 'highlights-390.png') })
  await expect.poll(() => page.evaluate(n => (window as unknown as { __audio: string[] }).__audio.slice(n), markStart), { timeout: 20_000 })
    .toEqual(['play', 'ended:1.54', 'play', 'ended:1.49'])
  const markedEchoStart = await page.evaluate(() => (window as unknown as { __audio: string[] }).__audio.length)
  await marks.getByRole('button', { name: '표시한 문장 차례로 따라 말하기' }).click()
  const doneSpeaking = marks.getByRole('button', { name: '말하기 완료' })
  await expect(doneSpeaking).toBeVisible()
  await expect(marks.locator('li[data-turn]')).toContainText('How many cats?')
  await page.screenshot({ path: path.join(shotDir, 'marked-echo-390.png') })
  await doneSpeaking.click()
  await expect(marks.locator('li[data-turn]')).toContainText('No cats here!')
  await doneSpeaking.click()
  await expect(marks.locator('[data-turn]')).toHaveCount(0)
  expect(await page.evaluate(n => (window as unknown as { __audio: string[] }).__audio.slice(n), markedEchoStart))
    .toEqual(['play', 'ended:1.54', 'play', 'ended:1.49'])
  await page.keyboard.press('Escape')
  await expect(flow.getByRole('button', { name: '문장 표시와 모아 듣기' })).toBeFocused()
  await expect(flow.locator('[data-marked]')).toHaveCount(2)
  await page.setViewportSize({ width: 1180, height: 820 })
  await flow.getByRole('button', { name: '여기서 끝까지 듣기' }).click()
  await pause.click({ timeout: 6000 })
  const seek = flow.getByRole('group', { name: '연속 듣기 이동' })
  await seek.getByRole('button', { name: '문단 단위로 이동' }).click({ timeout: 5000 })
  await expect(seek.getByRole('button', { name: '이전 문단부터 계속 듣기' })).toBeDisabled()
  await seek.getByRole('button', { name: '다음 문단부터 계속 듣기' }).click()
  await pause.click({ timeout: 5000 })
  await expect(flow.locator('.guide-reader-sentence[data-lit]')).toHaveText('No cats here!')
  await seek.scrollIntoViewIfNeeded()
  await page.screenshot({ path: path.join(shotDir, 'seek-paragraph-1180.png') })
  await seek.getByRole('button', { name: '문단 단위로 이동' }).press('ArrowLeft')
  await expect(flow.locator('.guide-reader-sentence[data-lit]')).toHaveText('How many cats?')
  await flow.getByRole('button', { name: '재생 멈추기' }).click()
  await expect(seek).toHaveCount(0)
  const paragraphStart = await page.evaluate(() => (window as unknown as { __audio: string[] }).__audio.length)
  await flow.getByRole('button', { name: '2번째 문단 듣기' }).click()
  await expect(flow.locator('.reader-paragraph[data-active]')).toContainText('No cats here!')
  expect(await flow.evaluate(el => getComputedStyle(el, '::before').content)).toBe('"DEV"')
  await page.screenshot({ path: path.join(shotDir, 'paragraph-1180.png') })
  await expect.poll(() => page.evaluate(n => (window as unknown as { __audio: string[] }).__audio.slice(n), paragraphStart)).toEqual(['play', 'ended:1.15'])
  const before = (await page.evaluate(() => (window as unknown as { __audio: string[] }).__audio)).length
  const storyFetches = fetched.length
  await flow.getByRole('button', { name: 'No cats here! 다시 듣기', exact: true }).getByText('cats', { exact: true }).click()
  // 「cats」는 둘째 문장 No cats here! 의 낱말(첫 문장은 「cats?」) — 그 문장 clear(1.49초)가 재생돼 끝난다. story(1.15초)가 아니다
  await expect.poll(async () => (await page.evaluate(() => (window as unknown as { __audio: string[] }).__audio)).slice(before).filter(x => x.startsWith('ended')), { timeout: 20_000 }).toEqual([expect.stringMatching(/^ended:1\.49$/)])
  expect(fetched.slice(storyFetches).filter(f => f.includes('story/')), '짚기는 story 를 받지 않는다').toEqual([])
  const toggle = flow.getByRole('button', { name: '구간 되풀이' })
  await toggle.click()
  const range = flow.getByRole('group', { name: '되풀이할 문장 고르기' })
  await range.getByRole('button').first().click()
  await range.getByRole('button').last().click()
  await expect(range.locator('[aria-pressed=true]')).toHaveCount(2)
  const start = (await page.evaluate(() => (window as unknown as { __audio: string[] }).__audio)).length
  await flow.getByRole('button', { name: '선택 구간 2회 듣기' }).click()
  await expect(range.locator('[data-lit]')).toHaveCount(1)
  await page.screenshot({ path: path.join(shotDir, 'repeat-range.png') })
  await expect.poll(async () => (await page.evaluate(() => (window as unknown as { __audio: string[] }).__audio)).slice(start).filter(x => x.startsWith('ended')), { timeout: 25_000 })
    .toEqual(['ended:1.54', 'ended:1.49', 'ended:1.54', 'ended:1.49'])
  await page.setViewportSize({ width: 390, height: 844 })
  await expect(range).toBeInViewport()
  expect(await smallTargets(page)).toEqual([])
  expect(await visibleHangul(page)).toEqual([])
  await page.screenshot({ path: path.join(shotDir, 'repeat-range-mobile.png') })
  await page.keyboard.press('Escape')
  await expect(toggle).toBeFocused()
  await toggle.click()
  await range.getByRole('button').first().click()
  await range.getByRole('button').last().click()
  const passageStart = await page.evaluate(() => (window as unknown as { __audio: string[] }).__audio.length)
  await flow.getByRole('button', { name: '선택 구간 듣고 따라 말하기' }).click({ timeout: 5000 })
  await expect(range).toHaveCount(0)
  await pause.click({ timeout: 8000 })
  const beforeThemes = await media()
  const model = await page.evaluateHandle(() => (window as unknown as { __currentClip: HTMLMediaElement }).__currentClip)
  const lit = flow.locator('.guide-reader-sentence[data-selected][data-marked][data-lit]')
  await expect(lit).toHaveCount(1)
  for (const paper of ['크림색 바탕', '민트색 바탕', '어두운 바탕', '흰 바탕']) {
    await flow.getByRole('button', { name: '읽기 설정' }).click()
    await flow.getByRole('button', { name: paper }).click()
    await page.keyboard.press('Escape')
    await page.mouse.move(0, 0)
    const contrast = await lit.evaluate(el => {
      function light(color: string) {
        const rgb = color.match(/[0-9.]+/g)!.slice(0, 3).map(v => Number(v) / 255)
        return rgb.map(v => v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
          .reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0)
      }
      const line = getComputedStyle(el), word = getComputedStyle(el.querySelector('button')!)
      const bg = light(line.backgroundColor)
      const ratio = (color: string) => (Math.max(light(color), bg) + 0.05) / (Math.min(light(color), bg) + 0.05)
      return { bg, text: ratio(word.color), mark: ratio(word.textDecorationColor),
        selected: ratio(word.boxShadow), edge: ratio(line.boxShadow), surface: word.backgroundColor }
    })
    expect(contrast.surface).toBe('rgba(0, 0, 0, 0)')
    expect(contrast.text).toBeGreaterThanOrEqual(7)
    expect(Math.min(contrast.mark, contrast.selected, contrast.edge)).toBeGreaterThanOrEqual(3)
    if (paper === '어두운 바탕') {
      expect(contrast.bg).toBeLessThan(0.1)
      await page.screenshot({ path: path.join(shotDir, 'night-reading-390.png') })
    }
  }
  expect(await media()).toEqual(beforeThemes)
  await resume.click()
  expect(await model.evaluate(el => el === (window as unknown as { __currentClip: HTMLMediaElement }).__currentClip)).toBe(true)
  await model.dispose()
  await expect(flow.locator('.reader-speak-turn')).toBeVisible({ timeout: 10_000 })
  await expect(flow.locator('.reader-paragraph[data-active]')).toContainText('How many cats?')
  await page.screenshot({ path: path.join(shotDir, 'echo-passage-390.png') })
  await expect(flow.locator('.reader-paragraph[data-active]')).toContainText('No cats here!', { timeout: 10_000 })
  await expect(flow.locator('[data-echo=done]')).toBeVisible({ timeout: 10_000 })
  expect(await page.evaluate(n => (window as unknown as { __audio: string[] }).__audio.slice(n), passageStart))
    .toEqual(['play', 'play', 'ended:1.54', 'play', 'ended:1.49'])
  await flow.getByRole('button', { name: '1번째 문단 듣고 따라 말하기' }).click()
  await expect(flow.locator('.reader-speak-turn')).toBeVisible({ timeout: 10_000 })
  await expect(flow.locator('[data-echo=done]')).toBeVisible({ timeout: 10_000 })
  await expect(flow.locator('.guide-reader-sentence[data-selected]')).toHaveText('How many cats?')
  await page.setViewportSize({ width: 1180, height: 820 })
  // 실제 마이크 대신 기기 안에서 만든 시험음을 MediaRecorder로 녹음한다.
  await page.evaluate(() => {
    const context = new AudioContext()
    const tone = context.createOscillator()
    const volume = context.createGain()
    volume.gain.value = 0.015
    const stream = context.createMediaStreamDestination()
    tone.connect(volume).connect(stream)
    tone.start()
    Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: { getUserMedia: async () => {
      await context.resume()
      return stream.stream.clone()
    } } })
  })
  await page.setViewportSize({ width: 390, height: 780 })
  await flow.getByRole('button', { name: '문장 표시와 모아 듣기' }).click()
  await marks.getByRole('button', { name: '표시한 문장만 보기' }).click()
  expect(await smallTargets(page)).toEqual([])
  await page.screenshot({ path: path.join(shotDir, 'practice-marks-390.png') })
  await marks.getByRole('button', { name: '1쪽 2번째 문장 그림과 함께 따라 읽기' }).click()
  await expect(marks).toBeHidden()
  await expect(flow.locator('.guide-reader-sentence[data-selected]')).toHaveText('No cats here!')
  await expect(flow.locator('.guide-reader-sentence[data-selected] button').first()).toBeFocused()
  await expect(flow.locator('.reader-speak-turn')).toBeVisible({ timeout: 10_000 })
  await expect(flow.getByRole('button', { name: '내 목소리 녹음' })).toBeVisible()
  await page.screenshot({ path: path.join(shotDir, 'practice-scene-390.png') })
  await page.setViewportSize({ width: 1180, height: 820 })
  const second = flow.getByRole('button', { name: '문장 2', exact: true })
  await expect(second).toHaveAttribute('aria-pressed', 'true')
  const pageEcho = flow.getByRole('button', { name: '이 쪽 문장마다 듣고 따라 말하기' })
  const echoStart = await page.evaluate(() => (window as unknown as { __audio: string[] }).__audio.length)
  await pageEcho.click()
  await expect(flow.locator('.reader-speak-turn')).toBeVisible({ timeout: 10_000 })
  await expect(flow.locator('.guide-reader-sentence[data-selected]')).toHaveText('How many cats?')
  await page.screenshot({ path: path.join(shotDir, 'page-echo-1180.png') })
  await expect(second).toHaveAttribute('aria-pressed', 'true')
  await expect(pageEcho).toHaveAttribute('aria-pressed', 'false', { timeout: 10_000 })
  expect(await page.evaluate(n => (window as unknown as { __audio: string[] }).__audio.slice(n), echoStart))
    .toEqual(['play', 'ended:1.54', 'play', 'ended:1.49'])
  await flow.getByRole('button', { name: '내 목소리 녹음' }).click()
  const finish = flow.getByRole('button', { name: '녹음 끝내기' })
  await expect(finish).toBeVisible()
  await page.waitForTimeout(800)
  await finish.click()
  const compare = flow.getByRole('group', { name: '목소리 비교' })
  await expect(compare).toBeVisible()
  await expect(compare).toBeInViewport({ ratio: 1 })
  await expect(flow.getByRole('button', { name: '내 목소리 녹음' })).toBeInViewport({ ratio: 1 })
  expect(await smallTargets(page)).toEqual([])
  expect(await visibleHangul(page)).toEqual([])
  await page.screenshot({ path: path.join(shotDir, 'echo-compare.png') })
  const count = (await page.evaluate(() => (window as unknown as { __audio: string[] }).__audio)).length
  await compare.getByRole('button', { name: '책 소리 다음에 내 목소리 이어 듣기' }).click()
  await expect.poll(async () => (await page.evaluate(() => (window as unknown as { __audio: string[] }).__audio)).slice(count), { timeout: 20_000 })
    .toEqual(['play', expect.stringMatching(/^ended:1\.49$/), 'local', expect.stringMatching(/^ended:/)])
  await flow.getByRole('button', { name: '문장 1', exact: true }).click()
  await expect(compare).toHaveCount(0)
  await pageEcho.click()
  await expect(flow.locator('.reader-speak-turn')).toBeVisible({ timeout: 10_000 })
  await flow.getByRole('button', { name: '내 목소리 녹음' }).click()
  await expect(finish).toBeVisible()
  await page.waitForTimeout(800)
  await finish.click()
  await expect(compare).toBeVisible()
  const nextEcho = flow.getByRole('button', { name: '따라 말하기 계속, 1쪽 2번째 문장, 현재 녹음 지우기' })
  await expect(nextEcho).toHaveText('No cats here!')
  await page.setViewportSize({ width: 320, height: 640 })
  await nextEcho.scrollIntoViewIfNeeded()
  await expect(nextEcho).toBeInViewport({ ratio: 1 })
  expect(await smallTargets(page)).toEqual([])
  expect(await visibleHangul(page)).toEqual([])
  await page.screenshot({ path: path.join(shotDir, 'echo-resume-320.png') })
  await compare.getByRole('button', { name: '책 소리 다음에 내 목소리 이어 듣기' }).click()
  await expect(compare.getByRole('button', { name: '내 목소리만 듣기' })).toHaveAttribute('aria-pressed', 'true')
  await nextEcho.click()
  await expect(compare).toHaveCount(0)
  await expect(nextEcho).toHaveCount(0)
  const continuedLine = flow.locator('.guide-reader-sentence[data-selected] button').first()
  await expect(continuedLine).toBeFocused()
  await expect(continuedLine).toBeInViewport({ ratio: 1 })
  await expect(flow.locator('.guide-reader-sentence[data-selected]')).toHaveText('No cats here!')
  await expect(flow.locator('.reader-speak-turn')).toBeVisible({ timeout: 10_000 })
  await expect(pageEcho).toHaveAttribute('aria-pressed', 'true')
  const audio = await page.evaluate(() => (window as unknown as { __audio: string[] }).__audio)
  expect(audio).not.toContain('remote')
  expect(fetched.filter(f => f.includes('clear/'))).toHaveLength(2)
  expect(audio.filter(x => x.startsWith('fail') && x !== 'fail:AbortError'), '재생 실패 없음(새 소리가 앞 소리를 멈춘 AbortError 제외)').toEqual([])
  expect(fetched.filter(f => !/^20[06] /.test(f)), '클립 응답 200·206(소리 요소의 부분 요청)').toEqual([])
  expect(errors).toEqual([])
})

test('두 목소리 실제 클립 재생 — 책장에서 이어 듣기', async ({ page }) => {
  const { errors } = await observeVoice(page)
  const flow = page.locator('.play-guide-flow')
  await page.goto('/?fixture=shelf-voice')
  await page.setViewportSize({ width: 390, height: 844 })
  await page.addScriptTag({ content: script })
  const reopen = page.getByRole('button', { name: 'Birds 다시 읽기' })
  await reopen.click()
  await flow.getByRole('button', { name: '여기서 끝까지 듣기' }).click()
  await expect(flow.locator('.guide-reader-sentence[data-lit]')).toHaveText('No cats here!', { timeout: 20_000 })
  await flow.getByRole('button', { name: '일시 정지' }).click()
  await flow.getByRole('button', { name: '책 닫기', exact: true }).click()
  await reopen.click()
  const resumeBook = flow.getByRole('button', { name: '듣던 곳부터 끝까지 듣기, 1쪽 2번째 문장' })
  await expect(resumeBook).toBeVisible()
  await expect(flow.getByRole('button', { name: '일시 정지' })).toHaveCount(0)
  for (const width of [320, 600, 820, 390]) {
    await page.setViewportSize({ width, height: 844 })
    await expect(resumeBook).toBeInViewport({ ratio: 1 })
    await expect(resumeBook).toBeEnabled()
    await resumeBook.click({ trial: true, timeout: 4000 })
  }
  expect(await smallTargets(page)).toEqual([])
  await page.screenshot({ path: path.join(shotDir, 'resume-book-390.png') })
  await flow.getByRole('button', { name: '책 닫기', exact: true }).click()
  const shortcut = page.getByRole('button', { name: 'Birds 이어 듣기, 1쪽 2번째 문장' })
  await expect(shortcut).toBeVisible()
  await page.getByRole('button', { name: '따라 읽기 가능한 책' }).click()
  await expect(shortcut).toHaveCount(0)
  await page.getByRole('button', { name: '책장 전체' }).click()
  await page.screenshot({ path: path.join(shotDir, 'resume-shelf-390.png') })
  const offset = await page.evaluate(() => (window as unknown as { __audio: string[] }).__audio.length)
  await shortcut.click()
  await expect.poll(() => page.evaluate(n => (window as unknown as { __audio: string[] }).__audio.slice(n), offset), { timeout: 20_000 })
    .toEqual(['play', 'ended:1.15', 'play', 'ended:1.36', 'play', 'ended:1.15'])
  await expect(flow.getByRole('button', { name: /듣던 곳부터/ })).toHaveCount(0)
  await expect(flow).toBeVisible()
  await flow.getByRole('button', { name: '책 닫기', exact: true }).click()
  await expect(shortcut).toHaveCount(0)
  await expect(reopen).toBeFocused()
  expect(errors).toEqual([])
})

test('두 목소리 실제 클립 재생 — 책장 검색에서 모아 듣고 따라 읽기', async ({ page }) => {
  const { errors } = await observeVoice(page)
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/?fixture=shelf-voice')
  await page.addScriptTag({ content: script })
  const flow = page.locator('.play-guide-flow')
  await page.getByRole('button', { name: '따라 읽기 가능한 책' }).click()
  await page.getByRole('searchbox', { name: '책장에서 제목이나 문장 찾기' }).fill('no cats')
  const searchOffset = await page.evaluate(() => (window as unknown as { __audio: string[] }).__audio.length)
  await page.getByRole('button', { name: 'Birds 찾은 문장 2개 열기' }).click()
  const hits = page.getByRole('dialog', { name: '표시한 문장' })
  await expect(hits.locator('mark')).toHaveText(['No cats', 'No cats'])
  const fromSearch = () => page.evaluate(n => (window as unknown as { __audio: string[] }).__audio.slice(n), searchOffset)
  expect(await fromSearch()).toEqual([])
  await hits.getByRole('button', { name: '찾은 문장 이어 듣기' }).click()
  await expect.poll(fromSearch, { timeout: 10000 }).toEqual(['play', 'ended:1.49', 'play', 'ended:1.49'])
  await hits.getByRole('button', { name: '2쪽 2번째 문장 그림과 함께 따라 읽기' }).click()
  await expect(flow.locator('.reader-speak-turn')).toBeVisible()
  await expect(flow.locator('.guide-reader-sentence[data-selected]')).toHaveText('No cats here!')
  expect(await fromSearch()).toEqual(['play', 'ended:1.49', 'play', 'ended:1.49', 'play', 'ended:1.49'])
  expect(errors).toEqual([])
})

test('책장에서 표시한 문장만 열고 마지막 표시를 지워도 초점이 남는다', async ({ page }) => {
  const errors: string[] = []
  await page.setViewportSize({ width: 320, height: 700 })
  await open(page, errors, 'collection')
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  const filter = button('표시한 문장이 있는 책')
  await expect(filter).toBeDisabled()
  await button('Birds 다시 읽기').click()
  await button('다음 쪽').click()
  await button('문장 표시와 모아 듣기, 문장 찾기').click()
  const sentence = button('2쪽 1번째 문장 표시 I see three birds.')
  await sentence.click()
  await button('문장 목록 닫기').click()
  await button('책 닫기').click()
  await expect(filter).toHaveText('1')
  await filter.click()
  await expect(page.locator('.play-guide-shelf li b')).toHaveText(['Birds'])
  await page.screenshot({ path: path.join(shotDir, 'shelf-marked-320.png') })
  const cover = button('Birds 표시한 문장 열기')
  await cover.click()
  await expect(button('표시한 문장만 보기')).toBeFocused()
  await expect(sentence).toHaveAttribute('aria-pressed', 'true')
  await button('2쪽 1번째 문장 펼치기').click()
  await expect(page.locator('.guide-reader-sentence[data-found]')).toHaveText('I see three birds.')
  await button('책 닫기').click()
  await expect(cover).toBeFocused()
  await cover.click()
  await sentence.click()
  await page.keyboard.press('Escape')
  await expect(button('문장 표시와 모아 듣기, 문장 찾기')).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(button('책장 전체')).toHaveAttribute('aria-pressed', 'true')
  await expect(button('Birds 다시 읽기')).toBeFocused()
  await expect(filter).toBeDisabled()
  expect(await page.evaluate(() => (window as unknown as { __walk: { saves: unknown[] } }).__walk.saves)).toEqual([])
  expect(errors).toEqual([])
})

test('collection recovers missing reading history without losing available books', async ({ page }) => {
  const errors: string[] = []
  await page.setViewportSize({ width: 320, height: 640 })
  await open(page, errors, 'collection-retry')
  const retry = page.getByRole('button', { name: '불러오지 못한 책장 다시 시도' })
  await expect(retry).toBeInViewport({ ratio: 1 })
  const all = page.getByRole('button', { name: '책장 전체' })
  await expect(all).toHaveText('1')
  await expect(page.locator('.play-guide-home-book')).toHaveCount(0)
  expect(await retry.evaluate(el => Math.min(el.clientWidth, el.clientHeight))).toBeGreaterThanOrEqual(64)
  expect(await page.locator('.play-guide-home').innerText()).not.toMatch(/[가-힣]/)
  await page.screenshot({ path: path.join(shotDir, 'shelf-retry-320.png') })
  await retry.click()
  await expect(all).toHaveText('4')
  await expect(all).toBeFocused()
  await expect(retry).toHaveCount(0)
  await page.getByRole('button', { name: 'A Walk Outside 다시 읽기' }).click()
  await expect(page.locator('.guide-reader')).toBeVisible()
  expect(errors).toEqual([])
})

test('collection search opens matching scenes from both shelves without starting narration', async ({ page }) => {
  const errors: string[] = []
  await page.setViewportSize({ width: 320, height: 740 })
  await open(page, errors, 'collection')
  const shelf = page.getByRole('group', { name: '내 책장' })
  const input = shelf.getByRole('searchbox')
  await shelf.getByRole('button', { name: '책장 펼쳐 보기' }).click()
  const covers = shelf.locator('.play-guide-shelf-book')
  await expect(covers).toHaveCount(4)
  for (const cover of await covers.all()) await expect(cover).toBeInViewport({ ratio: 1 })
  await page.screenshot({ path: path.join(shotDir, 'collection-grid-320.png') })
  await input.fill('Museum')
  await expect(shelf.locator('li b')).toHaveText(['At the Museum'])
  await input.fill('no such book')
  await expect(shelf.getByText('No matches')).toBeVisible()
  await input.fill('THREE   birds')
  await expect(shelf.locator('li b')).toHaveText(['Birds', 'A Walk Outside'])
  await expect(shelf.locator('mark')).toHaveText(['three birds', 'three birds'])
  expect(await shelf.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true)
  await page.screenshot({ path: path.join(shotDir, 'collection-search-320.png') })
  await page.evaluate(() => {
    document.addEventListener('play', () => { document.body.dataset.played = 'yes' }, true)
  })
  for (const title of ['Birds', 'A Walk Outside']) {
    const cover = shelf.getByRole('button', { name: title + ' 찾은 문장 1개 열기' })
    await cover.click()
    const panel = page.getByRole('dialog', { name: '표시한 문장' })
    await expect(panel.locator('mark')).toHaveText('three birds')
    await panel.getByRole('button', { name: '2쪽 1번째 문장 펼치기' }).click()
    await expect(page.locator('.guide-reader-sentence[data-found]')).toHaveText('I see three birds.')
    await expect(page.locator('body')).not.toHaveAttribute('data-played', 'yes')
    await page.locator('.play-guide-close').click()
    await expect(cover).toBeFocused()
    await expect(input).toHaveValue('THREE   birds')
  }
  await shelf.getByRole('button', { name: '듣기 가능한 책' }).click()
  await expect(shelf.locator('li b')).toHaveText(['Birds'])
  await shelf.getByRole('button', { name: '책장 검색 지우기' }).click()
  await expect(input).toBeFocused()
  await expect(covers).toHaveCount(3)
  expect(errors).toEqual([])
})

test('collection filters match reader modes across both shelves', async ({ page }) => {
  const errors: string[] = []
  await open(page, errors, 'collection')
  const shelf = page.getByRole('group', { name: '내 책장' })
  const button = (name: string) => shelf.getByRole('button', { name, exact: true })
  await expect(button('책장 전체')).toHaveText('4')
  await expect(button('듣기 가능한 책')).toHaveText('3')
  await expect(button('따라 읽기 가능한 책')).toHaveText('2')
  for (const width of [320, 390, 820]) {
    await page.setViewportSize({ width, height: 844 })
    expect(await shelf.evaluate(el => el.getBoundingClientRect().right <= innerWidth &&
      [...el.querySelectorAll('button')].every(b => b.offsetWidth >= 64 && b.offsetHeight >= 64))).toBe(true)
    await page.screenshot({ path: path.join(shotDir, `collection-${width}.png`) })
  }
  await button('듣기 가능한 책').click()
  await expect(shelf.locator('li b')).toHaveText(['Birds', 'At the Museum', 'On My Way'])
  await button('Birds 다시 읽기').click()
  await expect(page.locator('.guide-reader')).toHaveAttribute('data-mode', 'listen')
  await page.keyboard.press('Escape')
  await button('따라 읽기 가능한 책').click()
  await expect(shelf.locator('li b')).toHaveText(['Birds', 'On My Way'])
  for (const name of ['Birds', 'On My Way']) {
    await button(name + ' 다시 읽기').click()
    await expect(page.locator('.guide-reader')).toHaveAttribute('data-mode', 'echo')
    await page.locator('.play-guide-close').click()
    await expect(button(name + ' 다시 읽기')).toBeFocused()
    await expect(button('따라 읽기 가능한 책')).toHaveAttribute('aria-pressed', 'true')
  }
  await button('책장 전체').click()
  await expect(shelf.locator('li')).toHaveCount(4)
  // 이끎 책은 기존 읽기 방식만 기록한다. 오늘의 책 다시 읽기는 첫 응답을 보내지 않는다.
  expect(await page.evaluate(() => (window as unknown as { __walk: unknown }).__walk)).toEqual({ saves: [{ readMode: 'echo' }], checks: [], dictations: [], closed: false })
  expect(errors).toEqual([])
})

test('wide picture uses known proportions and keeps the next button still on a late load', async ({ page }) => {
  const errors: string[] = []
  await page.setViewportSize({ width: 390, height: 844 })
  await open(page, errors, 'collection')
  let release!: () => void
  const delayed = new Promise<void>(resolve => { release = resolve })
  await page.route('**/kids/ara-*.webp', async route => {
    if (route.request().url().includes('ara-2')) await delayed
    await route.fulfill({ contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="800" height="400"><rect width="800" height="400" fill="#34706c"/></svg>' })
  })
  await page.goto('/?fixture=shelf')
  await page.addScriptTag({ content: script })
  const cover = page.getByRole('button', { name: 'Birds 다시 읽기' })
  await cover.locator('img').evaluate((img: HTMLImageElement) => img.decode())
  const ahead = page.waitForRequest('**/kids/ara-2.webp', { timeout: 5000 })
  await cover.click()
  await ahead
  const image = page.locator('.guide-reader-picture')
  const next = page.locator('.guide-reader-next')
  await expect(page.locator('.reader-art[data-wide]')).toHaveCount(1)
  const space = await image.evaluate(img => img.clientHeight - img.clientWidth / 2)
  expect(space).toBeCloseTo(58, 0)
  await expect(next).toBeInViewport({ ratio: 1 })
  await page.locator('.reader-art-open').click()
  await page.getByRole('button', { name: '그림 닫기' }).click()
  await next.click()
  await expect(image).toHaveAttribute('src', /ara-2/)
  const top = () => next.evaluate(button => button.getBoundingClientRect().top)
  const before = await top()
  release()
  await image.evaluate((img: HTMLImageElement) => img.decode())
  await expect(page.locator('.reader-art[data-wide]')).toHaveCount(0)
  expect(await top()).toBeCloseTo(before, 0)
  await page.getByRole('button', { name: '앞 쪽' }).click()
  await next.click()
  await expect(page.locator('.reader-art[data-wide]')).toHaveCount(1)
  expect(await top()).toBeLessThan(before)
  for (const [width, height, art] of [[320, 640, 308], [390, 844, 378], [820, 1024, 804]]) {
    await page.setViewportSize({ width, height })
    await expect.poll(() => image.evaluate(el => el.clientWidth)).toBe(art)
    const layout = await image.evaluate(el => {
      const picture = el.getBoundingClientRect()
      const zoom = document.querySelector('.reader-art-open svg')!.getBoundingClientRect()
      const caption = document.querySelector('.guide-reader-text')!.getBoundingClientRect()
      return { clear: zoom.top >= picture.top + picture.width / 2, gap: caption.top - picture.top - picture.width / 2 }
    })
    expect(layout.clear).toBe(true)
    expect(layout.gap).toBeLessThanOrEqual(70)
    await expect(next).toBeInViewport({ ratio: 1 })
  }
  expect(errors).toEqual([])
})

test('home shelf opens a finished today book with no new scores', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  const errors: string[] = []
  await open(page, errors, 'shelf')
  const dialog = page.getByRole('dialog')
  await dialog.getByRole('radio', { name: '따라 읽기' }).click()
  expect(await visibleHangul(page)).toEqual([])
  for (const name of ['다음 쪽', '다 읽었어요']) await dialog.getByRole('button', { name, exact: true }).click()
  await expect(dialog).toHaveCount(0)
  const cover = page.getByRole('button', { name: 'Birds 다시 읽기' })
  await expect(cover).toBeFocused()
  await cover.click()
  await page.keyboard.press('Escape')
  await expect(cover).toBeFocused()
  expect(await page.evaluate(() => (window as unknown as { __walk: unknown }).__walk)).toMatchObject({ saves: [], checks: [], dictations: [] })
  expect(errors).toEqual([])
})

test('shelf bookmarks jump directly to saved scenes without finishing the book', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  const errors: string[] = []
  await open(page, errors, 'shelf-long')
  const trigger = page.getByRole('button', { name: /^그림으로 쪽 찾기/ })
  const panel = page.getByRole('dialog', { name: '그림으로 쪽 찾기' })
  const marks = page.getByRole('dialog', { name: '표시한 문장' })
  const highlight = page.getByRole('button', { name: '문장 표시와 모아 듣기' })
  for (const n of [7, 18]) {
    await trigger.click()
    await panel.getByRole('button', { name: `${n}쪽`, exact: true }).click()
    await page.getByRole('button', { name: '이 쪽 책갈피' }).click()
    await highlight.click()
    await marks.locator('.reader-mark').first().click()
    await page.keyboard.press('Escape')
  }
  await page.getByRole('button', { name: '책 닫기', exact: true }).click()
  await page.getByRole('button', { name: 'Birds 다시 읽기' }).click()
  await highlight.click()
  await marks.getByRole('button', { name: '표시한 문장만 보기' }).click()
  await expect(marks.locator('.reader-mark span')).toHaveText(['Look at the tree.', 'The birds fly away.'])
  await expect(marks.locator('.reader-mark-play')).toHaveCount(0)
  await expect(marks.locator('.reader-mark-missing')).toHaveCount(2)
  await expect(marks.locator('.reader-mark-actions')).toHaveCount(0)
  expect(await smallTargets(page)).toEqual([])
  expect(await visibleHangul(page)).toEqual([])
  await marks.locator('.reader-mark').first().click()
  await marks.locator('.reader-mark').first().click()
  await expect(marks.getByRole('button', { name: '현재 쪽 문장' })).toHaveAttribute('aria-pressed', 'true')
  await page.keyboard.press('Escape')
  await trigger.click()
  await panel.getByRole('button', { name: '책갈피만 보기, 2개' }).click()
  await expect(panel.locator('.reader-pages-grid button')).toHaveCount(2)
  expect(await smallTargets(page)).toEqual([])
  expect(await visibleHangul(page)).toEqual([])
  await page.screenshot({ path: path.join(shotDir, 'saved-scenes-390.png') })
  await panel.getByRole('button', { name: '18쪽, 책갈피' }).click()
  await expect(trigger).toHaveAccessibleName('그림으로 쪽 찾기, 18쪽 중 18쪽')
  await trigger.click()
  await expect(panel.locator('.reader-pages-grid button')).toHaveCount(18)
  await page.keyboard.press('Escape')
  await expect(trigger).toBeFocused()
  expect(await page.evaluate(() => (window as unknown as { __walk: unknown }).__walk)).toMatchObject({ saves: [], checks: [], dictations: [] })
  expect(errors).toEqual([])
})

test('320px에서 재생과 쪽 이동 단추 안에 키보드 초점이 남는다', async ({ page }) => {
  const errors: string[] = []
  await page.setViewportSize({ width: 320, height: 640 })
  await open(page, errors, 'shelf')
  const flow = page.locator('.play-guide-flow')
  for (const paper of ['어두운 바탕', '흰 바탕']) {
    await flow.getByRole('button', { name: '읽기 설정', exact: true }).click()
    await flow.getByRole('button', { name: paper, exact: true }).click()
    await page.keyboard.press('Escape')
    await page.keyboard.press('Tab')
    const tools = flow.locator('.reader-primary button:enabled, .reader-settings>button, .play-guide-close')
    expect(await tools.count()).toBeGreaterThanOrEqual(4)
    for (const tool of await tools.all()) {
      await tool.focus()
      await expect(tool).toBeFocused()
      const ring = await tool.evaluate(el => {
        const style = getComputedStyle(el)
        const width = parseFloat(style.outlineWidth)
        return {
          visible: style.outlineStyle === 'solid' && style.outlineColor === style.color && width >= 3,
          inside: parseFloat(style.outlineOffset) <= -width,
        }
      })
      expect(ring).toEqual({ visible: true, inside: true })
    }
  }
  expect(errors).toEqual([])
})

test('expanded reading keeps the page, hides training tools and restores keyboard focus', async ({ page }) => {
  const errors: string[] = []
  await page.setViewportSize({ width: 390, height: 844 })
  await open(page, errors, 'shelf')
  const flow = page.locator('.play-guide-flow')
  const button = (name: string) => flow.getByRole('button', { name, exact: true })
  const picture = flow.locator('.guide-reader-picture')
  const height = await picture.evaluate(el => el.clientHeight)
  await button('읽기 설정').click()
  await button('책 크게 보기').click({ timeout: 6000 })
  await expect(button('읽기 도구 다시 보기')).toBeFocused()
  await expect(flow.getByRole('radiogroup')).toHaveCount(0)
  await expect(button('문장 표시와 모아 듣기')).toHaveCount(0)
  expect(await picture.evaluate(el => el.clientHeight)).toBeGreaterThan(height)
  await button('다음 쪽').click()
  await expect(flow.locator('.reader-prose')).toHaveCSS('font-size', '30px')
  const art = await picture.boundingBox()
  if (!art) throw new Error('그림이 없습니다.')
  await page.mouse.click(art.x + art.width / 2, art.y + art.height / 2)
  const view = flow.locator('.reader-art-viewport')
  await expect(view).toBeFocused()
  await expect.poll(() => view.evaluate(el => el.scrollLeft)).toBeGreaterThan(0)
  const before = await view.evaluate(el => el.scrollLeft)
  await page.mouse.move(200, 300)
  await page.mouse.down()
  await page.mouse.move(110, 300)
  await page.mouse.up()
  expect(await view.evaluate(el => el.scrollLeft)).toBeGreaterThan(before)
  await button('더 확대').click()
  await page.screenshot({ path: path.join(shotDir, 'art-zoom-390.png') })
  await button('한 화면에 맞추기').click()
  expect(await view.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true)
  await page.keyboard.press('Escape')
  await expect(button('그림 확대')).toBeFocused()
  await expect(flow.locator('.reader-page-position')).toHaveText('2 / 2')
  for (const [width, height] of [[320, 568], [390, 844], [820, 1180], [1180, 820]]) {
    await page.setViewportSize({ width, height })
    await flow.evaluate(el => { el.scrollTop = 0 })
    await expect(button('읽기 도구 다시 보기')).toBeInViewport({ ratio: 1 })
    const sentence = flow.locator('.reader-prose').first()
    await expect(sentence).toBeInViewport({ ratio: 1 })
    await expect(flow.locator('.reader-primary')).toBeInViewport({ ratio: 1 })
    expect(await sentence.evaluate(el => Math.min(el.clientWidth, el.clientHeight))).toBeGreaterThanOrEqual(64)
    expect(await flow.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true)
    expect(await smallTargets(page)).toEqual([])
    expect(await visibleHangul(page)).toEqual([])
    await page.screenshot({ path: path.join(shotDir, `expanded-${width}.png`) })
  }
  await button('읽기 도구 다시 보기').click()
  await expect(button('읽기 설정')).toBeFocused()
  await expect(flow.getByRole('radiogroup')).toBeVisible()
  await expect(flow.locator('.guide-reader-text')).toContainText('I see three birds.')
  expect(await page.evaluate(() => (window as unknown as { __walk: unknown }).__walk)).toMatchObject({ saves: [], checks: [], dictations: [] })
  expect(errors).toEqual([])
})

test('문장 찾기와 표시한 문장도 고른 종이색과 글자 대비를 유지한다', async ({ page }) => {
  const errors: string[] = []
  await page.setViewportSize({ width: 390, height: 844 })
  await open(page, errors, 'shelf')
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  for (const label of ['흰 바탕', '크림색 바탕', '민트색 바탕', '어두운 바탕']) {
    await button('읽기 설정').click()
    await button(label).click()
    const paper = await button(label).evaluate(el => getComputedStyle(el).backgroundColor)
    await page.keyboard.press('Escape')
    await expect(page.locator('.guide-reader-text')).toHaveCSS('background-color', paper)
    await button('문장 표시와 모아 듣기, 문장 찾기').click()
    const dialog = page.getByRole('dialog', { name: '표시한 문장' })
    const row = dialog.locator('.reader-mark').first()
    await expect(row).toHaveCSS('background-color', paper)
    await expect(dialog.locator('.reader-find')).toHaveCSS('background-color', paper)
    await dialog.getByRole('searchbox').fill('tree')
    await expect(row).toHaveCSS('background-color', paper)
    await expect(row.locator('mark')).toHaveText('tree')
    const ratio = await row.evaluate(el => {
      function luminance(rgb: string) {
        return rgb.match(/[0-9.]+/g)!.slice(0, 3).map(v => Number(v) / 255)
          .map(n => n <= 0.04045 ? n / 12.92 : ((n + 0.055) / 1.055) ** 2.4)
          .reduce((total, n, i) => total + n * [0.2126, 0.7152, 0.0722][i], 0)
      }
      const style = getComputedStyle(el)
      const a = luminance(style.color), b = luminance(style.backgroundColor)
      return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)
    })
    expect(ratio).toBeGreaterThanOrEqual(13)
    await row.click()
    await expect(row.locator('[lang=en]')).toHaveCSS('text-decoration-line', 'underline')
    await page.screenshot({ path: path.join(shotDir, 'search-' + await page.locator('.guide-reader').getAttribute('data-paper') + '.png') })
    await row.click()
    await button('문장 목록 닫기').click()
  }
  expect(errors).toEqual([])
})

test('reading themes preview the selected sentence and persist after closing the book', async ({ page }) => {
  const errors: string[] = []
  await page.setViewportSize({ width: 390, height: 844 })
  await open(page, errors, 'shelf')
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  await button('읽기 설정').click()
  const panel = page.getByRole('dialog', { name: '읽기 환경' })
  await expect(panel.locator('.reader-sample')).toHaveText('Look at the tree.')
  for (const [label, family] of [['둥근 글꼴', 'Trebuchet'], ['고정폭 글꼴', 'Consolas'], ['명조 글꼴', 'Georgia']]) {
    await button(label).click()
    await expect(panel.locator('.reader-sample')).toHaveCSS('font-family', new RegExp(family))
    await expect(page.locator('.reader-prose').first()).toHaveCSS('font-family', new RegExp(family))
  }
  for (const label of ['크림색 바탕', '어두운 바탕', '흰 바탕', '민트색 바탕']) {
    await button(label).click()
    const sheet = await button(label).evaluate(el => getComputedStyle(el).backgroundColor)
    await expect(page.locator('.guide-reader-text')).toHaveCSS('background-color', sheet)
    await expect(panel.locator('.reader-sample')).toHaveCSS('background-color', sheet)
    await expect(button(label)).toHaveAttribute('aria-pressed', 'true')
  }
  await button('글자 크기 140%').click()
  for (const [width, height] of [[320, 568], [390, 844], [1180, 820]]) {
    await page.setViewportSize({ width, height })
    expect(await panel.evaluate(el => el.scrollWidth <= el.clientWidth && el.scrollHeight <= el.clientHeight)).toBe(true)
    expect(await smallTargets(page)).toEqual([])
    expect(await visibleHangul(page)).toEqual([])
    await page.screenshot({ path: path.join(shotDir, `settings-${width}.png`) })
  }
  await page.keyboard.press('Escape')
  await expect(button('읽기 설정')).toBeFocused()
  await button('책 닫기').click()
  await button('Birds 다시 읽기').click()
  await expect(page.locator('.guide-reader')).toHaveAttribute('data-paper', 'mint')
  await expect(page.locator('.guide-reader')).toHaveAttribute('data-typeface', 'serif')
  expect(errors).toEqual([])
})

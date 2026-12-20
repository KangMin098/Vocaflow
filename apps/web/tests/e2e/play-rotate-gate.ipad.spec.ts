// apps/web/tests/e2e/play-rotate-gate.ipad.spec.ts
// Play 는 가로 패드 전용이다(2026-12-20). 세로 패드·좁은 화면에서는 「가로로 돌려 주세요」 문만 보이고,
// 가로 패드에서는 문이 없고 앱이 보인다. 서버·DB 없이 실제 CSS 와 실제 컴포넌트 마크업만 쓴다.
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'

import { expect, test, type Page } from '@playwright/test'

const kids = path.join(__dirname, '../../src/components/kids')
const css = ['kids.css', 'play-rotate.css'].map(name => readFileSync(path.join(kids, name), 'utf8')).join('\n')
const web = path.resolve(__dirname, '../..'), root = path.resolve(web, '../..')
const requireTool = createRequire(path.join(web, 'package.json'))
let gate = ''
test.beforeAll(async () => {
  // 실제 컴포넌트를 esbuild 로 묶어 서버 렌더한 마크업을 쓴다(다른 Play 픽스처와 같은 방식).
  const { build } = requireTool(requireTool.resolve('esbuild', { paths: [path.join(root, 'node_modules/.pnpm/node_modules')] })) as { build: (options: Record<string, unknown>) => Promise<{ outputFiles: { text: string }[] }> }
  const result = await build({ stdin: { contents: "import { createElement } from 'react'; import { renderToStaticMarkup } from 'react-dom/server'; import { PlayRotateGate } from './src/components/kids/PlayRotateGate'; module.exports = renderToStaticMarkup(createElement(PlayRotateGate))", resolveDir: web, loader: 'tsx' }, bundle: true, write: false, platform: 'node', format: 'cjs', jsx: 'automatic', external: ['react', 'react-dom', 'react/jsx-runtime'] })
  const holder = { exports: '' as unknown }
  new Function('module', 'require', result.outputFiles[0].text)(holder, requireTool)
  gate = String(holder.exports)
  expect(gate).toContain('play-rotate-gate')
})

test.use({ trace: 'off', video: 'off', screenshot: 'only-on-failure' })

async function open(page: Page) {
  await page.setContent(`<!doctype html><html lang="ko"><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>html,body{margin:0}${css}</style></head><body><div class="kids-root">${gate}<main id="app"><button type="button">Play</button></main></div></body></html>`)
}

test('the pad shows Play only in landscape and the turn-sideways gate otherwise', async ({ page }, info) => {
  await open(page)
  const size = page.viewportSize()!
  const landscapePad = size.width > size.height && size.width >= 960
  const door = page.locator('.play-rotate-gate')
  if (landscapePad) {
    await expect(door).toBeHidden()
    await expect(page.locator('#app')).toBeVisible()
  } else {
    await expect(door).toBeVisible()
    await expect(page.locator('#app')).toBeHidden()
    await expect(page.getByText('Turn your pad sideways')).toBeVisible()
    const box = await page.locator('.play-rotate-text').boundingBox()
    expect(box!.x).toBeGreaterThanOrEqual(0)
    expect(box!.x + box!.width).toBeLessThanOrEqual(size.width)
  }
  await page.screenshot({ path: info.outputPath('rotate-gate.png') })
})

test('a narrow landscape window or a phone also gets only the gate', async ({ page }) => {
  await open(page)
  for (const viewport of [{ width: 900, height: 600 }, { width: 844, height: 390 }, { width: 390, height: 844 }]) {
    await page.setViewportSize(viewport)
    await expect(page.locator('.play-rotate-gate')).toBeVisible()
    await expect(page.locator('#app')).toBeHidden()
  }
  await page.setViewportSize({ width: 1180, height: 820 })
  await expect(page.locator('.play-rotate-gate')).toBeHidden()
  await expect(page.locator('#app')).toBeVisible()
})

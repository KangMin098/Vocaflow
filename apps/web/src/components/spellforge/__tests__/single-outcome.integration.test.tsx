// apps/web/src/components/spellforge/__tests__/single-outcome.integration.test.tsx
// 실제 SpellForge DOM · 세션 훅 · FSRS · 브라우저 대기열 통합. Auth/서버 경계만 대역으로 분리한다.
import fs from 'node:fs'
import http from 'node:http'
import os from 'node:os'
import path from 'node:path'
import { createHash } from 'node:crypto'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import type { Browser, Page } from '@playwright/test'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

const web = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../..')
const req = createRequire(path.join(web, 'package.json'))
const { chromium } = req('@playwright/test') as typeof import('@playwright/test')
const esbuild = createRequire(req.resolve('vite'))('esbuild') as { build: (options: Record<string, unknown>) => Promise<unknown> }
const cssPath = process.env.SPELLFORGE_CSS
const shotsPath = process.env.SPELLFORGE_SHOTS

const DOUBLES: Record<string, string> = {
  'navigation.ts': `export function usePathname() { return '/spellforge/play' }`,
  'link.tsx': `import { createElement } from 'react'
export default function Link({ href, children, prefetch, ...props }) { return createElement('a', { href, ...props }, children) }`,
  'auth.ts': `const guard = { status: 'same' }
export function useStoryAuthGuard() { return { guard, status: 'same' } }`,
  'flush.ts': `export async function flushPendingSession() {}`,
  'leave.ts': `export function useSrsFlushOnLeave() {}`,
  'escape.ts': `export function useSessionEscape() {}`,
  'recommend.ts': `export function useNextAction() { return null }`,
  'score.ts': `export function useRecordGameScore() {}`,
}

const ENTRY = `import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { SpellForge } from '@/components/spellforge/SpellForge'
const word = (id, text, meaning) => ({ id, text, meaning, pos: 'noun', pronunciation: '', exampleSentence: '' })
createRoot(document.getElementById('root')).render(<StrictMode><SpellForge
  textId="synthetic-source" textTitle="합성 연습 자료" backHref="/spellforge" viewerId="synthetic-learner"
  words={[word('synthetic-cat', 'cat', '고양이'), word('synthetic-dog', 'dog', '개')]} /></StrictMode>)`

let browser: Browser
let server: http.Server
let origin = ''
let cssHash: string | null = null
let sourceHash = ''

beforeAll(async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'spellforge-outcome-'))
  for (const [name, source] of Object.entries(DOUBLES)) fs.writeFileSync(path.join(dir, name), source)
  fs.writeFileSync(path.join(dir, 'entry.tsx'), ENTRY)
  sourceHash = createHash('sha256').update(fs.readFileSync(path.join(web, 'src/components/spellforge/SpellForge.tsx'))).digest('hex')
  await esbuild.build({
    entryPoints: [path.join(dir, 'entry.tsx')], bundle: true, outdir: dir, entryNames: 'app', format: 'esm',
    jsx: 'automatic', logLevel: 'error', banner: { js: 'globalThis.process ??= { env: {} };' },
    define: { 'process.env.NODE_ENV': '"development"' }, nodePaths: [path.join(web, 'node_modules')],
    loader: { '.module.css': 'local-css', '.css': 'empty' },
    alias: {
      'next/navigation': path.join(dir, 'navigation.ts'), 'next/link': path.join(dir, 'link.tsx'),
      '@/components/library/story/use-story-auth-guard': path.join(dir, 'auth.ts'),
      '@/lib/srs/flush-session': path.join(dir, 'flush.ts'), '@/hooks/useSrsFlushOnLeave': path.join(dir, 'leave.ts'),
      '@/components/layout/session-escape': path.join(dir, 'escape.ts'),
      '@/lib/recommend/use-next-action': path.join(dir, 'recommend.ts'), '@/lib/scores/record-score': path.join(dir, 'score.ts'),
      '@': path.join(web, 'src'),
    },
  })
  if (cssPath) {
    const css = fs.readFileSync(cssPath)
    cssHash = createHash('sha256').update(css).digest('hex')
    fs.writeFileSync(path.join(dir, 'tw.css'), css)
  }
  if (shotsPath) fs.mkdirSync(shotsPath, { recursive: true })
  const moduleCss = fs.existsSync(path.join(dir, 'app.css')) ? '<link rel="stylesheet" href="app.css">' : ''
  fs.writeFileSync(path.join(dir, 'index.html'), `<!doctype html><html lang="ko"><head><meta charset="utf-8">${cssPath ? '<link rel="stylesheet" href="tw.css">' : ''}${moduleCss}</head><body><div id="root"></div><script type="module" src="app.js"></script></body></html>`)
  server = http.createServer((request, response) => {
    const pathname = new URL(request.url ?? '/', 'http://fixture').pathname
    if (pathname === '/favicon.ico') { response.writeHead(204).end(); return }
    const filename = ({ '/': 'index.html', '/app.js': 'app.js', '/app.css': 'app.css', '/tw.css': 'tw.css' } as Record<string, string>)[pathname]
    if (request.method !== 'GET' || !filename || !fs.existsSync(path.join(dir, filename))) {
      response.writeHead(404).end()
      return
    }
    response.writeHead(200, { 'content-type': filename.endsWith('.js') ? 'text/javascript' : filename.endsWith('.css') ? 'text/css' : 'text/html; charset=utf-8' })
    response.end(fs.readFileSync(path.join(dir, filename)))
  })
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
  origin = `http://127.0.0.1:${(server.address() as { port: number }).port}`
  browser = await chromium.launch()
}, 120_000)

afterAll(async () => {
  await browser?.close()
  await new Promise<void>((resolve) => server ? server.close(() => resolve()) : resolve())
})

interface PendingRow { word: string; module: string; owner: string }
const pending = (page: Page) => page.evaluate(() => (JSON.parse(localStorage.getItem('srs_pending') ?? '[]') as PendingRow[]).map(({ word, module, owner }) => ({ word, module, owner })))
const expected = (word: string): PendingRow => ({ word, module: 'spellforge', owner: 'synthetic-learner' })

async function open(width: number) {
  const page = await browser.newPage({ viewport: { width, height: 900 } })
  const outbound: string[] = []
  const pageErrors: string[] = []
  const consoleErrors: string[] = []
  const consoleWarnings: string[] = []
  await page.route('**/*', (route) => route.request().url().startsWith(`${origin}/`) ? route.continue() : (outbound.push(route.request().url()), route.abort()))
  page.on('pageerror', (error) => pageErrors.push(String(error)))
  page.on('console', (message) => {
    if (message.type() === 'error') consoleErrors.push(message.text())
    if (message.type() === 'warning') consoleWarnings.push(message.text())
  })
  await page.addInitScript(() => {
    localStorage.clear()
    localStorage.setItem('spellforge:mode', 'delayed')
    const win = window as unknown as { __confirmCalls: number; __fetchCalls: number }
    win.__confirmCalls = 0
    win.__fetchCalls = 0
    window.confirm = () => { win.__confirmCalls += 1; return true }
    window.fetch = () => { win.__fetchCalls += 1; return Promise.reject(new Error('Actual fetch is disabled in this fixture')) }
    Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: undefined })
    delete (window as unknown as { speechSynthesis?: unknown }).speechSynthesis
  })
  await page.goto(`${origin}/`)
  await page.getByLabel('단어 입력', { exact: true }).waitFor()
  return { page, outbound, pageErrors, consoleErrors, consoleWarnings }
}

describe('SpellForge 실제 부모 DOM — 현재 단어의 최종 결과 한 번', () => {
  for (const width of [1280, 1440]) {
    for (const secondAction of ['confirm', 'skip'] as const) {
      it(`${width}px 같은 task 확정 + ${secondAction}, 다음 단어도 별도로 평가`, async () => {
        const fixture = await open(width)
        const { page } = fixture
        try {
          const input = page.getByLabel('단어 입력', { exact: true })
          await input.fill('cat')
          await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur())
          await page.keyboard.press('Tab')
          const initial = await page.evaluate(() => {
            const buttons = [...document.querySelectorAll<HTMLButtonElement>('button')]
              .filter((button) => button.textContent?.includes('정답 확인') || button.textContent?.includes('건너뛰기'))
            const focused = document.activeElement as HTMLElement
            const style = getComputedStyle(focused)
            return {
              overflowPx: document.documentElement.scrollWidth - window.innerWidth,
              buttons: buttons.map((button) => { const rect = button.getBoundingClientRect(); return { label: button.textContent?.trim(), width: rect.width, height: rect.height, right: rect.right } }),
              focus: { label: focused.textContent?.trim(), outline: style.outlineStyle, outlineWidth: style.outlineWidth, outlineColor: style.outlineColor },
            }
          })
          if (cssPath) {
            expect(initial.overflowPx).toBeLessThanOrEqual(0)
            expect(initial.buttons).toHaveLength(2)
            for (const button of initial.buttons) {
              expect(button.width).toBeGreaterThanOrEqual(44)
              expect(button.height).toBeGreaterThanOrEqual(44)
              expect(button.right).toBeLessThanOrEqual(width)
            }
            expect(initial.focus.label).toContain('정답 확인')
            expect(initial.focus.outline).toBe('solid')
            expect(parseFloat(initial.focus.outlineWidth)).toBeGreaterThan(0)
          }
          const stem = `pc-${width}-${secondAction}`
          if (shotsPath) await page.screenshot({ path: path.join(shotsPath, `${stem}-focus.png`) })
          await page.evaluate((second) => {
            const inputElement = document.querySelector<HTMLInputElement>('input[aria-label="단어 입력"]')!
            inputElement.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', bubbles: true, cancelable: true }))
            if (second === 'confirm') {
              inputElement.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', bubbles: true, cancelable: true }))
            } else {
              [...document.querySelectorAll<HTMLButtonElement>('button')].find((button) => button.textContent?.includes('건너뛰기'))!.click()
            }
          }, secondAction)
          const firstPending = await pending(page)
          expect(firstPending).toEqual([expected('cat')])
          expect(await page.evaluate(() => (window as unknown as { __confirmCalls: number }).__confirmCalls)).toBe(0)
          await page.getByRole('dialog', { name: '정답 확인', exact: true }).waitFor({ state: 'visible' })
          if (shotsPath) await page.screenshot({ path: path.join(shotsPath, `${stem}-first-outcome.png`) })
          await page.keyboard.press('Enter')
          await page.waitForFunction(() => document.querySelector<HTMLInputElement>('input[aria-label="단어 입력"]')?.value === '')
          await input.fill('dog')
          await input.press('Enter')
          const nextPending = await pending(page)
          expect(nextPending).toEqual([expected('cat'), expected('dog')])
          const fetchCalls = await page.evaluate(() => (window as unknown as { __fetchCalls: number }).__fetchCalls)
          expect(fetchCalls).toBe(0)
          expect(fixture.outbound).toEqual([])
          expect(fixture.pageErrors).toEqual([])
          expect(fixture.consoleErrors).toEqual([])
          expect(fixture.consoleWarnings).toEqual([])
          const measurement = {
            url: page.url(), viewport: { width, height: 900 }, secondAction, sourceSha256: sourceHash, cssSha256: cssHash,
            initial, firstPending, nextPending, confirmCalls: 0, fetchCalls,
            outbound: fixture.outbound, pageErrors: fixture.pageErrors, consoleErrors: fixture.consoleErrors, consoleWarnings: fixture.consoleWarnings,
            boundaries: { auth: '대역', flush: '대역', score: '대역', speech: '비활성', actualSessionHook: true, actualFsrsAndLocalQueue: true },
            unmeasured: ['실제 Auth/DB 영속화', '정상 Next 앱 전체 경로', 'axe', '스크린리더', '사람 사용성', '학습 효과'],
          }
          if (shotsPath) fs.writeFileSync(path.join(shotsPath, `${stem}-measurements.json`), JSON.stringify(measurement, null, 2))
          console.log(`SpellForge mounted: ${width}px ${secondAction} URL=${page.url()} 첫 단어=1 다음 단어=2 외부요청=0 페이지/콘솔오류=0`)
        } finally {
          await page.close()
        }
      }, 40_000)
    }
  }
})

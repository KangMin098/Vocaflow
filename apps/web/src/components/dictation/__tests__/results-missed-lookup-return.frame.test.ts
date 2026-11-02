// apps/web/src/components/dictation/__tests__/results-missed-lookup-return.frame.test.ts
// T-0394 — 실제 SessionFrame(WordVault 검색 셸)을 chromium 에 마운트해 닫기 · Esc 의 목적지를 본다.
//   놓친 낱말 링크(missedWordLookupHref)로 연 /wordvault/browse 에서 닫기 href 와 Esc router.push 가
//   지금 확인된 결과(/dictate/results?sessionId=…&from=원래 글)를 가리키는지, 확인된 결과가 없던 링크는 예전처럼 /wordvault 인지.
//   next/navigation · next/link 만 대역(경계). 브라우저 기록 추측 · 스크롤 보존은 보지 않는다(약속하지 않는다).
import fs from 'node:fs'
import http from 'node:http'
import os from 'node:os'
import path from 'node:path'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import type { Browser, Page } from '@playwright/test'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'

import { dictationFrom, missedWordLookupHref } from '@/lib/dictation/return'

const here = path.dirname(fileURLToPath(import.meta.url))
const web = path.resolve(here, '../../../..')
const req = createRequire(path.join(web, 'package.json'))
const { chromium } = req('@playwright/test') as typeof import('@playwright/test')
const esbuild = createRequire(req.resolve('vite'))('esbuild') as { build: (o: Record<string, unknown>) => Promise<unknown> }

// 라우터 경계 대역 — pathname 은 실제 주소창에서, push 는 기록만(실제 이동 없음)
const NAV_DOUBLE = `
export const usePathname = () => location.pathname
export const useRouter = () => ({ push: (h) => (globalThis.__pushed ??= []).push(h), replace: () => {}, prefetch: () => {} })
export const useSearchParams = () => new URLSearchParams(location.search)
`
const LINK_DOUBLE = `
import { createElement } from 'react'
export default function Link({ href, prefetch, children, ...rest }) { return createElement('a', { href, ...rest }, children) }
`
const ENTRY = `
import { createRoot } from 'react-dom/client'
import { SessionFrame } from '@/components/layout/SessionFrame'
createRoot(document.getElementById('root')).render(<SessionFrame><p data-testid="vault">vault</p></SessionFrame>)
`

const UPSTREAM = '/text/t1?mode=read'
let browser: Browser
let server: http.Server
let origin = ''

beforeAll(async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 't0394-'))
  fs.writeFileSync(path.join(dir, 'nav.ts'), NAV_DOUBLE)
  fs.writeFileSync(path.join(dir, 'link.ts'), LINK_DOUBLE)
  fs.writeFileSync(path.join(dir, 'entry.tsx'), ENTRY)
  await esbuild.build({
    entryPoints: [path.join(dir, 'entry.tsx')],
    bundle: true,
    outfile: path.join(dir, 'app.js'),
    format: 'esm',
    jsx: 'automatic',
    logLevel: 'error',
    banner: { js: 'globalThis.process ??= { env: {} };' },
    define: { 'process.env.NODE_ENV': '"development"' },
    nodePaths: [path.join(web, 'node_modules')],
    loader: { '.css': 'empty' },
    alias: {
      'next/navigation': path.join(dir, 'nav.ts'),
      'next/link': path.join(dir, 'link.ts'),
      '@': path.join(web, 'src'),
    },
  })
  const html = `<!doctype html><html lang="ko"><head><meta charset="utf-8"></head><body><div id="root"></div><script type="module" src="/app.js"></script></body></html>`
  server = http.createServer((q, s) => {
    const p = new URL(q.url ?? '/', 'http://x').pathname
    if (p === '/app.js') {
      s.writeHead(200, { 'content-type': 'text/javascript' })
      return void fs.createReadStream(path.join(dir, 'app.js')).pipe(s)
    }
    s.writeHead(200, { 'content-type': 'text/html; charset=utf-8' })
    s.end(html)
  })
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r))
  origin = `http://127.0.0.1:${(server.address() as { port: number }).port}`
  browser = await chromium.launch()
}, 120_000)

afterAll(async () => {
  await browser?.close()
  server?.close()
})

async function open(href: string): Promise<Page> {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } })
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(String(e)))
  await page.goto(`${origin}${href}`)
  await page.locator('[data-testid="vault"]').waitFor({ timeout: 10_000 }).catch((e) => {
    throw new Error(`mount failed: ${errors.join(' | ')} ${String(e)}`)
  })
  ;(page as Page & { __errors: string[] }).__errors = errors
  return page
}
const closeHref = (page: Page) => page.locator('a[aria-label^="세션 닫기"]').getAttribute('href')
const pushed = (page: Page) => page.evaluate(() => (globalThis as unknown as { __pushed?: string[] }).__pushed ?? [])

describe('WordVault SessionFrame 닫기/Esc — 놓친 낱말 복귀 합성(chromium)', () => {
  it('확인된 결과에서 연 검색: 닫기 href · Esc 가 같은 결과(+원래 from)로, 그 결과의 from 은 읽던 글', async () => {
    const expected = '/dictate/results?sessionId=sess-a&from=%2Ftext%2Ft1%3Fmode%3Dread'
    const page = await open(missedWordLookupHref('rock & roll', 'sess-a', UPSTREAM)!)
    await vi.waitFor(async () => expect(await closeHref(page)).toBe(expected))
    await page.keyboard.press('Escape')
    await vi.waitFor(async () => expect(await pushed(page)).toEqual([expected]))
    expect(dictationFrom(new URL(expected, 'http://x').searchParams.get('from'))).toBe(UPSTREAM)
    expect((page as Page & { __errors: string[] }).__errors).toEqual([])
    await page.close()
  }, 60_000)

  it('확인된 결과가 없던 링크(복귀 없음): 예전처럼 /wordvault 로 닫힌다 — 새 주장 없음', async () => {
    const page = await open(missedWordLookupHref('drought', null, UPSTREAM)!)
    await page.waitForTimeout(50)
    expect(await closeHref(page)).toBe('/wordvault')
    await page.keyboard.press('Escape')
    await vi.waitFor(async () => expect(await pushed(page)).toEqual(['/wordvault']))
    await page.close()
  }, 60_000)
})

// output/claude-team/dictation-missed-lookup-return/ui-capture.mjs
// T-0394 UI 게이트 — journey 테스트의 같은 대역 · 같은 앱 CSS 빌드를 재사용해(상수를 테스트 파일에서 그대로 읽는다)
// PC 1280/1440 에서 결과의 놓친 낱말 링크 · WordVault SessionFrame 닫기의 키보드 초점 · 44px · 넘침을 재고 화면을 찍는다.
// 실행: node output/claude-team/dictation-missed-lookup-return/ui-capture.mjs  (cwd = worktree 루트)
import fs from 'node:fs'
import http from 'node:http'
import os from 'node:os'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
import { createRequire } from 'node:module'

const root = process.cwd()
const web = path.join(root, 'apps/web')
const out = path.join(root, 'output/claude-team/dictation-missed-lookup-return')
const req = createRequire(path.join(web, 'package.json'))
const { chromium } = req('@playwright/test')
const viteReq = createRequire(createRequire(req.resolve('vitest/package.json')).resolve('vite'))
const esbuild = viteReq('esbuild')
const src = fs.readFileSync(path.join(web, 'src/components/dictation/__tests__/results-missed-lookup-return.journey.test.ts'), 'utf8')
const take = (n) => {
  const m = src.match(new RegExp('const ' + n + ' = `([\\s\\S]*?)`\\r?\\n'))
  if (!m) throw new Error('missing ' + n)
  return m[1]
}
const RESULT = '/dictate/results?sessionId=sess-a&from=%2Ftext%2Ft1%3Fmode%3Dread'

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 't0394ui-'))
const files = { 'nav.tsx': take('NAV_DOUBLE'), 'link.tsx': take('LINK_DOUBLE'), 'persist.ts': take('PERSIST_DOUBLE'), 'null.ts': take('NULL_DOUBLE'), 'entry.tsx': take('ENTRY') }
files['supabase.ts'] = src.match(/const SUPABASE_DOUBLE = `([^`]*)`/)[1]
for (const [n, c] of Object.entries(files)) fs.writeFileSync(path.join(dir, n), c)
const tokens = path.join(web, '../../packages/design-tokens/src/').split(path.sep).join('/')
fs.writeFileSync(path.join(dir, 'globals.input.css'), fs.readFileSync(path.join(web, 'src/app/globals.css'), 'utf8').split('@vocaflow/design-tokens/').join(tokens))
execFileSync(process.execPath, [req.resolve('tailwindcss/lib/cli.js'), '-c', path.join(web, 'tailwind.config.ts'), '-i', path.join(dir, 'globals.input.css'), '-o', path.join(dir, 'app.css')], { cwd: web, stdio: 'pipe' })
const swap = { 'next/navigation': 'nav.tsx', 'next/link': 'link.tsx', '@/lib/dictation/persist': 'persist.ts', '@/lib/supabase/client': 'supabase.ts', '@/lib/recommend/use-next-action': 'null.ts', '@/components/recommend/NextActionCard': 'null.ts' }
await esbuild.build({
  entryPoints: [path.join(dir, 'entry.tsx')], bundle: true, outfile: path.join(dir, 'app.js'), format: 'esm', jsx: 'automatic', logLevel: 'error',
  banner: { js: 'globalThis.process ??= { env: {} };' }, define: { 'process.env.NODE_ENV': '"development"' },
  nodePaths: [path.join(web, 'node_modules')], loader: { '.css': 'empty' }, alias: { '@': path.join(web, 'src') },
  plugins: [{ name: 'doubles', setup(b) { b.onResolve({ filter: /^(next\/navigation|next\/link|@\/lib\/dictation\/persist|@\/lib\/supabase\/client|@\/lib\/recommend\/use-next-action|@\/components\/recommend\/NextActionCard)$/ }, (a) => ({ path: path.join(dir, swap[a.path]) })) } }],
})
const html = '<!doctype html><html lang="ko"><head><meta charset="utf-8"><link rel="stylesheet" href="/app.css"></head><body><div id="root"></div><script type="module" src="/app.js"></script></body></html>'
const server = http.createServer((q, s) => {
  const p = new URL(q.url ?? '/', 'http://x').pathname
  if (p === '/app.js' || p === '/app.css') { s.writeHead(200, { 'content-type': p.endsWith('.js') ? 'text/javascript' : 'text/css' }); return void fs.createReadStream(path.join(dir, p.slice(1))).pipe(s) }
  s.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); s.end(html)
})
await new Promise((r) => server.listen(0, '127.0.0.1', r))
const origin = `http://127.0.0.1:${server.address().port}`
const browser = await chromium.launch()

// 키보드 Tab 으로 대상에 닿을 때까지(최대 60번) — 실제 초점 순서로만 도달한다
async function tabTo(page, selector) {
  for (let i = 0; i < 60; i++) {
    await page.keyboard.press('Tab')
    if (await page.evaluate((s) => document.activeElement?.matches(s) ?? false, selector)) return i + 1
  }
  return -1
}
const measure = (page, selector) => page.evaluate((s) => {
  const el = document.querySelector(s)
  const r = el.getBoundingClientRect(); const cs = getComputedStyle(el)
  const ring = (parseFloat(cs.outlineWidth) > 0 && cs.outlineStyle !== 'none') || (cs.boxShadow && cs.boxShadow !== 'none')
  return { focused: document.activeElement === el, focusVisible: el.matches(':focus-visible'), ringVisible: Boolean(ring), outline: `${cs.outlineStyle} ${cs.outlineWidth} ${cs.outlineColor}`, boxShadow: cs.boxShadow,
    width: Math.round(r.width * 10) / 10, height: Math.round(r.height * 10) / 10, overflowX: document.documentElement.scrollWidth - document.documentElement.clientWidth }
}, selector)

const LINK = '[data-testid="missed-word-vault-link"]'
const CLOSE = 'a[aria-label^="세션 닫기"]'
const rows = []
for (const width of [1280, 1440]) {
  const page = await browser.newPage({ viewport: { width, height: 900 } })
  const errors = []; page.on('pageerror', (e) => errors.push(String(e)))
  await page.goto(origin + RESULT)
  await page.locator(LINK).first().waitFor({ timeout: 15000 })
  const linkTabs = await tabTo(page, LINK)
  const link = await measure(page, LINK)
  const linkShot = path.join(out, `ui-${width}-results-link-focus.png`)
  await page.screenshot({ path: linkShot, fullPage: true })
  await page.keyboard.press('Enter') // 키보드로 링크 활성
  await page.getByTestId('vault').waitFor({ timeout: 10000 })
  const vaultUrl = await page.evaluate(() => location.pathname + location.search)
  const closeTabs = await tabTo(page, CLOSE)
  const close = await measure(page, CLOSE)
  const closeShot = path.join(out, `ui-${width}-sessionframe-close-focus.png`)
  await page.screenshot({ path: closeShot, fullPage: false })
  const closeHref = await page.locator(CLOSE).getAttribute('href')
  const ok = linkTabs > 0 && link.focusVisible && link.ringVisible && link.height >= 44 && link.width >= 44 && link.overflowX <= 0 &&
    vaultUrl.startsWith('/wordvault/browse?q=drought') && closeTabs > 0 && close.focusVisible && close.ringVisible && close.height >= 44 && close.width >= 44 && close.overflowX <= 0 &&
    closeHref === RESULT && errors.length === 0
  rows.push({ width, linkTabs, link, vaultUrl, closeTabs, close, closeHref, errors, pass: ok, shots: [path.basename(linkShot), path.basename(closeShot)] })
  await page.close()
}
await browser.close(); server.close()
const result = { task: 'T-0394', type: 'ui', doubles: ['next/navigation+next/link history router', 'StoryAuthSource user-a', 'readDictationSessionDetail', 'supabase createClient', 'useNextAction/NextActionCard null'], not_run: ['live Auth/DB', 'mobile', 'human/learning effect'], css: 'globals.css + tailwind.config.ts compiled', rows, pass: rows.every((r) => r.pass) }
fs.writeFileSync(path.join(out, 'ui-results.json'), JSON.stringify(result, null, 2))
console.log(JSON.stringify(rows.map((r) => ({ w: r.width, pass: r.pass, link: [r.link.width, r.link.height, r.link.focusVisible, r.link.ringVisible], close: [r.close.width, r.close.height, r.close.focusVisible, r.close.ringVisible], errors: r.errors }))))
process.exit(result.pass ? 0 : 1)

// output/claude-team/session-queue-total-unknown/render-practice-header.mjs
// T-0477 증거 전용 — 실제 PracticeChooser 를 앱 CSS 와 함께 chromium 에 마운트해 PC 1280 · 1440 에서
// 총수 모름(ownedTotal=null)과 총수 앎(225) 상태의 머리글을 찍고 잰다.
// 대역: next/link(a) · next/image(img, 실제 이미지 요청 차단) · useFacetSummary(unavailable). 외부 요청 0.
// 사용: (apps/web 에서) node <이 파일> <app.css> <출력 폴더>
import { createRequire } from 'node:module'
import fs from 'node:fs'
import http from 'node:http'
import { resolve } from 'node:path'

const WEB = process.cwd()
const req = createRequire(resolve(WEB, 'package.json'))
const vitestRequire = createRequire(req.resolve('vitest/package.json'))
const esbuild = createRequire(vitestRequire.resolve('vite'))('esbuild')
const { chromium } = req('@playwright/test')
const [cssPath, outDir] = process.argv.slice(2)
const CSS = fs.readFileSync(cssPath, 'utf8')

const DOUBLES = {
  'next/link': `import { createElement, forwardRef } from 'react'
export default forwardRef(function Link({ href, prefetch, ...rest }, ref) { return createElement('a', { ...rest, href, ref }) })`,
  'next/image': `import { createElement } from 'react'
export default function Image({ src, alt, width, height, sizes, priority, ...rest }) { return createElement('img', { ...rest, alt, width, height, 'data-src': typeof src === 'string' ? src : '' }) }`,
  '@/components/wordvault/hooks/useFacetSummary': `export function useFacetSummary() { return { status: 'unavailable', data: null } }`,
}
const ENTRY = `import { createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { flushSync } from 'react-dom'
import { PracticeChooser } from '__src__'
window.__mount = (ownedTotal) => { const r = createRoot(document.getElementById('root')); flushSync(() => r.render(createElement('main', { style: { maxWidth: 960, margin: '0 auto', padding: '0 24px' } }, createElement(PracticeChooser, { ownedTotal, sessionSize: 50, gamePoolSize: 12, syntaxCount: null })))) }
window.__ready = true`

const out = await esbuild.build({
  stdin: { contents: ENTRY, resolveDir: WEB, loader: 'jsx' },
  bundle: true, write: false, format: 'iife', jsx: 'automatic',
  define: { 'process.env.NODE_ENV': '"development"' },
  banner: { js: 'var process = { env: { NODE_ENV: "development" } };' },
  nodePaths: [resolve(WEB, 'node_modules')],
  loader: { '.tsx': 'tsx', '.ts': 'ts' },
  plugins: [{
    name: 'doubles',
    setup(b) {
      b.onResolve({ filter: /^__src__$/ }, () => ({ path: resolve(WEB, 'src/app/(main)/practice/PracticeChooser.tsx') }))
      b.onResolve({ filter: /^(next\/link|next\/image|@\/components\/wordvault\/hooks\/useFacetSummary)$/ }, (a) => ({ path: a.path, namespace: 'double' }))
      b.onLoad({ filter: /.*/, namespace: 'double' }, (a) => ({ contents: DOUBLES[a.path], loader: 'jsx', resolveDir: WEB }))
      b.onResolve({ filter: /^@\// }, async (a) => b.resolve('./src/' + a.path.slice(2), { resolveDir: WEB, kind: a.kind }))
    },
  }],
})
const html = `<!DOCTYPE html><html lang="ko"><head><meta charset="utf-8"><style>${CSS}</style></head><body style="background:var(--bg2)"><div id="root"></div><script>${out.outputFiles[0].text.replace(/<\/script/g, '<\\/script')}</script></body></html>`
const server = http.createServer((_q, s) => { s.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); s.end(html) })
await new Promise((r) => server.listen(0, '127.0.0.1', r))
const url = `http://127.0.0.1:${server.address().port}/`
const browser = await chromium.launch()
const results = []
let external = 0
for (const width of [1280, 1440]) {
  for (const [state, ownedTotal] of [['unknown', null], ['known', 225]]) {
    const page = await browser.newPage({ viewport: { width, height: 900 } })
    const errors = []
    page.on('pageerror', (e) => errors.push(String(e)))
    await page.route('**/*', (r) => (r.request().url().startsWith(url) ? r.continue() : (external++, r.abort())))
    await page.goto(url)
    await page.waitForFunction(() => window.__ready)
    await page.evaluate((t) => window.__mount(t), ownedTotal)
    await page.waitForTimeout(100)
    const header = await page.locator('header').first().innerText()
    const overflowPx = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
    const file = `practice-header-${state}-${width}.png`
    await page.screenshot({ path: resolve(outDir, file), fullPage: false })
    const hasTotal = /내 단어\s*[\d,]+개/.test(header)
    const pass = errors.length === 0 && overflowPx <= 0 && (state === 'unknown' ? !hasTotal : header.includes('내 단어 225개'))
    results.push({ width, state, ownedTotal, header, hasTotal, overflowPx, pageErrors: errors, screenshot: file, pass })
    await page.close()
  }
}
await browser.close()
server.close()
const summary = { externalRequestsAborted: external, allPass: results.every((r) => r.pass), results }
fs.writeFileSync(resolve(outDir, 'practice-header-render.json'), JSON.stringify(summary, null, 2))
console.log(JSON.stringify(summary, null, 2))
process.exit(summary.allPass ? 0 : 1)

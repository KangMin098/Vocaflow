// output/claude-team/browse-source-bar-a11y/harness.mts
// T-0472 — 실제 BrowseSourceBar 를 실제 앱 CSS(globals.css + tailwind.config.ts)와 함께 굽고 실제 Chromium(실제 http://127.0.0.1)에서 잰다.
//   기준선 = 수정 전 main e4c65896 원문 · 현재 = 작업 트리. next/link 만 <a> 대역.
//   실행(apps/web 에서): node <tsx cli> --tsconfig scripts/tsconfig.harness.json ../../output/claude-team/browse-source-bar-a11y/harness.mts <outJson> [shotDir]
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import http from 'node:http'
import { createRequire } from 'node:module'
import path from 'node:path'
import type { HarnessEsbuildApi } from '../../../apps/web/scripts/harness-esbuild-types'

const WEB = path.resolve('.')
const REPO = path.resolve(WEB, '../..')
const OUT_JSON = path.resolve(process.argv[2] ?? path.join(REPO, 'output/claude-team/browse-source-bar-a11y/run.json'))
const SHOTS = process.argv[3] ? path.resolve(process.argv[3]) : null
const req = createRequire(path.join(WEB, 'package.json'))
const viteRequire = createRequire(createRequire(req.resolve('vitest/package.json')).resolve('vite/package.json'))
const { build } = viteRequire('esbuild') as HarnessEsbuildApi
const postcss = req('postcss') as typeof import('postcss').default
const tailwindcss = req('tailwindcss') as (o: { config: string }) => import('postcss').AcceptedPlugin
const { chromium } = req('@playwright/test') as typeof import('@playwright/test')
const sha = (b: string | Buffer) => createHash('sha256').update(b).digest('hex')
const git = (args: string[]) => execFileSync('git', args, { cwd: REPO, encoding: 'utf8', maxBuffer: 1 << 26 })
const REL = 'apps/web/src/components/wordvault/BrowseSourceBar.tsx'
const BASE = git(['rev-parse', 'e4c65896b']).trim()
const sources = { baseline: git(['show', `${BASE}:${REL}`]), current: fs.readFileSync(path.join(REPO, REL), 'utf8') }

function inlineImports(file: string, seen = new Set<string>()): string {
  if (seen.has(file)) return ''
  seen.add(file)
  return fs.readFileSync(file, 'utf8').replace(/^@import\s+['"]([^'"]+)['"];?\s*$/gm, (_m, spec: string) =>
    inlineImports(spec.startsWith('.') ? path.resolve(path.dirname(file), spec) : req.resolve(spec), seen))
}
const globals = path.resolve(WEB, 'src/app/globals.css')
// tailwind 는 content 를 스캔한다 — 기준선 원문의 클래스도 생성되게 기준선 원문을 임시 content 로 덧붙인다.
const css = (await postcss([tailwindcss({ config: path.resolve(WEB, 'tailwind.config.ts') })]).process(inlineImports(globals) + `\n/* ${sources.baseline.replace(/\*\//g, '')} */`, { from: globals })).css

const entry = `import { createElement as h } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowseSourceBar } from './src/components/wordvault/BrowseSourceBar'
const chapters = [1,2,3,4,5].map((i) => ({ id: 'ch-' + i, chapterIdx: i, title: 'The Long Road Home part ' + i, isCurrent: i === 3 }))
window.__go = []
createRoot(document.getElementById('root')).render(h('div', { style: { maxWidth: 1180, margin: '40px auto' } }, h(BrowseSourceBar, { bookId: 'book-1', chapterIdx: 3, currentTextId: 'text-3', chapters, wordCount: 128, onGoToChapter: (c) => window.__go.push(c.id) })))
window.__ready = true
`
async function bundle(source: string) {
  const r = await build({
    stdin: { contents: entry, resolveDir: WEB, loader: 'tsx' }, bundle: true, write: false, format: 'iife', platform: 'browser', jsx: 'automatic', target: 'es2020',
    define: { 'process.env.NODE_ENV': '"production"' }, outdir: path.join(REPO, 'output/claude-team/browse-source-bar-a11y/.esbuild'),
    plugins: [{ name: 't0472', setup(b) {
      b.onResolve({ filter: /^next\/link$/ }, () => ({ path: 'link', namespace: 'shim' }))
      b.onLoad({ filter: /.*/, namespace: 'shim' }, () => ({ loader: 'js', resolveDir: WEB, contents: `import { createElement, forwardRef } from 'react'
export default forwardRef(function Link({ href, children, prefetch: _p, ...rest }, ref) { return createElement('a', { ...rest, ref, href }, children) })` }))
      b.onLoad({ filter: /BrowseSourceBar\.tsx$/ }, (a) => ({ contents: source, loader: 'tsx', resolveDir: path.dirname(a.path) }))
    } }] as never,
  } as never)
  return r.outputFiles.find((f) => f.path.endsWith('.js'))!.text
}
const pages: Record<string, string> = {}
for (const mode of ['baseline', 'current'] as const) {
  pages[`/${mode}.js`] = await bundle(sources[mode])
  pages[`/${mode}.html`] = `<!DOCTYPE html><html lang="ko" data-skin="tines"><head><meta charset="utf-8"><style>${css}</style></head><body><div id="root"></div><script src="/${mode}.js"></script></body></html>`
}
const server = http.createServer((q, s) => { const b = pages[q.url ?? '']; if (!b) { s.writeHead(404); s.end(); return } s.writeHead(200, { 'content-type': q.url!.endsWith('.html') ? 'text/html; charset=utf-8' : 'text/javascript' }); s.end(b) })
await new Promise<void>((r) => server.listen(0, '127.0.0.1', r))
const port = (server.address() as { port: number }).port
const browser = await chromium.launch()

const results: Record<string, unknown> = {}
for (const mode of ['baseline', 'current'] as const) {
  for (const width of [1280, 1440]) {
    const page = await browser.newPage({ viewport: { width, height: 400 } })
    await page.addInitScript('window.__name = (f) => f') // tsx keepNames 가 evaluate 함수에 __name 을 넣는다
    const errors: string[] = []
    page.on('pageerror', (e) => errors.push(String(e)))
    await page.goto(`http://127.0.0.1:${port}/${mode}.html`)
    await page.waitForFunction(() => (window as unknown as { __ready: boolean }).__ready)
    await page.waitForSelector('select')
    // 실제 Tab 으로 선택에 도달
    let reached = false
    for (let i = 0; i < 6 && !reached; i++) { await page.keyboard.press('Tab'); reached = await page.evaluate(() => document.activeElement?.tagName === 'SELECT') }
    const m = await page.evaluate(() => {
      const sel = document.querySelector('select')!
      const cs = getComputedStyle(sel)
      const r = sel.getBoundingClientRect()
      const transparent = (c: string) => !c || c === 'transparent' || /rgba\([^)]*,\s*0\)$/.test(c)
      const ringOk = cs.boxShadow !== 'none' && /\s([1-9]\d*(\.\d+)?)px/.test(cs.boxShadow) && !/^rgba\([^)]*,\s*0\)/.test(cs.boxShadow)
      const outlineOk = cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0 && !transparent(cs.outlineColor)
      // 조작 요소의 실제 터치 영역 = 자기 상자 ∪ ::after 상자
      const controls = [...document.querySelectorAll('button, select, a')] as HTMLElement[]
      const hit = (el: HTMLElement) => {
        const b = el.getBoundingClientRect()
        const a = getComputedStyle(el, '::after')
        const ins = a.content !== 'none' && a.position === 'absolute' ? -parseFloat(a.top) : 0
        return { name: el.getAttribute('aria-label') ?? el.textContent?.trim() ?? el.tagName, x0: b.left - ins, x1: b.right + ins, y0: b.top - ins, y1: b.bottom + ins, w: b.width + 2 * ins, h: b.height + 2 * ins }
      }
      const hits = controls.map(hit)
      const overlaps: string[] = []
      for (let i = 0; i < hits.length; i++) for (let j = i + 1; j < hits.length; j++) {
        const A = hits[i], B = hits[j]
        const ox = Math.min(A.x1, B.x1) - Math.max(A.x0, B.x0), oy = Math.min(A.y1, B.y1) - Math.max(A.y0, B.y0)
        if (ox > 0.5 && oy > 0.5) overlaps.push(`${A.name} ∩ ${B.name}: ${ox.toFixed(1)}px`)
      }
      // 선택의 좌우 가장자리 1px 안쪽 · 가운데를 실제로 누르면 무엇이 받는가
      const yMid = r.top + r.height / 2
      const at = (x: number, y: number) => { const e = document.elementFromPoint(x, y); return e?.closest('select,button,a')?.tagName ?? e?.tagName ?? null }
      const edge = { left: at(r.left + 1, yMid), right: at(r.right - 1, yMid), center: at(r.left + r.width / 2, yMid), top: at(r.left + r.width / 2, r.top + 1), bottom: at(r.left + r.width / 2, r.bottom - 1) }
      return { select: { w: r.width, h: r.height, boxShadow: cs.boxShadow, outline: `${cs.outlineStyle} ${cs.outlineWidth} ${cs.outlineColor}`, focusVisible: ringOk || outlineOk }, hits, overlaps, edge, overflow: { scrollW: document.documentElement.scrollWidth, clientW: document.documentElement.clientWidth } }
    })
    // 키보드로 챕터 바꾸기(실제 동작 유지): ArrowDown → change
    await page.keyboard.press('ArrowDown')
    const go = await page.evaluate(() => (window as unknown as { __go: string[] }).__go)
    let shot: { file: string; sha256: string } | null = null
    if (SHOTS) {
      const f = path.join(SHOTS, `pc-${mode}-${width}-select-focus.png`) // 선택은 키보드 초점 그대로(Tab 도달 뒤 ArrowDown)
      await page.screenshot({ path: f, clip: { x: 0, y: 0, width, height: 160 } })
      shot = { file: f, sha256: sha(fs.readFileSync(f)) }
    }
    results[`${mode}-${width}`] = { tabReachedSelect: reached, ...m, keyboardChange: go, shot, pageErrors: errors }
    await page.close()
  }
}
await browser.close()
server.close()
const out = { base: BASE, sources_sha256: { baseline: sha(sources.baseline), current: sha(sources.current) }, origin: 'http://127.0.0.1 (real node http server)', results, at: new Date().toISOString() }
fs.writeFileSync(OUT_JSON, JSON.stringify(out, null, 2))
console.log(`wrote ${OUT_JSON}`)

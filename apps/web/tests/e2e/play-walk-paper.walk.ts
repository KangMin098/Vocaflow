// apps/web/tests/e2e/play-walk-paper.walk.ts
/* eslint-disable @typescript-eslint/no-explicit-any -- 확인 전용 스크립트: Playwright 원시 객체를 그대로 다룬다 */
// 18차 확인 걷기(DB 쓰기 없음): 새 그래픽 그림 산책 — 종이 입구 → 쪽마다 → 마치기 를 찍는다.
// 쪽마다 그림·가리키는 낱말·넘기기 단추가 화면 안에 있는지, 낱말 띠가 그림 밖으로 나가는지, 산책이 body 로 떴는지 적는다.
// 책 자료: <rows.json>(개발 DB 에서 읽기만 한 꾸러미·도서 행). 그림·낱말 소리는 개발 서버(3130) 주소를 빌린다.
// 실행: cd apps/web && PLAY_VIEW=1194x834 node tests/e2e/play-walk-paper.walk.ts <rows.json> <출력 폴더> [complete|home]
import { createRequire } from 'node:module'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'

const web = path.resolve(import.meta.dirname, '../..')
const root = path.resolve(web, '../..')
const requireWeb = createRequire(path.join(web, 'package.json'))
const { chromium } = requireWeb('@playwright/test')
const { build } = requireWeb(requireWeb.resolve('esbuild', { paths: [path.join(root, 'node_modules/.pnpm/node_modules')] }))
const BASE = 'http://localhost:3130'
const [rowsFile, outDir, where = 'complete'] = process.argv.slice(2)
if (!rowsFile || !outDir) throw new Error('usage: play-walk-paper.walk.ts <rows.json> <out> [complete|home]')
const [vw, vh] = (process.env.PLAY_VIEW ?? '1194x834').split('x').map(Number)
const VIEW = { width: vw || 1194, height: vh || 834 }
mkdirSync(outDir, { recursive: true })

const shim = path.join(import.meta.dirname, 'fixtures/kids-curriculum-shims.tsx')
const aliases = Object.fromEntries(['guide', 'scope', 'output-confirmation', 'monthly-collection', 'today-book'].map(n => [`@/app/kids/_data/${n}-actions`, path.join(import.meta.dirname, 'fixtures/play-server-actions.ts')]))
const bundle = await build({ entryPoints: [path.join(import.meta.dirname, 'fixtures/play-walk-paper-entry.tsx')], outfile: 't.js', external: ['/kids/*'], bundle: true, write: false, format: 'iife', jsx: 'automatic', loader: { '.woff2': 'dataurl', '.woff': 'dataurl' }, alias: { ...aliases, '@': path.join(web, 'src'), 'next/image': shim, 'next/link': shim, 'next/navigation': shim, '@/lib/analytics/client': shim }, define: { 'process.env.NODE_ENV': '"development"' }, logLevel: 'silent' })
const kidsCss = ['kids.css', 'kids-tablet.css', 'play-motion.css'].map(n => path.join(web, 'src/components/kids', n)).filter(existsSync).map(f => readFileSync(f, 'utf8')).join('\n')
const css = readFileSync(path.join(root, 'packages/design-tokens/src/tokens.css'), 'utf8') + 'html,body{margin:0;padding:0}*{box-sizing:border-box}' + kidsCss + bundle.outputFiles.filter((f: any) => f.path.endsWith('.css')).map((f: any) => f.text).join('\n')
const js = bundle.outputFiles.find((f: any) => f.path.endsWith('.js')).text
const rows = readFileSync(rowsFile, 'utf8')
const html = `<!doctype html><html lang="ko"><head><meta charset="utf-8"><style>${css}</style></head><body class="kids-root"><div id="root"></div><script>window.process={env:{NODE_ENV:'development'}};window.__PIP_ROWS=${rows.replace(/</g, '\\u003c')}</script><script>${js.replace(/<\/script/g, '<\\/script')}</script></body></html>`

const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] })
const ctx = await browser.newContext({ viewport: VIEW, hasTouch: true, locale: 'ko-KR' })
const page = await ctx.newPage()
const writes: string[] = []
await page.route('**/*', (route: any) => {
  const req = route.request()
  if (req.url().startsWith(`${BASE}/__walk`)) return route.fulfill({ status: 200, contentType: 'text/html', body: html })
  if (req.method() !== 'GET') { writes.push(`${req.method()} ${req.url()}`); return route.abort() }
  return route.continue()
})
const audio: string[] = []
page.on('request', (req: any) => { if (/[.](wav|mp3|m4a|ogg)(\?|$)/.test(req.url())) audio.push(req.url().replace(/^.*\/kids\//, 'kids/').slice(0, 120)) })
const errors: string[] = []
page.on('pageerror', (e: any) => errors.push(String(e).slice(0, 300)))
let n = 0
const shot = async (name: string) => { n++; await page.screenshot({ path: path.join(outDir, `${String(n).padStart(2, '0')}-${name}.png`), timeout: 90_000 }); console.log(`#${n} ${name}`) }
// 상자 재기: 그림·낱말 띠·넘기기·닫기가 화면 안인지, 낱말 띠가 그림 밖으로 나갔는지, 닫기가 그림을 덮는지
const measure = () => page.evaluate(() => {
  const r = (sel: string) => { const el = document.querySelector(sel); if (!el) return null; const b = el.getBoundingClientRect(); return { x: Math.round(b.left), y: Math.round(b.top), r: Math.round(b.right), b: Math.round(b.bottom) } }
  const vw = innerWidth, vh = innerHeight
  const inView = (b: any) => !b || (b.x >= 0 && b.y >= 0 && b.r <= vw && b.b <= vh)
  const over = (a: any, b: any) => !!a && !!b && a.x < b.r && b.x < a.r && a.y < b.b && b.y < a.b
  const art = r('.picture-walk-art'), point = r('.picture-walk-point'), turn = r('.picture-walk-turn'), close = r('.play-guide-close'), flow = document.querySelector('.pt-flow')
  const img = document.querySelector('.picture-walk-art') as HTMLImageElement | null
  const buttons = [...document.querySelectorAll('.picture-walk-turn button')].map(b => { const x = b.getBoundingClientRect(); return [Math.round(x.left), Math.round(x.top), Math.round(x.width), Math.round(x.height)] })
  return {
    section: (() => { const s = document.querySelector('.picture-walk') as HTMLElement | null; if (!s) return null; const cs = getComputedStyle(s); const nav = document.querySelector('.picture-walk-turn') as HTMLElement | null; return { box: r('.picture-walk'), display: cs.display, padding: cs.padding, navDisplay: nav ? getComputedStyle(nav).display : null, navJustify: nav ? getComputedStyle(nav).justifyContent : null } })(),
    inBody: flow?.parentElement === document.body, page:document.querySelector('.picture-walk')?.getAttribute('data-page'),
    art, point, turn, close, buttons, imgLoaded: !!img && img.complete && img.naturalWidth > 0, natural: img ? `${img.naturalWidth}x${img.naturalHeight}` : null,
    outOfView: { art: !inView(art), point: !inView(point), turn: !inView(turn), close: !inView(close) },
    pointOutsideArt: !!point && !!art && (point.y < art.y || point.b > art.b || point.x < art.x || point.r > art.r),
    closeOverArt: over(close, art), turnOverArt: over(turn, art),
  }
})

await page.goto(`${BASE}/__walk#${where}`)
await page.waitForTimeout(2500)
if (await page.locator('#no-book').count()) throw new Error('고정 화면에 그림 산책 책 없음')
await shot(`${where}-entry`)
const entry = await page.evaluate(() => { const el = document.querySelector('.pt-entry[data-destination="picture-walk"]'); const b = el?.getBoundingClientRect(); return { paperEntry: !!el, classicEntry: !!document.querySelector('.kids-complete-choice[data-destination="picture-walk"]'), box: b ? [Math.round(b.left), Math.round(b.top), Math.round(b.width), Math.round(b.height)] : null } })
await page.locator('[data-destination="picture-walk"]').first().click()
await page.waitForTimeout(1500)
const pages: any[] = []
for (let i = 0; i < 40; i++) {
  await page.waitForTimeout(700)
  const m = await measure()
  pages.push(m)
  const last = await page.locator('[aria-label="그림 산책 마치기"]:visible').count() > 0
  await shot(`walk-page-${m.page}${last ? '-last' : ''}`)
  if (last) { await page.locator('[aria-label="그림 산책 마치기"]').click(); await page.waitForTimeout(800); break }
  await page.locator('[aria-label="다음 쪽"]:visible').first().click()
}
await shot('after-finish')
// 마친 뒤: 장면 붙잡기(game-art/hold.ts)가 떠난 산책 화면을 얼마 동안 보이게 남기는지(숨긴 DOM 은 셈하지 않는다) 0.25초마다 본다
const leftAt = await page.evaluate(async () => { const t0 = performance.now(); while (performance.now() - t0 < 5000) { if (!document.querySelector('.picture-walk')?.getClientRects().length) return Math.round(performance.now() - t0); await new Promise(r => setTimeout(r, 250)) } return -1 })
await shot('after-finish-later')
const after = await page.evaluate(() => ({ done: document.body.dataset.walkDone ?? null, flowLeft: !!document.querySelector('.pt-flow'), entryBack: !!document.querySelector('[data-destination="picture-walk"]') }))
Object.assign(after, { walkGoneAfterMs: leftAt === -1 ? 'still after 5s' : leftAt + 800 })
const result = { view: VIEW, where, entry, pages, after, audioRequests: audio.length, audio: [...new Set(audio)], writes, errors }
writeFileSync(path.join(outDir, 'log.json'), JSON.stringify(result, null, 1))
console.log(JSON.stringify({ view: VIEW, entry, pageCount: pages.length, issues: pages.map(p => ({ page: p.page, inBody: p.inBody, loaded: p.imgLoaded, out: Object.entries(p.outOfView).filter(([, v]) => v).map(([k]) => k), pointOutsideArt: p.pointOutsideArt, closeOverArt: p.closeOverArt, turnOverArt: p.turnOverArt })), after, audioRequests: audio.length, writes: writes.length, errors }))
await browser.close()

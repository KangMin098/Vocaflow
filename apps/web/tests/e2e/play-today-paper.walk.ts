// apps/web/tests/e2e/play-today-paper.walk.ts
/* eslint-disable @typescript-eslint/no-explicit-any -- 확인 전용 스크립트: Playwright 원시 객체를 그대로 다룬다 */
// 17차 확인 걷기(DB 쓰기 없음): 새 그래픽 오늘의 책 — 입구 → 미리 만나기 → 문장별 읽어 주기 → 질문 → 끝 을 1194×834 로 찍는다.
// 쪽마다 읽는 문장(.pb-sentence[data-active])과 불 켜진 낱말(data-lit)이 바뀌는지, 소리 요청이 실제로 나갔는지, 옛 화면(.play-guide-flow)이 섞이지 않는지 적는다.
// 책 자료: <rows.json>(개발 DB 에서 읽기만 한 꾸러미·도서 행). 화면 그림·안내 소리는 개발 서버(3130) 주소를 빌린다.
// 실행: cd apps/web && node tests/e2e/play-today-paper.walk.ts <rows.json> <출력 폴더> [complete|home] [고를 그림 번호]  (크기는 PLAY_VIEW=1366x1024 처럼)
import { createRequire } from 'node:module'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'

const web = path.resolve(import.meta.dirname, '../..')
const root = path.resolve(web, '../..')
const requireWeb = createRequire(path.join(web, 'package.json'))
const { chromium } = requireWeb('@playwright/test')
const { build } = requireWeb(requireWeb.resolve('esbuild', { paths: [path.join(root, 'node_modules/.pnpm/node_modules')] }))
const BASE = 'http://localhost:3130'
const [rowsFile, outDir, where = 'complete', pickArg = '0'] = process.argv.slice(2)
if (!rowsFile || !outDir) throw new Error('usage: play-today-paper.walk.ts <rows.json> <out> [complete|home] [pick]')
const PICK = Number(pickArg)
// 크기: PLAY_VIEW=<가로>x<세로>(기본 1194x834). PLAY_SHOT_STILL=1 이면 움직임을 멈추고 찍는다(큰 그림에서 찍기가 30초 넘게 걸릴 때)
const [vw, vh] = (process.env.PLAY_VIEW ?? '1194x834').split('x').map(Number)
const VIEW = { width: vw || 1194, height: vh || 834 }
mkdirSync(outDir, { recursive: true })

const shim = path.join(import.meta.dirname, 'fixtures/kids-curriculum-shims.tsx')
const aliases = Object.fromEntries(['guide', 'scope', 'output-confirmation', 'monthly-collection', 'today-book'].map(n => [`@/app/kids/_data/${n}-actions`, path.join(import.meta.dirname, 'fixtures/play-server-actions.ts')]))
const bundle = await build({ entryPoints: [path.join(import.meta.dirname, 'fixtures/play-today-paper-entry.tsx')], outfile: 't.js', external: ['/kids/*'], bundle: true, write: false, format: 'iife', jsx: 'automatic', loader: { '.woff2': 'dataurl', '.woff': 'dataurl' }, alias: { ...aliases, '@': path.join(web, 'src'), 'next/image': shim, 'next/link': shim, 'next/navigation': shim, '@/lib/analytics/client': shim }, define: { 'process.env.NODE_ENV': '"development"' }, logLevel: 'silent' })
const kidsCss = ['kids.css', 'kids-tablet.css', 'play-motion.css'].map(n => path.join(web, 'src/components/kids', n)).filter(existsSync).map(f => readFileSync(f, 'utf8')).join('\n')
const css = readFileSync(path.join(root, 'packages/design-tokens/src/tokens.css'), 'utf8') + 'html,body{margin:0;padding:0}*{box-sizing:border-box}' + kidsCss + bundle.outputFiles.filter((f: any) => f.path.endsWith('.css')).map((f: any) => f.text).join('\n')
const js = bundle.outputFiles.find((f: any) => f.path.endsWith('.js')).text
const rows = readFileSync(rowsFile, 'utf8')
const html = `<!doctype html><html lang="ko"><head><meta charset="utf-8"><style>${css}</style></head><body class="kids-root"><div id="root"></div><script>window.process={env:{NODE_ENV:'development'}};window.__PIP_ROWS=${rows.replace(/</g, '\\u003c')}</script><script>${js.replace(/<\/script/g, '<\\/script')}</script></body></html>`

const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] })
const ctx = await browser.newContext({ viewport: VIEW, hasTouch: true, locale: 'ko-KR' })
const page = await ctx.newPage()
// 소리 재생 기록: 재생 시작·끝·오류를 시각과 함께 남긴다(문장 소리가 실제로 끝까지 났는지 본다).
await page.addInitScript(() => {
  const log: string[] = ((window as any).__audioLog = [])
  const play = HTMLMediaElement.prototype.play
  HTMLMediaElement.prototype.play = function (this: HTMLMediaElement) {
    const name = (this.currentSrc || this.src).split('/').pop()?.slice(0, 16) ?? ''
    const t0 = performance.now()
    for (const ev of ['playing', 'ended', 'error', 'pause']) this.addEventListener(ev, () => log.push(`${Math.round(performance.now())} ${ev} ${name} +${Math.round(performance.now() - t0)}`), { once: true })
    return play.call(this)
  }
})
const writes: string[] = []
// 한 처리기로: 고정 화면 주소는 만든 HTML, GET 이 아닌 요청은 적고 막는다(나중에 건 경로가 먼저 걸리므로 둘로 나누지 않는다).
await page.route('**/*', (route: any) => {
  const req = route.request()
  if (req.url().startsWith(`${BASE}/__today`)) return route.fulfill({ status: 200, contentType: 'text/html', body: html })
  if (req.method() !== 'GET') { writes.push(`${req.method()} ${req.url()}`); return route.abort() }
  return route.continue()
})
const audio: string[] = []
page.on('request', (req: any) => { if (/[.](wav|mp3|m4a|ogg)(\?|$)/.test(req.url())) audio.push(req.url().replace(/^.*\/(play-book-audio|kids)\//, '$1/').slice(0, 120)) })
const errors: string[] = []
page.on('pageerror', (e: any) => errors.push(String(e).slice(0, 300)))
let n = 0
// 찍기가 가끔 멈춘다(글꼴을 다 받은 뒤에도 30~90초) — 한 번 더 찍어 본다. 두 번째도 멈추면 그대로 실패한다.
const shot = async (name: string) => { n++; const file = path.join(outDir, `${String(n).padStart(2, '0')}-${name}.png`); const opts = { path: file, ...(process.env.PLAY_SHOT_STILL ? { animations: 'disabled' as const } : {}) }; try { await page.screenshot({ ...opts, timeout: 40_000 }) } catch { await page.waitForTimeout(1500); await page.screenshot({ ...opts, timeout: 90_000, animations: 'disabled' }) } console.log(`#${n} ${name}`) }
const labels = () => page.locator('button:visible, a:visible').evaluateAll((els: any[]) => els.map(e => (e.getAttribute('aria-label') || e.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 60)).filter(Boolean))
const state = () => page.evaluate(() => {
  const flow = document.querySelector('.pt-flow')
  const rect = flow?.getBoundingClientRect()
  return {
    paperFlow: !!flow, inBody: flow?.parentElement === document.body, flowSize: rect ? `${Math.round(rect.width)}x${Math.round(rect.height)}` : null,
    classicFlow: !!document.querySelector('.play-guide-flow'),
    active: [...document.querySelectorAll('.pb-sentence[data-active]')].map(e => (e.textContent ?? '').trim().slice(0, 60)),
    lit: document.querySelectorAll('.pb-sentence [data-lit]').length,
    sentences: document.querySelectorAll('.pb-sentence').length,
    // 21차 들으며 읽기: 눌러 들을 낱말·문장 귀 단추가 화면 안에 있는지, 글 띠가 넘치지 않는지, 단추끼리 겹치지 않는지
    press: document.querySelectorAll('.pb-press').length,
    ears: document.querySelectorAll('.pb-sentence-ear').length,
    offscreen: [...document.querySelectorAll('.pb-press, .pb-sentence-ear, .pb-tools button')].filter(e => { const r = e.getBoundingClientRect(); return r.width > 0 && (r.left < 0 || r.top < 0 || r.right > innerWidth || r.bottom > innerHeight) }).map(e => (e.getAttribute('aria-label') ?? '').slice(0, 30)),
    small: [...document.querySelectorAll('.pb-press, .pb-sentence-ear')].filter(e => { const r = e.getBoundingClientRect(); return r.width > 0 && (r.width < 44 || r.height < 44) }).map(e => `${(e.getAttribute('aria-label') ?? '').slice(0, 20)} ${Math.round(e.getBoundingClientRect().width)}x${Math.round(e.getBoundingClientRect().height)}`),
    line: (() => { const e = document.querySelector('.pb-line'); if (!e) return null; const cs = getComputedStyle(e), r = e.getBoundingClientRect(); return `${Math.round(r.left)},${Math.round(r.top)} ${Math.round(r.width)}x${Math.round(r.height)} max=${cs.maxWidth} font=${cs.fontSize} press=${e.hasAttribute('data-press-line')}` })(),
    lineOverflow: [...document.querySelectorAll('.pb-line')].some(e => e.scrollHeight > e.clientHeight + 2 || e.scrollWidth > e.clientWidth + 2),
    // 낱말 단추 ↔ 나팔새(.pb-read)·앞/다음 발자국 겹침 — 누를 자리를 덮는 물건
    toolHits: (() => { const ws = [...document.querySelectorAll('.pb-press, .pb-sentence-ear')].map(e => [e, e.getBoundingClientRect()] as const).filter(([, r]) => r.width > 0); const ts = [...document.querySelectorAll('.pb-read, .pb-back, .pb-tools .kids-next')].map(e => [e, e.getBoundingClientRect()] as const).filter(([, r]) => r.width > 0); const out: string[] = []; for (const [w, a] of ws) for (const [t, b] of ts) if (a.left < b.right - 2 && b.left < a.right - 2 && a.top < b.bottom - 2 && b.top < a.bottom - 2) out.push(`${(w.getAttribute('aria-label') ?? '').slice(0, 16)}×${t.className.toString().split(' ').find(c => c.startsWith('pb-') || c === 'kids-next')}`); return out })(),
    overlaps: (() => { const bs = [...document.querySelectorAll('.pb-press, .pb-sentence-ear')].map(e => e.getBoundingClientRect()).filter(r => r.width > 0); let n = 0; for (let i = 0; i < bs.length; i++) for (let j = i + 1; j < bs.length; j++) { const a = bs[i], b = bs[j]; if (a.left < b.right - 2 && b.left < a.right - 2 && a.top < b.bottom - 2 && b.top < a.bottom - 2) n++ } return n })(),
  }
})

await page.goto(`${BASE}/__today#${where}`)
await page.waitForTimeout(3000)
if (await page.locator('#no-book').count()) throw new Error('고정 화면에 책 없음')
await shot(`${where}-entry`)
await page.locator('[data-destination="today-book"]').first().click()
await page.waitForTimeout(2500)
const pages: any[] = []
const seen = new Map<number, any>()
let picked: any = null
let asked = false
const answers: any[] = []
for (let i = 0; i < 80; i++) {
  const bs = await labels()
  if (bs.includes('책 읽으러 가기')) { await shot('meet'); await page.locator('.guide-next:visible').first().click(); for (let t = 0; t < 60; t++) { const s = await state(); if (s.active.length) { seen.set(1, { active: s.active, lit: s.lit }); break } await page.waitForTimeout(150) } await page.waitForTimeout(1500); continue }
  if (bs.includes('다음 낱말')) { if (!pages.length && !asked) await shot('meet'); await page.locator('.guide-next:visible').first().click() /* 「다음 낱말」은 aria-label 이 아니라 숨은 글(kids-sr)이다 */; await page.waitForTimeout(1800); continue }
  if (bs.includes('다음 쪽') || bs.includes('질문으로')) {
    await page.waitForTimeout(500)
    const early = await state()
    await shot(`read-page-${pages.length + 1}`)
    await page.waitForTimeout(5000)
    const late = await state()
    pages.push({ early, late })
    await page.locator(bs.includes('다음 쪽') ? '[aria-label="다음 쪽"]:visible' : '[aria-label="질문으로"]:visible').first().click()
    // 다음 쪽의 짧은 문장 소리는 1~2초 안에 끝난다 — 넘긴 직후부터 8초까지 150ms 마다(저장소 소리는 늦게 올 수 있다) 읽는 문장을 본다.
    for (let t = 0; t < 60; t++) { const s = await state(); if (s.active.length) { seen.set(pages.length + 1, { active: s.active, lit: s.lit }); break } await page.waitForTimeout(150) }
    await page.waitForTimeout(800)
    continue
  }
  const pick = page.locator('[aria-label="그림 고르기"] button:enabled')
  // 질문마다 한 번씩 고른다(질문이 여럿이면 다음 질문의 단추가 다시 켜진다) — 끝 화면까지 간다.
  if (await pick.count()) {
    const q = answers.length + 1
    await page.waitForTimeout(1500); await shot(`question-${q}`); asked = true
    const target = pick.nth(Math.min(PICK, (await pick.count()) - 1))
    picked = { label: await target.getAttribute('aria-label'), of: await pick.count() }
    await target.click(); await page.waitForTimeout(700)
    picked.correct = await page.locator('[aria-label="그림 고르기"] [data-picked="true"][data-correct="true"]').count() > 0
    answers.push(picked)
    await shot(`picked-${q}`); await page.waitForTimeout(1500); continue
  }
  if (await page.getByText('오늘의 책을 다 읽었어요!').count()) { await page.waitForTimeout(2600); await shot('done'); break }
  await page.waitForTimeout(900)
}
const done = await page.getByText('오늘의 책을 다 읽었어요!').count() > 0
const audioLog = await page.evaluate(() => (window as any).__audioLog)
const result = { audioLog, where, pick: PICK, picked, answers, pages, sentenceLitAfterTurn: Object.fromEntries(seen), done, audioRequests: audio.length, audio: [...new Set(audio)].slice(0, 30), writes, errors }
writeFileSync(path.join(outDir, 'log.json'), JSON.stringify(result, null, 1))
console.log(JSON.stringify({ ...result, audio: result.audio.slice(0, 8) }, null, 1))
await browser.close()

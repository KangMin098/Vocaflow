// apps/web/tests/e2e/play-storybook.shots.ts
/* eslint-disable @typescript-eslint/no-explicit-any -- 확인 전용 스크립트: Playwright·esbuild 원시 객체를 그대로 다룬다 */
// 10회차 ④ — 완성한 이야기 책 15권의 쪽 그림을 실제 책 화면(KidsCoursePlayer → BookActivity → PaperBook)에 로컬 파일로 넣어 찍는다.
// DB·로그인·Storage·개발 서버 없음: 고정 화면(fixtures/play-storybook-entry.tsx)을 esbuild 로 묶고, 그림·글꼴·소리는 public/ 에서 바로 내준다.
// 실행: cd apps/web && node tests/e2e/play-storybook.shots.ts [--sizes 1194x834,1366x1024] [--books id,id] [--pages all|first]
// 결과: output/play-papercut/storybook/<크기>/<책>-p<n>.png · 책마다 한 장 모음(<크기>/sheet-<책>.png) · index.json(쪽마다 그림·틀 자리 실측)
import { createRequire } from 'node:module'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'

const web = path.resolve(import.meta.dirname, '../..')
const root = path.resolve(web, '../..')
const requireWeb = createRequire(path.join(web, 'package.json'))
const { chromium } = requireWeb('@playwright/test')
const { build } = requireWeb(requireWeb.resolve('esbuild', { paths: [path.join(root, 'node_modules/.pnpm/node_modules')] }))
const BASE = 'http://storybook.localhost'
const OUT = path.join(root, 'output/play-papercut/storybook')
const argv = process.argv.slice(2)
const opt = (k: string) => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : undefined }
const sizes = (opt('--sizes') ?? '1194x834,1366x1024').split(',').map(s => s.split('x').map(Number) as [number, number])
const pagesMode = opt('--pages') ?? 'all'

const shim = path.join(import.meta.dirname, 'fixtures/kids-curriculum-shims.tsx')
const aliases = Object.fromEntries(['guide', 'scope', 'output-confirmation', 'monthly-collection', 'today-book'].map(n => [`@/app/kids/_data/${n}-actions`, path.join(import.meta.dirname, 'fixtures/play-server-actions.ts')]))
const bundle = await build({ entryPoints: [path.join(import.meta.dirname, 'fixtures/play-storybook-entry.tsx')], outfile: 's.js', external: ['/kids/*'], bundle: true, write: false, format: 'iife', jsx: 'automatic', loader: { '.woff2': 'dataurl', '.woff': 'dataurl' }, alias: { ...aliases, '@': path.join(web, 'src'), 'next/image': shim, 'next/link': shim, 'next/navigation': shim, '@/lib/analytics/client': shim }, define: { 'process.env.NODE_ENV': '"development"' }, logLevel: 'silent' })
const kidsCss = ['kids.css', 'kids-tablet.css', 'play-motion.css'].map(n => path.join(web, 'src/components/kids', n)).filter(existsSync).map(f => readFileSync(f, 'utf8')).join('\n')
const css = readFileSync(path.join(root, 'packages/design-tokens/src/tokens.css'), 'utf8') + 'html,body{margin:0;padding:0}*{box-sizing:border-box}' + kidsCss + bundle.outputFiles.filter((f: any) => f.path.endsWith('.css')).map((f: any) => f.text).join('\n')
const js = bundle.outputFiles.find((f: any) => f.path.endsWith('.js')).text
const html = `<!doctype html><html lang="ko"><head><meta charset="utf-8"><style>${css}</style></head><body><div id="root"></div><script>window.process={env:{NODE_ENV:'development'}}</script><script>${js.replace(/<\/script/g, '<\\/script')}</script></body></html>`

// 책 목록은 생성물(story-books.ts)과 같은 출처(complete-books.json 을 거친 manifest)에서 다시 읽지 않고, 묶음 안 STORY_BOOKS 를 화면에서 받는다
const TYPES: Record<string, string> = { '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.json': 'application/json', '.woff2': 'font/woff2', '.woff': 'font/woff', '.wav': 'audio/wav', '.mp3': 'audio/mpeg', '.m4a': 'audio/mp4', '.ogg': 'audio/ogg', '.css': 'text/css', '.js': 'text/javascript' }
const browser = await chromium.launch({ args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu'] })
const index: any[] = []
const missing = new Set<string>()
for (const [w, h] of sizes) {
  const dir = path.join(OUT, `${w}x${h}`)
  mkdirSync(dir, { recursive: true })
  const ctx = await browser.newContext({ viewport: { width: w, height: h } })
  await ctx.route(`${BASE}/**`, (route: any) => {
    const url = new URL(route.request().url())
    if (url.pathname === '/__storybook') return route.fulfill({ status: 200, contentType: 'text/html', body: html })
    const file = path.join(web, 'public', decodeURIComponent(url.pathname))
    if (!existsSync(file)) { missing.add(url.pathname); return route.fulfill({ status: 404, body: '' }) }
    return route.fulfill({ status: 200, contentType: TYPES[path.extname(file)] ?? 'application/octet-stream', body: readFileSync(file) })
  })
  const page = await ctx.newPage()
  // 책 목록을 화면 묶음에서 꺼낸다(첫 책을 한 번 열어 STORY_BOOKS 를 읽음)
  const open = async (book: string, n: number) => {
    // 주소의 # 만 바뀌면 문서를 다시 읽지 않는다 — 쪽마다 물음표 값을 달리해 새로 연다
    await page.goto(`${BASE}/__storybook?play_art=default&play_gameart=on&shot=${book}-${n}#${book}/${n}`)
    await page.waitForTimeout(800)
    const start = page.locator('button[aria-label="안내 듣고 활동 시작"]')
    // 시작 단추는 반짝임 모션으로 계속 움직여 「안정」 대기가 끝나지 않을 때가 있다 — 보이기만 하면 누른다
    // 누름이 화면 준비 전에 닿으면 안내 화면에 머문다 — 그림이 나올 때까지 세 번까지 다시 누른다
    const picture = page.locator('.pb-picture, .kids-book-picture img').first()
    for (let tries = 0; tries < 3 && !(await picture.isVisible()); tries++) {
      if (await start.count()) await start.first().click({ force: true }).catch(() => {})
      await picture.waitFor({ timeout: 8000 }).catch(() => {})
    }
    if (!(await picture.isVisible())) await page.screenshot({ path: path.join(OUT, `fail-${book}-p${n}.png`) })
    await picture.waitFor({ timeout: 5000 })
    await page.waitForFunction(() => [...document.querySelectorAll('img')].every(i => i.complete), null, { timeout: 15000 })
    await page.waitForTimeout(700)
    await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur?.())
  }
  const books: { id: string; pages: number }[] = JSON.parse(readFileSync(path.join(root, 'art-src/game/story/complete-books.json'), 'utf8')).complete.map((b: any) => ({ id: b.story_id, pages: b.page_count }))
  const only = opt('--books')?.split(',')
  for (const book of books.filter(b => !only || only.includes(b.id))) {
    const ns = pagesMode === 'first' ? [1] : Array.from({ length: book.pages }, (_, i) => i + 1)
    for (const n of ns) {
      // 실측과 찍기를 같은 화면에서 한다 — 책이 아직 안 펴진 시작 장면이면 세 번까지 다시 연다(채점 r10: 빈 장면 4장이 「문제 0」으로 적혔다)
      for (let tries = 0; tries < 3; tries++) {
        await open(book.id, n)
        if (await page.locator('[data-papercut-book=reading] .pb-picture').isVisible()) break
      }
      const file = path.join(dir, `${book.id.replace('unit-fit-', '')}-p${n}.png`)
      // 그림이 책 틀 안에 어떻게 앉는지 실측: 보이는 그림 상자 · 책 쪽 상자 · 잘린 비율 · 실제 화면 쪽(종이 책 PaperBook 인지)
      const m = await page.evaluate(() => {
        const r = (el: Element | null) => { if (!el) return null; const b = el.getBoundingClientRect(); return { x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.width), h: Math.round(b.height) } }
        const img = document.querySelector('.pb-picture, .kids-book-picture img') as HTMLImageElement | null
        const pageBox = document.querySelector('.pb-page, .kids-book-picture')
        const fit = img ? getComputedStyle(img).objectFit : null
        const line = document.querySelector('.pb-line, .kids-book-line')
        // 누를 것(앞·다음 발자국·나팔새·쪽 리본)과 글 띠·그림이 겹치는지(.pb-tools 자체는 장면 전체를 덮는 빈 층이라 재지 않는다)
        const tools = [...document.querySelectorAll('.pb-back:not([data-disabled]), .pb-read, .pb-tools .kids-next, .pb-leaves')].filter(el => el.getBoundingClientRect().width > 0)
        const over = (a: DOMRect | undefined, b: DOMRect | undefined) => !!a && !!b && a.bottom > b.top + 1 && a.top < b.bottom - 1 && a.right > b.left + 1 && a.left < b.right - 1
        return {
          paperBook: !!document.querySelector('[data-papercut-book=reading]'),
          picture: r(img), pageBox: r(pageBox), objectFit: fit, natural: img ? [img.naturalWidth, img.naturalHeight] : null,
          line: r(line), lineOverlapsPicture: over(line?.getBoundingClientRect(), img?.getBoundingClientRect()), toolsOverlapLine: tools.some(t => over(t.getBoundingClientRect(), line?.getBoundingClientRect())), toolsOverPicture: tools.filter(t => over(t.getBoundingClientRect(), img?.getBoundingClientRect())).map(t => t.className || t.tagName),
          offscreen: img ? (() => { const b = img.getBoundingClientRect(); return b.left < 0 || b.top < 0 || b.right > innerWidth || b.bottom > innerHeight })() : null,
          lineText: line?.textContent?.trim() ?? null,
        }
      })
      await page.screenshot({ path: file })
      // 찍은 직후 다시 재서 그 사이 화면이 바뀌었으면(책이 닫힘·다른 쪽) 문제로 남긴다
      const still = await page.evaluate(() => !!document.querySelector('[data-papercut-book=reading] .pb-picture') && document.querySelector('.pb-line')?.textContent?.trim())
      if (still !== m.lineText) m.paperBook = false
      const want = (JSON.parse(readFileSync(path.join(root, 'art-src/game/story/manifest.json'), 'utf8')) as any[]).find(r => r.story_id === book.id && r.page === n)?.text
      index.push({ size: `${w}x${h}`, book: book.id, page: n, textMatches: m.lineText === want, file: path.relative(root, file).replace(/\\/g, '/'), ...m })
    }
  }
  await ctx.close()
}
await browser.close()
writeFileSync(path.join(OUT, 'index.json'), JSON.stringify(index, null, 2) + '\n')
const bad = index.filter(x => !x.paperBook || x.offscreen || x.lineOverlapsPicture || x.toolsOverlapLine || x.toolsOverPicture?.length || !x.textMatches)
console.log(`찍음 ${index.length}장 · 종이 책 ${index.filter(x => x.paperBook).length} · 문제 ${bad.length}${bad.length ? ' — ' + bad.slice(0, 6).map(x => `${x.size} ${x.book} p${x.page}${x.paperBook ? '' : ' 옛책'}${x.offscreen ? ' 화면밖' : ''}${x.lineOverlapsPicture ? ' 글줄겹침' : ''}${x.toolsOverlapLine ? ' 도구-글띠' : ''}${x.toolsOverPicture?.length ? ' 그림가림:' + x.toolsOverPicture.join('/') : ''}${x.textMatches ? '' : ' 문장다름'}`).join(' · ') : ''}`)
if (missing.size) console.log('없는 파일', [...missing].slice(0, 12).join(' '))

// apps/web/tests/e2e/play-motion.toys.ts
/* eslint-disable @typescript-eslint/no-explicit-any -- 촬영 전용 스크립트: Playwright·esbuild 원시 객체를 그대로 다룬다 */
// 바다 낱말 놀잇감 증거(r7) — 틀린 카드 끌기는 돌아오고, 맞는 카드 끌기는 핀으로 붙고 낱말을 말한다. 꼬리표 커짐과 소리 시각을 대조한다.
// 실행: cd apps/web && node --experimental-strip-types tests/e2e/play-motion.toys.ts [--out <dir>]   (개발 서버 3100 — 주소만 빌린다)
import { createRequire } from 'node:module'
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import path from 'node:path'

const web = path.resolve(import.meta.dirname, '../..')
const root = path.resolve(web, '../..')
const requireWeb = createRequire(path.join(web, 'package.json'))
const { chromium } = requireWeb('@playwright/test')
const { build } = requireWeb(requireWeb.resolve('esbuild', { paths: [path.join(root, 'node_modules/.pnpm/node_modules')] }))
// 그림·소리 주소를 빌릴 서버(기본 개발 서버 3100 · PLAY_MOTION_BASE 로 바꾼다 — 다른 세션이 3100 을 쓸 때)
const BASE = process.env.PLAY_MOTION_BASE ?? 'http://localhost:3100'
const outArg = process.argv.indexOf('--out')
const OUT = outArg > 0 ? path.resolve(process.argv[outArg + 1]) : path.join(root, 'output/play-papercut/motion/toys')
mkdirSync(OUT, { recursive: true })

const shim = path.join(import.meta.dirname, 'fixtures/kids-curriculum-shims.tsx')
const aliases = Object.fromEntries(['guide', 'scope', 'output-confirmation', 'monthly-collection', 'today-book'].map(name => [`@/app/kids/_data/${name}-actions`, path.join(import.meta.dirname, 'fixtures/play-server-actions.ts')]))
const bundle = await build({ entryPoints: [path.join(import.meta.dirname, 'fixtures/play-papercut-entry.tsx')], outfile: 'p.js', external: ['/kids/*'], bundle: true, write: false, format: 'iife', jsx: 'automatic', loader: { '.woff2': 'dataurl', '.woff': 'dataurl' }, alias: { ...aliases, '@': path.join(web, 'src'), 'next/image': shim, 'next/link': shim, 'next/navigation': shim, '@/lib/analytics/client': shim }, define: { 'process.env.NODE_ENV': '"development"' }, logLevel: 'silent' })
const kidsCss = ['kids.css', 'kids-tablet.css', 'play-motion.css'].map(n => path.join(web, 'src/components/kids', n)).filter(existsSync).map(f => readFileSync(f, 'utf8')).join('\n')
const css = readFileSync(path.join(root, 'packages/design-tokens/src/tokens.css'), 'utf8') + 'html,body{margin:0;padding:0}*{box-sizing:border-box}' + kidsCss + bundle.outputFiles.filter((f: any) => f.path.endsWith('.css')).map((f: any) => f.text).join('\n')
const js = bundle.outputFiles.find((f: any) => f.path.endsWith('.js')).text
const html = `<!doctype html><html lang="ko"><head><meta charset="utf-8"><style>${css}</style></head><body><div id="root"></div><script>window.process={env:{NODE_ENV:'development'}}</script><script>${js.replace(/<\/script/g, '<\\/script')}</script></body></html>`

// 개발 서버 미들웨어가 소리 파일(.wav 등)에 Supabase 환경값이 없어 500 을 낸다 — 소리는 public/ 에서 바로 내준다(측정 전용)
const AUDIO_TYPES: Record<string, string> = { '.wav': 'audio/wav', '.mp3': 'audio/mpeg', '.m4a': 'audio/mp4', '.ogg': 'audio/ogg' }
const servePublicAudio = (ctx: any) => ctx.route((url: URL) => url.pathname.startsWith("/kids/") && /[.](wav|mp3|m4a|ogg)$/.test(url.pathname), (route: any) => {
  const rel = decodeURIComponent(new URL(route.request().url()).pathname)
  const file = path.join(web, 'public', rel)
  if (!existsSync(file)) return route.fulfill({ status: 404, body: '' })
  return route.fulfill({ status: 200, contentType: AUDIO_TYPES[path.extname(file)] ?? 'application/octet-stream', body: readFileSync(file) })
})
const VIEW = { width: 1194, height: 834 }
const browser = await chromium.launch({ args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu'] })
const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms))

async function recorder(name: string, reduced: boolean) {
  const dir = path.join(OUT, `.tmp-${name}`)
  rmSync(dir, { recursive: true, force: true })
  const ctx = await browser.newContext({ viewport: VIEW, reducedMotion: reduced ? 'reduce' : 'no-preference', recordVideo: { dir, size: VIEW } })
  await servePublicAudio(ctx)
  await ctx.route(`${BASE}/__motion*`, (route: any) => route.fulfill({ status: 200, contentType: 'text/html', body: html }))
  const page = await ctx.newPage()
  const born = Date.now()
  let readyAt: number | null = null
  /** 첫 화면이 실제로 그려진 때 — 녹화 앞의 빈 페이지(about:blank·첫 읽기) 구간은 영상에서 잘라 낸다(r3: 시작 단색 프레임) */
  const ready = () => { if (readyAt === null) readyAt = Date.now() }
  const finish = async () => {
    const video = page.video()
    await ctx.close()
    const src = video ? await video.path() : null
    if (!src) return
    const dst = path.join(OUT, `${name}.webm`)
    const cut = readyAt === null ? 0 : Math.max(0, (readyAt - born) / 1000 - 0.05)
    const trimmed = cut > 0.05 && spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-ss', cut.toFixed(2), '-i', src, '-c:v', 'libvpx', '-b:v', '3M', '-deadline', 'realtime', '-cpu-used', '6', '-an', dst]).status === 0
    if (!trimmed) renameSync(src, dst)
    rmSync(dir, { recursive: true, force: true })
  }
  return { page, finish, ready }
}

// ── 바다 낱말 놀잇감: 틀린 카드 끌기 → 돌아감 · 맞는 카드 끌기 → 핀 + 낱말 소리 · 그림 누름 → 소리와 꼬리표 커짐 시각
const rec = await recorder('toys-sea', false)
const page = rec.page
// 소리 시작 시각: HTMLAudioElement.play · AudioBufferSourceNode.start 를 감싸 기록한다(소리 파일 이름과 함께)
await page.addInitScript(() => {
  const w = window as any
  w.__toyLog = [] as { kind: string; at: number; src?: string; dur?: number }[]
  // r10: 버퍼마다 어느 소리 파일에서 풀었는지 붙인다(받은 응답 → ArrayBuffer → 푼 AudioBuffer). 누름 효과음(paper-tick)은 합성 버퍼라 파일이 없다.
  const bufSrc = new WeakMap<object, string>()
  const ab = Response.prototype.arrayBuffer
  Response.prototype.arrayBuffer = function (this: Response) { const url = this.url; return ab.call(this).then(b => { bufSrc.set(b, url.split('/').slice(-2).join('/')); return b }) }
  const dec = BaseAudioContext.prototype.decodeAudioData
  BaseAudioContext.prototype.decodeAudioData = function (this: BaseAudioContext, data: ArrayBuffer, ...rest: any[]) {
    const url = bufSrc.get(data)
    return (dec as any).call(this, data, ...rest).then((b: AudioBuffer) => { if (url) bufSrc.set(b, url); return b })
  }
  const play = HTMLMediaElement.prototype.play
  HTMLMediaElement.prototype.play = function (this: HTMLMediaElement) { w.__toyLog.push({ kind: 'audio-play', at: performance.now(), src: (this.src || this.currentSrc || '').split('/').slice(-2).join('/') }); return play.call(this) }
  const start = AudioBufferSourceNode.prototype.start
  AudioBufferSourceNode.prototype.start = function (this: AudioBufferSourceNode, ...a: any[]) { w.__toyLog.push({ kind: 'webaudio-start', at: performance.now(), src: this.buffer ? bufSrc.get(this.buffer) : undefined, dur: this.buffer?.duration }); return (start as any).apply(this, a) }
  document.addEventListener('playing', e => { const m = e.target as HTMLMediaElement; w.__toyLog.push({ kind: 'audio-playing', at: performance.now(), src: (m.src || m.currentSrc || '').split('/').slice(-2).join('/') }) }, true)
  new MutationObserver(list => {
    for (const m of list) {
      const el = m.target as HTMLElement
      if (m.attributeName === 'data-saying' && el.dataset.saying) w.__toyLog.push({ kind: 'tag-saying', at: performance.now(), src: el.dataset.wordTarget })
      if (m.attributeName === 'data-pinned' && el.dataset.pinned && el.dataset.wordTarget) w.__toyLog.push({ kind: 'pinned', at: performance.now(), src: el.dataset.wordTarget })
    }
  }).observe(document, { subtree: true, attributes: true, attributeFilter: ['data-saying', 'data-pinned'] })
})
await page.goto(`${BASE}/__motion?play_art=default&play_gameart=on#island`)
await page.locator('.pm-island[data-island-no="1"][data-ready=true]').first().waitFor({ timeout: 20000 })
await page.locator('.wt-tray .wt-card').first().waitFor({ timeout: 15000 })
rec.ready()
await wait(1200)

const centre = async (sel: string) => { const b = await page.locator(sel).first().boundingBox(); return b ? { x: b.x + b.width / 2, y: b.y + b.height / 2 } : null }
const drag = async (from: { x: number; y: number }, to: { x: number; y: number }) => {
  await page.mouse.move(from.x, from.y); await page.mouse.down()
  for (let i = 1; i <= 18; i++) { await page.mouse.move(from.x + (to.x - from.x) * i / 18, from.y + (to.y - from.y) * i / 18); await wait(28) }
  await page.mouse.up()
}
const words: string[] = await page.$$eval('.wt-tray .wt-card', (els: Element[]) => els.map((e: Element) => (e as HTMLElement).dataset.card!))
const targets: string[] = await page.$$eval('.wt-toy', (els: Element[]) => els.map((e: Element) => (e as HTMLElement).dataset.wordTarget!))
const rows: string[] = []
// 1) 틀린 곳에 끌기
const w0 = words[0]!
const wrong = targets.find(t => t !== w0 && words.includes(t))!
const cardSel = `.wt-card[data-card="${w0}"]`
const before = await centre(cardSel)
await drag(before!, (await centre(`.wt-toy[data-word-target="${wrong}"]`))!)
await wait(900)
const after = await centre(cardSel)
const back = !!before && !!after && Math.hypot(after.x - before.x, after.y - before.y) < 6
const wrongPinned = await page.locator(`.wt-toy[data-word-target="${wrong}"][data-pinned]`).count()
rows.push(`| 틀린 그림(${wrong})에 「${w0}」 끌기 | 카드 제자리로 ${back ? '돌아옴 PASS' : `안 돌아옴 FAIL(${before && after ? Math.round(Math.hypot(after.x - before.x, after.y - before.y)) : '?'}px)`} · 핀 ${wrongPinned ? '붙음 FAIL' : '없음 PASS'} |`)
await wait(600)
// 2) 맞는 곳에 끌기 — 모두
const t0 = await page.evaluate(() => performance.now())
for (const w of words) {
  const c = await centre(`.wt-card[data-card="${w}"]`)
  const t = await centre(`.wt-toy[data-word-target="${w}"]`)
  if (!c || !t) continue
  await drag(c, t)
  await wait(1300)
}
const pinned: (string | undefined)[] = await page.$$eval('.wt-toy[data-pinned]', (els: Element[]) => els.map((e: Element) => (e as HTMLElement).dataset.wordTarget))
const done = await page.locator('.wt-tray[data-done]').count()
rows.push(`| 맞는 그림에 끌기 ${words.length}장 | 핀 ${pinned.length}/${words.length} ${pinned.length === words.length ? 'PASS' : 'FAIL'} · 쟁반 「모두 붙였어요」 ${done ? 'PASS' : 'FAIL'} |`)
await wait(800)
// 3) 그림 누름 → 소리·꼬리표 커짐 시각(붙인 뒤라 끌기 없이 누름)
for (const w of targets) { await page.locator(`.wt-toy[data-word-target="${w}"]`).first().click(); await wait(1700) }
await wait(500)
const logs = await page.evaluate(() => (window as any).__toyLog) as { kind: string; at: number; src?: string; dur?: number }[]
// 소리 장치 지연(장치 → 스피커): 버퍼 재생 시작에 더해 「실제 소리 시작」으로 본다
const latMs = await page.evaluate(() => { const C = (window as any).AudioContext; try { const c = new C(); const v = ((c.baseLatency ?? 0) + (c.outputLatency ?? 0)) * 1000; void c.close(); return Math.round(v) } catch { return 0 } }) as number
await rec.finish()

// 꼬리표 커짐(data-saying) 마다 그 뒤 첫 낱말 소리(audio-play) 까지
const sayRows = logs.filter(l => l.kind === 'tag-saying' && l.at >= t0).map(s => {
  const snd = logs.find(l => l.kind === 'audio-play' && Math.abs(l.at - s.at) < 600)
  // r9: 미리 풀어 둔 버퍼로 내면 AudioBufferSourceNode.start(+ 장치 지연)가 실제 소리 시작이다.
  // r10: 그 낱말의 소리 버퍼만 짝짓는다 — 같은 누름의 효과음(paper-tick, 합성 · 파일 없음 · 짧음)을 낱말 소리로 세면 소리가 안 나도 PASS 였다.
  //   파일 이름에 낱말이 든 버퍼 → 없으면 파일 모를 때만 0.3초 넘는 버퍼. 낱말 버퍼가 없으면 FAIL.
  const near = logs.filter(l => l.kind === 'webaudio-start' && Math.abs(l.at - s.at) < 600)
  const buf = near.find(l => !!l.src && !!s.src && l.src.toLowerCase().includes(s.src.toLowerCase())) ?? near.find(l => !l.src && (l.dur ?? 0) > 0.3 && !near.some(o => o.src))
  const d = snd ? Math.round(snd.at - s.at) : null
  // 숨은 audio 는 음량 0 의 말소리 신호라 그 playing 은 소리가 났다는 증거가 아니다 — 낱말 버퍼가 시작하지 않으면 FAIL(r10)
  const real = buf ? buf.at + latMs : undefined
  const dOn = real === undefined ? null : Math.round(real - s.at)
  const how = buf ? `(버퍼 ${buf.src ?? '파일 모름'} · ${buf.dur?.toFixed(2) ?? '?'}초)` : ''
  return `| ${s.src} | ${Math.round(s.at - t0)} | ${snd ? `${snd.src} · ${Math.round(snd.at - t0)}` : '없음'} | ${d === null ? '—' : `${d} ms`} | ${dOn === null ? `FAIL(낱말 소리 없음 · 곁 버퍼 ${near.map(n => `${n.src ?? '합성'} ${n.dur?.toFixed(2) ?? '?'}초`).join(', ') || '없음'})` : `${dOn} ms ${how} ${Math.abs(dOn) <= 50 ? 'PASS' : 'FAIL'}`} |`
})
const md = [
  '# 바다 낱말 놀잇감 — 끌기·소리 증거', '',
  `- 녹화: \`toys-sea.webm\`(1194×834 · 고정 화면 · DB·로그인 없음) · 카드 ${words.join(', ')} · 그림 ${targets.join(', ')}`, '',
  '| 동작 | 결과 |', '| --- | --- |', ...rows, '',
  '## 꼬리표 커짐과 낱말 소리 시각(기준: 맞는 끌기 시작, ms)', '',
  `- 꼬리표 커짐 = \`data-saying\` 이 붙은 때 · 판정 = **실제 소리 시작** |차이| ≤ 50ms(r9 — r8 채점 제안). 실제 소리 시작 = 그 낱말 소리 파일에서 푼 버퍼(r10: 누름 효과음 버퍼는 짝짓지 않는다 · 낱말 버퍼가 시작하지 않으면 FAIL)의\`AudioBufferSourceNode.start\` + 장치 지연 ${latMs}ms, 버퍼가 없으면 미디어 \`playing\`. \`play()\` 호출 차이는 참고(버퍼로 낼 때 숨은 audio 는 음량 0 으로 말소리 신호만 낸다). 새 음성 생성 없음, 기존 녹음.`, '',
  '| 낱말 | 꼬리표 커짐 | 숨은 audio play() (파일 · 시각) | play() 차이(참고) | 실제 소리 시작 차이 · 판정 |', '| --- | --- | --- | --- | --- |', ...sayRows, '',
]
writeFileSync(path.join(OUT, 'toys.md'), md.join('\n') + '\n')
console.log(md.join('\n'))
await browser.close()

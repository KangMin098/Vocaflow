// output/claude-team/wordvault-list-repeat/run-harness.mjs
// 실제 ListenPanel + 실제 useListenQueue + 실제 useSpeech 를 실제 앱 CSS 와 함께 굽고, 127.0.0.1 서버 + Chromium 으로 띄운다.
// 브라우저의 speechSynthesis 만 통제 대역이다 — 발화는 window.__synth.log 에 쌓이고 테스트가 window.__end() 로 끝을 알린다.
// 실제 소리 · OS 음성 · 실제 Auth/DB 는 없다. PC 1280 · 1440 에서 컨트롤 · 진행 · 2x 목록 반복 · 키보드 정지를 잰다.
//   실행(저장소 루트): node output/claude-team/wordvault-list-repeat/run-harness.mjs
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import http from 'node:http'
import { createRequire } from 'node:module'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const REPO = path.resolve(HERE, '../../..')
const WEB = path.join(REPO, 'apps/web')
const OUT = path.join(HERE, 'harness')
const req = createRequire(path.join(WEB, 'package.json'))
const { chromium } = req('@playwright/test')
const viteRequire = createRequire(createRequire(req.resolve('vitest/package.json')).resolve('vite/package.json'))
const { build } = viteRequire('esbuild')
const postcss = req('postcss')
const tailwindcss = req('tailwindcss')
const sha = (b) => createHash('sha256').update(b).digest('hex')

function inlineImports(file, seen = new Set()) {
  if (seen.has(file)) return ''
  seen.add(file)
  return fs.readFileSync(file, 'utf8').replace(/^@import\s+['"]([^'"]+)['"];?\s*$/gm, (_m, spec) =>
    inlineImports(spec.startsWith('.') ? path.resolve(path.dirname(file), spec) : req.resolve(spec), seen))
}
// tailwind content 경로는 apps/web 기준 상대 경로다 — 다른 곳에서 돌리면 유틸리티가 하나도 안 생긴다.
process.chdir(WEB)
const globals = path.join(WEB, 'src/app/globals.css')
const css = (await postcss([tailwindcss({ config: path.join(WEB, 'tailwind.config.ts') })]).process(inlineImports(globals), { from: globals })).css

const entry = `import { createElement as h, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { ListenPanel } from './src/components/wordvault/ListenPanel'
import { useListenQueue } from './src/components/wordvault/hooks/useListenQueue'
const mk = (id, word, exampleEn) => ({ id, word, pos: 'n.', meaning: word, exampleEn, level: 'B1', levelClass: 'b', mastery: 0, lastDays: 0, nextDays: 0 })
const WORDS = [mk(1, 'harbor', 'The ship entered the harbor.'), mk(2, 'lantern', 'A lantern glowed by the door.'), mk(3, 'meadow', 'Sheep grazed in the meadow.')]
function App() {
  const [settings, setSettings] = useState({ content: 'word', speed: 1, gap: 0.5, repeat: 1, shuffle: false })
  const q = useListenQueue(settings)
  window.__state = { isPlaying: q.isPlaying, isPaused: q.isPaused, index: q.currentIndex, len: q.queueLength, repeat: settings.repeat }
  return h('main', { style: { maxWidth: 960, margin: '40px auto', padding: '0 24px' } },
    h(ListenPanel, { allWords: WORDS, selectedIds: new Set([1, 3]), settings, onSettingsChange: setSettings,
      onStartPlay: q.startQueue, onStop: q.stopQueue, onTogglePause: q.togglePause, onNext: q.next, onPrev: q.prev,
      isPlaying: q.isPlaying, isPaused: q.isPaused, currentIndex: q.currentIndex, queueLength: q.queueLength,
      currentWord: q.currentWord, englishVoice: q.englishVoice }))
}
createRoot(document.getElementById('root')).render(h(App))
`
// 통제 speechSynthesis — 실제 브라우저처럼 cancel · 새 speak 는 읽던 발화의 end 를 부른다.
const synth = `(() => {
  const log = []; let cur = null; let cancels = 0
  const end = (u) => { if (u && !u.__done) { u.__done = true; u.onend && u.onend({}) } }
  window.SpeechSynthesisUtterance = function (text) { this.text = text }
  // 실제 Chromium 의 speechSynthesis 는 읽기 전용 속성이라 대입이 조용히 무시된다 — 속성으로 덮는다.
  Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: {
    speak(u) { cur = u; log.push(u.text) },
    cancel() { cancels++; const u = cur; cur = null; end(u) },
    pause() {}, resume() {},
    getVoices() { return [{ lang: 'en-US', name: 'double' }] },
    addEventListener() {}, removeEventListener() {},
  } })
  window.__synth = { log, get cancels() { return cancels } }
  window.__end = () => { const u = cur; cur = null; end(u) }
})()`

const r = await build({
  stdin: { contents: entry, resolveDir: WEB, loader: 'tsx' },
  bundle: true, write: false, format: 'iife', platform: 'browser', jsx: 'automatic', target: 'es2020',
  outdir: path.join(OUT, '.esbuild'),
  define: { 'process.env.NODE_ENV': '"production"' },
  loader: { '.css': 'empty' },
  plugins: [{ name: 'alias', setup(b) { b.onResolve({ filter: /^@\// }, (a) => b.resolve('./src/' + a.path.slice(2), { kind: a.kind, resolveDir: WEB })) } }],
})
const js = r.outputFiles.find((f) => f.path.endsWith('.js')).text
fs.mkdirSync(OUT, { recursive: true })
fs.writeFileSync(path.join(OUT, 'index.html'), `<!DOCTYPE html><html lang="ko" data-skin="tines"><head><meta charset="utf-8"><title>wordvault list repeat</title><style>${css}</style><script>${synth}</script></head><body><div id="root"></div><script src="./app.js"></script></body></html>`)
fs.writeFileSync(path.join(OUT, 'app.js'), js)

const server = http.createServer((q, s) => {
  const f = path.join(OUT, q.url === '/' ? 'index.html' : q.url.split('?')[0].replace(/^\//, ''))
  if (!f.startsWith(OUT) || !fs.existsSync(f)) { s.writeHead(404); s.end(); return }
  s.writeHead(200, { 'content-type': f.endsWith('.html') ? 'text/html; charset=utf-8' : 'text/javascript' })
  s.end(fs.readFileSync(f))
})
await new Promise((res) => server.listen(0, '127.0.0.1', res))
const URL_ = `http://127.0.0.1:${server.address().port}/`
const browser = await chromium.launch()
const pc = {}
const checks = []
const check = (name, ok, detail) => checks.push({ name, ok: !!ok, detail })

for (const width of [1280, 1440]) {
  const page = await browser.newPage({ viewport: { width, height: 720 } })
  const errors = []
  page.on('pageerror', (e) => errors.push(String(e)))
  await page.goto(URL_)
  await page.waitForSelector('text=듣기 모드')
  const st = () => page.evaluate(() => window.__state)
  const log = () => page.evaluate(() => [...window.__synth.log])
  const endNow = async () => { await page.evaluate(() => window.__end()); await page.waitForTimeout(650) }

  // 2x 목록 반복 선택 (실제 클릭) → aria-pressed 확인
  await page.getByRole('group', { name: '목록 반복' }).getByRole('button', { name: '2x' }).click()
  const pressed = await page.getByRole('group', { name: '목록 반복' }).getByRole('button', { name: '2x' }).getAttribute('aria-pressed')
  check(`${width} 2x aria-pressed`, pressed === 'true', pressed)
  const idle = path.join(HERE, `pc-${width}-idle.png`)
  await page.screenshot({ path: idle, fullPage: true })

  // 선택 듣기(harbor, meadow) 2x → harbor, meadow, harbor, meadow 후 정지
  await page.getByRole('button', { name: /선택 듣기/ }).click()
  await page.waitForTimeout(50)
  await endNow()
  const playing = path.join(HERE, `pc-${width}-playing.png`)
  await page.screenshot({ path: playing, fullPage: true })
  const progressText = await page.locator('text=/^\\d+ \\/ \\d+$/').first().textContent()
  check(`${width} progress 2/2 shown`, progressText?.trim() === '2 / 2', progressText)
  await endNow(); await endNow(); await endNow()
  const seq = await log()
  check(`${width} 2x selected list`, JSON.stringify(seq) === JSON.stringify(['harbor', 'meadow', 'harbor', 'meadow']), seq)
  check(`${width} stopped after 2 passes`, (await st()).isPlaying === false, await st())

  // Loop 로 전체 듣기 → 키보드로 「정지」(aria-label) 까지 Tab → Enter
  await page.getByRole('group', { name: '목록 반복' }).getByRole('button', { name: 'Loop' }).click()
  await page.getByRole('button', { name: '전체 듣기' }).click()
  for (let i = 0; i < 4; i++) await endNow()
  const before = (await log()).length
  let focused = ''
  for (let i = 0; i < 30; i++) {
    await page.keyboard.press('Tab')
    focused = await page.evaluate(() => document.activeElement?.getAttribute('aria-label') ?? '')
    if (focused === '정지') break
  }
  const focus = await page.evaluate(() => {
    const el = document.activeElement; const cs = getComputedStyle(el); const rc = el.getBoundingClientRect()
    return { label: el.getAttribute('aria-label'), w: rc.width, h: rc.height, outline: `${cs.outlineStyle} ${cs.outlineWidth} ${cs.outlineColor}`, boxShadow: cs.boxShadow }
  })
  const stopFocus = path.join(HERE, `pc-${width}-stop-focus.png`)
  await page.screenshot({ path: stopFocus, fullPage: true })
  await page.keyboard.press('Enter')
  await page.waitForTimeout(2000)
  const afterStop = (await log()).length
  check(`${width} loop advanced past one pass`, before >= 5, before)
  check(`${width} keyboard reached Stop`, focused === '정지', focus)
  check(`${width} Stop 44px`, focus.w >= 44 && focus.h >= 44, focus)
  check(`${width} stopped by keyboard, no further speech`, (await st()).isPlaying === false && afterStop === before, { before, afterStop })
  check(`${width} no page errors`, errors.length === 0, errors)
  pc[width] = Object.fromEntries([idle, playing, stopFocus].map((f) => [path.basename(f), sha(fs.readFileSync(f))]))
  pc[width].focus = focus
  await page.close()
}
await browser.close()
server.close()

const out = {
  url_origin: 'http://127.0.0.1 (real node http server)',
  sources: Object.fromEntries(['src/components/wordvault/ListenPanel.tsx', 'src/components/wordvault/hooks/useListenQueue.ts', 'src/components/wordvault/hooks/useSpeech.ts'].map((f) => [f, sha(fs.readFileSync(path.join(WEB, f)))])),
  app_js_sha256: sha(js),
  checks, pass: checks.filter((c) => c.ok).length, fail: checks.filter((c) => !c.ok).length, pc,
  not_run: ['actual device sound', 'OS voices', 'human learner effect', 'real Auth/DB'],
}
fs.writeFileSync(path.join(HERE, 'run-result.json'), JSON.stringify(out, null, 2))
console.log(JSON.stringify({ pass: out.pass, fail: out.fail, failed: checks.filter((c) => !c.ok) }, null, 1))
process.exit(out.fail ? 1 : 0)

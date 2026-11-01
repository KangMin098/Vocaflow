// output/claude-team/wordvault-listen-failure-recovery/run-harness.mjs
// 실제 ListenPanel + 실제 useListenQueue + 실제 useSpeech 를 실제 앱 CSS 와 함께 굽고, 127.0.0.1 서버 + Chromium 으로 띄운다.
// 브라우저의 speechSynthesis 만 통제 대역이다 — window.__failNext = 'error' | 'throw' 로 다음 발화를 실패시킨다.
//   'error' : 네이티브처럼 비동기 onerror(synthesis-failed) · 'throw' : speak 동기 예외.
// 실패 → 실패 상태 표시 → 키보드 다시 듣기(같은 낱말) → 정상 진행 → 키보드 정지를 PC 1280 · 1440 에서 잰다.
// 실제 소리 · OS 음성 · 실제 Auth/DB 는 없다.
//   실행(저장소 루트): node output/claude-team/wordvault-listen-failure-recovery/run-harness.mjs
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
  window.__state = { isPlaying: q.isPlaying, isPaused: q.isPaused, index: q.currentIndex, len: q.queueLength, failed: q.failed }
  return h('main', { style: { maxWidth: 960, margin: '40px auto', padding: '0 24px' } },
    h(ListenPanel, { allWords: WORDS, selectedIds: new Set(), settings, onSettingsChange: setSettings,
      onStartPlay: q.startQueue, onStop: q.stopQueue, onTogglePause: q.togglePause, onNext: q.next, onPrev: q.prev,
      isPlaying: q.isPlaying, isPaused: q.isPaused, currentIndex: q.currentIndex, queueLength: q.queueLength,
      currentWord: q.currentWord, englishVoice: q.englishVoice, failed: q.failed, onRetry: q.retry }))
}
createRoot(document.getElementById('root')).render(h(App))
`
// 통제 speechSynthesis — 실제 브라우저처럼 cancel · 새 speak 는 읽던 발화를 interrupted 오류로 끝낸다.
const synth = `(() => {
  const log = []; let cur = null
  const settle = (u, kind) => { if (u && !u.__done) { u.__done = true; kind === 'end' ? u.onend && u.onend({}) : u.onerror && u.onerror({ error: kind }) } }
  window.__failNext = null
  window.SpeechSynthesisUtterance = function (text) { this.text = text }
  // 실제 Chromium 의 speechSynthesis 는 읽기 전용 속성이라 대입이 조용히 무시된다 — 속성으로 덮는다.
  Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: {
    speak(u) {
      const mode = window.__failNext; window.__failNext = null
      if (mode === 'throw') { log.push('THROW:' + u.text); throw new Error('speak threw (double)') }
      cur = u; log.push(u.text)
      if (mode === 'error') setTimeout(() => { if (cur === u) cur = null; settle(u, 'synthesis-failed') }, 30)
    },
    cancel() { const u = cur; cur = null; settle(u, 'interrupted') },
    pause() {}, resume() {},
    getVoices() { return [{ lang: 'en-US', name: 'double' }] },
    addEventListener() {}, removeEventListener() {},
  } })
  window.__synth = { log }
  window.__end = () => { const u = cur; cur = null; settle(u, 'end') }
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
fs.writeFileSync(path.join(OUT, 'index.html'), `<!DOCTYPE html><html lang="ko" data-skin="tines"><head><meta charset="utf-8"><title>wordvault listen failure</title><style>${css}</style><script>${synth}</script></head><body><div id="root"></div><script src="./app.js"></script></body></html>`)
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
  const shots = []
  const shot = async (name) => { const f = path.join(HERE, `pc-${width}-${name}.png`); await page.screenshot({ path: f, fullPage: true }); shots.push(f) }
  const tabTo = async (pred) => {
    for (let i = 0; i < 40; i++) {
      await page.keyboard.press('Tab')
      const t = await page.evaluate(() => ({ label: document.activeElement?.getAttribute('aria-label') ?? '', text: document.activeElement?.textContent?.trim() ?? '' }))
      if (pred(t)) return t
    }
    return null
  }
  const focusInfo = () => page.evaluate(() => {
    const el = document.activeElement; const cs = getComputedStyle(el); const rc = el.getBoundingClientRect()
    return { text: el.textContent?.trim(), label: el.getAttribute('aria-label'), w: rc.width, h: rc.height, outline: `${cs.outlineStyle} ${cs.outlineWidth} ${cs.outlineColor}`, outlineOk: cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0 }
  })

  // ① 네이티브 오류: harbor 끝 → lantern 실패
  await page.getByRole('button', { name: '전체 듣기' }).click()
  await page.waitForTimeout(50)
  await page.evaluate(() => { window.__failNext = 'error' })
  await endNow()
  const s1 = await st()
  check(`${width} native error → failed, same index, still in context`, s1.failed && s1.index === 1 && s1.isPlaying, s1)
  check(`${width} no auto-advance after error`, JSON.stringify(await log()) === JSON.stringify(['harbor', 'lantern']), await log())
  const alert = page.getByRole('alert')
  check(`${width} failure alert visible`, await alert.isVisible(), await alert.textContent())
  check(`${width} status says 재생 실패, not 재생 중`, (await page.locator('text=재생 실패').count()) === 1 && (await page.locator('text=재생 중').count()) === 0, null)
  check(`${width} pause disabled while failed`, await page.getByRole('button', { name: '일시정지/재개' }).isDisabled(), null)
  const overflow = await page.evaluate(() => { const m = document.querySelector('main > div'); return { sw: m.scrollWidth, cw: m.clientWidth, doc: document.documentElement.scrollWidth, vw: innerWidth } })
  check(`${width} no horizontal overflow`, overflow.sw <= overflow.cw && overflow.doc <= overflow.vw, overflow)
  await shot('error')

  // 키보드로 다시 듣기 → Enter (한 번) — 같은 낱말 lantern
  const reached = await tabTo((t) => t.text === '다시 듣기')
  const rf = await focusInfo()
  await shot('retry-focus')
  check(`${width} keyboard reaches 다시 듣기`, !!reached, rf)
  check(`${width} 다시 듣기 44px + visible focus`, rf.h >= 44 && rf.w >= 44 && rf.outlineOk, rf)
  await page.keyboard.press('Enter')
  await page.waitForTimeout(100)
  const afterRetry = await log()
  check(`${width} retry replays same word once`, JSON.stringify(afterRetry) === JSON.stringify(['harbor', 'lantern', 'lantern']), afterRetry)
  check(`${width} failure cleared after retry`, !(await st()).failed && (await page.getByRole('alert').count()) === 0, await st())
  await endNow()
  check(`${width} after retry success advances normally to meadow`, (await log()).at(-1) === 'meadow' && (await st()).index === 2, await log())

  // ② 동기 예외: meadow 를 이전→다시 시작하며 throw — 갇히지 않고 실패 상태, Space 로 다시 듣기
  await page.evaluate(() => { window.__failNext = 'throw' })
  await page.getByRole('button', { name: '이전' }).click()
  await page.waitForTimeout(50)
  const s2 = await st()
  check(`${width} sync throw → failed at lantern, not stranded`, s2.failed && s2.isPlaying && s2.index === 1, s2)
  await page.getByRole('button', { name: '다시 듣기' }).focus()
  await page.keyboard.press('Space')
  await page.keyboard.press('Space') // 사라진 단추 — 두 번째 눌림은 아무것도 하지 않는다
  await page.waitForTimeout(100)
  const l2 = await log()
  check(`${width} space retry dispatches once`, l2.filter((x) => x === 'lantern').length === 3 && l2.at(-1) === 'lantern', l2)
  await shot('after-retry')

  // ③ 키보드 정지
  const stopReached = await tabTo((t) => t.label === '정지')
  await page.keyboard.press('Enter')
  await page.waitForTimeout(1500)
  const s3 = await st()
  check(`${width} keyboard Stop clears playing + failure`, !!stopReached && !s3.isPlaying && !s3.failed, s3)
  check(`${width} no speech after stop`, (await log()).length === l2.length, await log())
  await shot('stopped')
  check(`${width} no page errors`, errors.length === 0, errors)
  pc[width] = Object.fromEntries(shots.map((f) => [path.basename(f), sha(fs.readFileSync(f))]))
  await page.close()
}
await browser.close()
server.close()

const out = {
  url_origin: 'http://127.0.0.1 (real node http server)',
  sources: Object.fromEntries(['src/components/wordvault/ListenPanel.tsx', 'src/components/wordvault/hooks/useListenQueue.ts', 'src/components/wordvault/hooks/useSpeech.ts'].map((f) => [f, sha(fs.readFileSync(path.join(WEB, f)))])),
  app_js_sha256: sha(js),
  checks, pass: checks.filter((c) => c.ok).length, fail: checks.filter((c) => !c.ok).length, pc,
  not_run: ['actual device sound', 'OS voices', 'human learner effect', 'real Auth/DB', 'WordVaultBrowseClient full page mount'],
}
fs.writeFileSync(path.join(HERE, 'run-result.json'), JSON.stringify(out, null, 2))
console.log(JSON.stringify({ pass: out.pass, fail: out.fail, failed: checks.filter((c) => !c.ok) }, null, 1))
process.exit(out.fail ? 1 : 0)

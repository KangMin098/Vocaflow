// scripts/play-world/compare-crane.mjs
// M6. 저장소 루트에서 node scripts/play-world/compare-crane.mjs. CHROME으로 설치된 크롬 지정 가능.
// DRAG=1은 듣고 1초 생각한 후 실제 포인터를 650ms 이상 움직인다. 놓은 뒤부터 대기로 센다.
// COURSES는 export-courses.ts가 내보낸 코스. 같은 난수열에서 두 보기를 만들고 모두 처음에 맞힌다.
// MIXED=1은 두 화면에서 매 두 번째 질문 첫 선택만 틀리고, 항구에서는 누르기와 끌기를 번갈아 쓴다.
// BALANCED=1은 배마다 첫 오답의 홀짝을, 판마다 누르기와 끌기의 시작 순서를 뒤집는다.
// 완주한 판만 손을 대기 전 자동화 지연, 손을 댄 시간, 손을 뗀 뒤 녹음까지 따로 잰다.
// 각 화면을 준비한 뒤부터 300초간 재생한다. 듣고 고르기는 확인 녹음을 듣자마자 다음을 누른다.
// 앱 저장, 안내, 코스 화면 이동은 양쪽 모두 제외한다. 테스트 중 DB나 외부 서버에 연결하지 않는다.
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { resolve, sep } from 'node:path'
import { readFileSync, writeFileSync, unlinkSync, existsSync } from 'node:fs'
import assert from 'node:assert/strict'

const web = fileURLToPath(new URL('../../apps/web/', import.meta.url))
const req = createRequire(resolve(web, 'package.json'))
const { chromium } = req('@playwright/test')
const { build } = createRequire(req.resolve('tsx'))('esbuild')
const root = resolve(web, 'public')
// export-courses.ts 출력에서 섬 1 듣고 고르기의 보기만 가져온다.
const bank = new Map()
for (const [id, course] of Object.entries(JSON.parse(readFileSync(process.env.COURSES ?? 'courses.json', 'utf8')))) {
  if (id.startsWith('i2-')) continue
  for (const a of course.activities) if (a.kind === 'listen') for (const w of a.choices) bank.set(w.word, w)
}
const result = await build({
  entryPoints: [fileURLToPath(new URL('compare-crane-view.jsx', import.meta.url))],
  nodePaths: [resolve(web, 'node_modules')], alias: { '@': resolve(web, 'src') },
  bundle: true, write: false, outfile: 'bench.js', jsx: 'automatic', minify: true,
  define: { 'process.env.NODE_ENV': '"production"' }, loader: { '.woff2': 'empty' },
  external: ['/kids/*', '/fonts/*'],
})
const lock = process.env.PLAY_BROWSER_LOCK || 'D:/workspace/.play-browser.lock'
const owner = 'play-world M6 ' + process.pid
async function run(browser, mode, seed) {
  const p = await browser.newPage({ viewport: { width: 1180, height: 820 } })
  try {
    const errors = []
    p.on('pageerror', e => errors.push(e.message))
    await p.route('**/*', route => {
      const u = new URL(route.request().url())
      if (u.origin !== 'http://localhost') return route.abort()
      if (u.pathname === '/') return route.fulfill({ contentType: 'text/html', body: '<!doctype html><body style="margin:0"><div id="app" style="position:fixed;inset:0"></div></body>' })
      const path = resolve(root, '.' + decodeURIComponent(u.pathname))
      if (!path.startsWith(root + sep) || !u.pathname.startsWith('/kids/') || !existsSync(path)) return route.abort()
      return route.fulfill({ path })
    })
    await p.goto('http://localhost/')
    for (const f of result.outputFiles) {
      if (f.path.endsWith('.css')) await p.addStyleTag({ content: f.text })
      else await p.addScriptTag({ content: f.text })
    }
    assert.deepEqual(errors, [])
    const balanced = process.env.BALANCED === '1'
    const mixed = balanced || process.env.MIXED === '1'
    const drag = mode === 'crane' && (mixed || process.env.DRAG === '1')
    if (drag) await p.exposeFunction('towToBoat', async (x, y) => {
      const { width, height } = p.viewportSize()
      await p.mouse.move(x, y)
      await p.mouse.down()
      const start = performance.now()
      for (let step = 1; step <= 8; step++) {
        const k = step / 8
        await p.waitForTimeout(Math.max(0, start + 650 * k - performance.now()))
        await p.mouse.move(x + (width * .55 - x) * k, y + (height * .29 - y) * k)
      }
      await p.mouse.up()
    })
    const row = await p.evaluate(args => window.compareCrane(...args), [mode, seed, [...bank], drag, mixed, balanced])
    assert.deepEqual(errors, [])
    console.log(JSON.stringify(row))
    return row
  } catch (err) {
    console.error(await p.evaluate(() => [document.querySelector('main')?.dataset.phase, document.body.innerText.slice(0, 90)]))
    throw err
  } finally { await p.close() }
}

writeFileSync(lock, owner, { flag: 'wx' })
try {
  const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined,
    args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] })
  try {
    // 서로 다른 브라우저 문맥. 각자 실제 300초, 같은 난수열과 녹음.
    const [crane, listen] = await Promise.all(['crane', 'listen'].map(mode => run(browser, mode, 408)))
    const common = Math.min(crane.words.length, listen.words.length)
    assert.deepEqual(crane.words.slice(0, common), listen.words.slice(0, common))
    assert.equal(new Set(crane.words).size, 6)
    const targets = crane.heard - crane.byRole.contrast
    console.log('5분 동안 끝까지 재생된 목표 낱말', { crane: targets, listen: listen.heard, contrast: crane.byRole.contrast })
    if (targets < listen.heard) process.exitCode = 1
  } finally { await browser.close() }
} finally { if (readFileSync(lock, 'utf8') === owner) unlinkSync(lock) }

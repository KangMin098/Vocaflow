// scripts/play-world/render-harbor.mjs
// node scripts/play-world/render-harbor.mjs <새 출력 폴더>. 설치된 Chromium과 ffmpeg, ffprobe를 사용한다.
// 개발용 이야기 한 장면. 오프라인 출력의 고정 시간 간격은 실제 기기의 성능 측정과 관계없다.
import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

if (!process.argv[2]) throw Error('Specify an unused output directory')
const out = resolve(process.argv[2])
const web = fileURLToPath(new URL('../../apps/web/', import.meta.url))
const req = createRequire(resolve(web, 'package.json'))
const { chromium } = req('@playwright/test')
const { build } = createRequire(req.resolve('tsx'))('esbuild')
const rate = 24
const audio = resolve(web, 'public/kids/media/expansion/two.wav')
const duration = Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', audio], { encoding: 'utf8' }))
if (!(duration > 0 && duration <= 1.6)) throw Error('Check the existing two recording')
const firstMove = Math.ceil(Math.max(.86, duration) * rate)
const { outputFiles } = await build({
  stdin: { resolveDir: web, contents: `
    import * as PIXI from 'pixi.js'
    import { buildCrane } from './src/components/kids/papercut/motion/crane/crane-scene'
    window.prepare = async () => {
      const app = new PIXI.Application()
      const size = { width: 1536, height: 1024 }
      await app.init({ ...size, autoStart: false, preference: 'webgl', preserveDrawingBuffer: true })
      const scene = await buildCrane({ PIXI, app, root: app.stage, size: () => ({w: size.width, h: size.height}), reduced: false })
      scene.offer(['two'])
      let done = false, time = 0
      window.start = async () => { await scene.pick(0, 1); await scene.deliver('story'); done = true }
      window.draw = dt => {
        scene.tick(dt, time += dt)
        app.render()
        return { done, data: app.canvas.toDataURL('image/jpeg', .96).split(',')[1] }
      }
    }
  ` },
  bundle: true, write: false, minify: true, define: { 'process.env.NODE_ENV': '"production"' },
})
const lock = process.env.PLAY_BROWSER_LOCK || 'D:/workspace/.play-browser.lock'
const owner = 'play-world harbor export ' + process.pid
const origin = 'http://harbor.local'
writeFileSync(lock, owner, { flag: 'wx' })
let count = 0
try {
  mkdirSync(out)
  const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined,
    args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
  const timer = setTimeout(() => void browser.close(), 18 * 60 * 1000)
  try {
    const p = await browser.newPage({ serviceWorkers: 'block' })
    await p.route('**/*', route => {
      const url = new URL(route.request().url())
      if (url.origin !== origin) return route.abort()
      if (url.pathname === '/') return route.fulfill({ contentType: 'text/html', body: '<!doctype html><body></body>' })
      if (url.pathname !== '/kids/papercut/body/body-atlas.webp' && !/^\/kids\/papercut\/crane\/harbor\/(stage|jib|parts|loads)\.webp$/.test(url.pathname)) return route.abort()
      return route.fulfill({ path: resolve(web, 'public', url.pathname.slice(1)) })
    })
    await p.goto(origin)
    await p.addScriptTag({ content: outputFiles[0].text })
    await p.evaluate(() => window.prepare())
    const save = data => writeFileSync(resolve(out, String(count++).padStart(3, '0') + '.jpg'), Buffer.from(data, 'base64'))
    const still = await p.evaluate(() => window.draw(0))
    while (count < firstMove) save(still.data)
    await p.evaluate(() => { void window.start() })
    for (;;) {
      if (count >= rate * 6) throw Error('Story exceeds six seconds')
      const image = await p.evaluate(dt => window.draw(dt), 1 / rate)
      save(image.data)
      if (image.done) break
    }
  } finally {
    clearTimeout(timer)
    await browser.close()
  }
} finally {
  if (readFileSync(lock, 'utf8') === owner) unlinkSync(lock)
}
execFileSync('ffmpeg', ['-n', '-v', 'error', '-framerate', String(rate), '-i', resolve(out, '%03d.jpg'),
  '-i', audio, '-c:v', 'libx264', '-threads', '3', '-pix_fmt', 'yuv420p', '-crf', '16', '-movflags', '+faststart',
  '-c:a', 'aac', '-b:a', '128k', resolve(out, 'TwoParcels.mp4')])
const timeline = { seq: 'two-parcels', ms: Math.round(count * 1000 / rate), firstMoveMs: Math.round(firstMove * 1000 / rate),
  lines: [{ at: 0, clip: 'word/two', ms: Math.round(duration * 1000) }] }
writeFileSync(resolve(out, 'TwoParcels.json'), JSON.stringify(timeline, null, 2) + '\n')
console.log(timeline)


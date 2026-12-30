// scripts/play-world/bake/bake.mjs
// 앱의 진짜 장면 코드를 한 장씩 굴려 영상으로 굽는다. 서버(next)도 DB 도 쓰지 않는다. 쓰는 법은 옆의 README.md
import { spawn, spawnSync } from 'node:child_process'
import { createRequire } from 'node:module'
import fs from 'node:fs'
import http from 'node:http'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.resolve(HERE, '../../..'), WEB = path.join(ROOT, 'apps/web'), E = process.env
const OUT = path.resolve(E.OUT ?? path.join(ROOT, 'docs/vocaflow-2.0/play-design-baseline')), FFMPEG = E.FFMPEG ?? 'ffmpeg', [outputWidth, outputHeight] = (E.SIZE ?? '1280x800').split('x').map(Number), TINT = 7
const args = process.argv.slice(2), films = JSON.parse(fs.readFileSync(path.join(HERE, 'films.json'), 'utf8'))
Object.assign(films, JSON.parse(fs.readFileSync(path.join(HERE,'voyage.json'),'utf8')))
const X264 = ['-c:v', 'libx264', '-threads','3','-preset', 'veryfast', '-crf', '22'], TAIL = ['-movflags', '+faststart']
const die = m => { console.error(m); process.exit(1) }
if (spawnSync(FFMPEG, ['-version']).error) die('ffmpeg 가 없다. FFMPEG=<ffmpeg 의 자리> 로 알려 준다')

if (args[0] === '--pair') { // 앞과 지금을 나란히: --pair 옛것.mp4 새것.mp4 나올이름.mp4
  const r = spawnSync(FFMPEG, ['-v', 'error', '-y', '-i', args[1], '-i', args[2], '-filter_complex', '[0:v]scale=784:-2,pad=iw+16:ih+16:8:8:0xffecd6[a];[1:v]scale=784:-2,pad=iw+16:ih+16:8:8:0xffecd6[b];[a][b]hstack=shortest=1,format=yuv420p', ...X264, ...TAIL, args[3]], { stdio: 'inherit' })
  process.exit(r.status ?? 1)
}
// 목록에 없는 것도 바로 굽는다: --one <demo> "<물음>" <장수> <이름>
const jobs = E.BATCH ? {} : args[0] === '--one' ? { [args[4] ?? 'try']: { demo: args[1], cuts: [[args[2], Number(args[3])]] } } : Object.fromEntries((args.length ? args : Object.keys(films)).map(n => [n, films[n] ?? die(`모르는 이름 ${n}\n있는 것: ${Object.keys(films).join(' ')}`)]))

if (E.BATCH) Object.assign(jobs, JSON.parse(fs.readFileSync(E.BATCH,'utf8')))
const need = createRequire(path.join(WEB, 'package.json')), { chromium } = need('@playwright/test')
const esbuild = (() => {
  if (E.ESBUILD) return need(E.ESBUILD)
  try { return need('esbuild') } catch { /* 직접 딸린 것이 아니면 pnpm 창고에서 가장 새 것을 찾는다 */ }
  const store = path.join(ROOT, 'node_modules/.pnpm'), found = fs.existsSync(store) ? fs.readdirSync(store).filter(n => /^esbuild@\d/.test(n)).sort((a, b) => a.localeCompare(b, 'en', { numeric: true })).at(-1) : null
  return found ? need(path.join(store, found, 'node_modules/esbuild')) : die('esbuild 를 찾지 못했다. pnpm install 을 하거나 ESBUILD=<폴더> 로 알려 준다')
})()

const PAGE = '<!DOCTYPE html><meta charset=utf-8><link rel=stylesheet href=demo.css><style>html,body{margin:0;height:100%;overflow:hidden}</style><div id=root></div><script type=module src=demo.js></script>'
let built = { js: '', css: '' }, last = ''
async function bundle(demo) {
  if (demo === last) return
  const empty = { name: 'server-only', setup(b) { b.onResolve({ filter: /^server-only$/ }, () => ({ path: 'server-only', namespace: 'empty' })); b.onLoad({ filter: /.*/, namespace: 'empty' }, () => ({ contents: '' })) } }
  const assets = { name: 'motion-webp', setup(b) {
    const base = path.join(WEB, 'src/components/kids/papercut/motion')
    b.onLoad({ filter: /\.webp$/ }, ({ path: file }) => {
      if (!file.startsWith(base + path.sep)) return
      const src = '/_motion/' + path.relative(base, file).split(path.sep).join('/')
      return { contents: 'export default ' + JSON.stringify({ src }) }
    })
  } }
  // 이 시연 안에서만 새 그림을 켠다. 서비스의 서버·브라우저 스위치는 바꾸지 않는다.
  const enable = "import { setNewHeroes } from './components/kids/papercut/motion/rig/layered-art'; import { setFriendBlink } from './components/kids/papercut/motion/rig/sheet-buddy'; setNewHeroes(true); setFriendBlink(true);\n"
  const r = await esbuild.build({ stdin: { contents: enable + fs.readFileSync(path.join(HERE, 'demos', `${demo}.tsx`), 'utf8'), resolveDir: path.join(WEB, 'src'), sourcefile: `${demo}.tsx`, loader: 'tsx' }, bundle: true, minify: !!E.PERF, write: false, outfile: '/demo.js', format: 'esm', jsx: 'automatic', alias: { '@': path.join(WEB, 'src') }, define: { 'process.env.NODE_ENV': '"development"', 'process.env': '{}' }, external: ['/kids/*'], loader: { '.woff2': 'dataurl' }, plugins: [empty, assets], logLevel: 'error' })
  built = { js: '', css: '' }; for (const f of r.outputFiles) built[f.path.endsWith('.css') ? 'css' : 'js'] = f.text
  last = demo
}
const TYPE = { '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.json': 'application/json', '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.woff2': 'font/woff2' }
const server = http.createServer((q, s) => {
  const p = decodeURIComponent(new URL(q.url, 'http://x').pathname), send = (t, b) => { s.writeHead(200, { 'content-type': t, 'cache-control': 'no-store' }); s.end(b) }
  if (p === '/') return send('text/html', PAGE); if (p === '/demo.js') return send('text/javascript', built.js); if (p === '/demo.css') return send('text/css', built.css)
  if (/^\/_motion\/[a-z0-9_/-]+\.webp$/.test(p)) {
    const src = path.join(WEB, 'src/components/kids/papercut/motion', p.slice(9))
    if (fs.existsSync(src)) return send('image/webp', fs.readFileSync(src))
  }
  const f = path.join(WEB, 'public', p); if (!f.startsWith(path.join(WEB, 'public') + path.sep) || !fs.existsSync(f) || !fs.statSync(f).isFile()) { s.writeHead(404); return s.end() }
  send(TYPE[path.extname(f)] ?? 'application/octet-stream', fs.readFileSync(f))
})
await new Promise(r => server.listen(0, '127.0.0.1', r)); const BASE = `http://127.0.0.1:${server.address().port}/`
const browser = await chromium.launch({ ...(E.CHROME ? { executablePath: E.CHROME } : {}), args: ['--use-angle=' + (E.ANGLE || 'swiftshader'), '--enable-gpu', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })

/** 할 일 목록을 한 장짜리로 푼다: 숫자 = 그만큼 굴림 · 글 = 부르는 코드 · drag [x,y,x2,y2,장] · tap [x,y] */
function steps(plan) {
  const out = []; for (const s of [plan].flat()) {
    if (typeof s === 'number') for (let i = 0; i < s; i++) out.push(null)
    else if (typeof s === 'string') out.push(s)
    else if (s.tap) out.push(`h.down(${s.tap})`, null, null, 'h.up()')
    else { const [x, y, a, b, n] = s.drag; out.push(`h.down(${x},${y})`, null); for (let i = 1; i <= n; i++) { let u = i / n; u = u * u * (3 - 2 * u); out.push(`h.move(${x + (a - x) * u},${y + (b - y) * u - (Math.abs(b - y) > 1 ? 60 : 0) * Math.sin(Math.PI * u)})`, null) } out.push('h.up()') }
  } return out
}
/** 보기와 보기 사이는 0.25초 크림빛으로 잇는다 */
const cream = (i, n, first, end) => Math.max(first ? 0 : 1 - i / TINT, end ? 0 : 1 - (n - 1 - i) / TINT, 0)

if (E.PERF) {
  const { measure } = await import('./perf.mjs')
  fs.mkdirSync(OUT,{recursive:true})
  try { await measure(browser,BASE,OUT,bundle,E.PERF === 'reduced') }
  finally { await browser.close(); server.close() }
} else for (const [name, { demo, cuts, head, tail, viewport }] of Object.entries(jobs)) {
  // 탭과 드래그를 기록한 장면은 입력을 녹화한 화면 좌표를 지킨다.
  const [W, H] = viewport ?? [outputWidth, outputHeight]
  await bundle(demo); fs.mkdirSync(path.dirname(path.join(OUT, name)), { recursive: true })
  console.log('start', name); const to = path.join(OUT, `${name}.mp4`), tmp = path.join(OUT, `${name}.tmp.mp4`), enc = spawn(FFMPEG, ['-v', 'error', '-y', '-f', 'image2pipe', '-c:v', 'mjpeg', '-r', '30', '-i', '-', '-vf', 'scale=out_range=tv:out_color_matrix=bt709,format=yuv420p', ...X264, ...TAIL, tmp], { stdio: ['pipe', 'inherit', 'inherit'] })
  const ended = new Promise(r => enc.on('close', r)), write = b => new Promise(r => (enc.stdin.write(b) ? r() : enc.stdin.once('drain', r)))
  let previous
  const lastImage = b => b.subarray(b.lastIndexOf(Buffer.from([255,216,255])))
  if (head) { // 앞에 붙일 영상의 끝을 1.25배 느리게
    const src = path.join(path.resolve(E.CODEX_OUT ?? path.join(ROOT, '../../play-codex-out')), head.file); if (!fs.existsSync(src)) die(`${src} 가 없다. CODEX_OUT=<play-codex-out 의 자리>`)
    const n = Math.round(head.sec * 30), r = spawnSync(FFMPEG, ['-v', 'error', '-sseof', String(-head.sec * 0.8), '-i', src, '-vf', `setpts=1.25*(PTS-STARTPTS),fps=30,scale=${W}:${H}${head.seamless ? '' : `,fade=t=out:st=${head.sec - TINT / 30}:d=${TINT / 30}:color=0xffecd6`}`, '-frames:v', String(n), '-f', 'image2pipe', '-c:v', 'mjpeg', '-q:v', '2', '-'], { maxBuffer: 1 << 29 }); if (r.status) die(src); await write(r.stdout); if (head.seamless) previous = lastImage(r.stdout)
  }
  const events = []
  let offset = head?.sec ?? 0
  for (const [c, [query, plan]] of cuts.entries()) {
    const page = await browser.newPage({ viewport: { width: W, height: H } }), first = c === 0 && (!head || head.seamless), end = c === cuts.length - 1; page.on('pageerror', e => console.error(name, query, e.message))
    if (demo === 'stage') { // 화면째 찍는 길(글 카드도 함께): 시계를 붙들고 1/30초씩 민다
      await page.clock.install({ time: 0 }); await page.clock.pauseAt(4000); await page.goto(`${BASE}?${query}`)
      const n = plan; let i = 0
      for (let tries = 0; i < n && tries < n + 600; tries++) {
        await page.clock.runFor(Math.round((tries + 1) * 1000 / 30) - Math.round(tries * 1000 / 30)); let shot = await page.screenshot({ type: 'jpeg', quality: 92 })
        if (i === 0 && shot.length < 90000) { await new Promise(r => setTimeout(r, 40)); continue } // 그림이 아직 오는 중
        const k = cream(i, n, first, end); if (k > 0) { await page.evaluate(v => { let d = document.getElementById('zz-cream'); if (!d) { d = document.createElement('div'); d.id = 'zz-cream'; d.style.cssText = 'position:fixed;inset:0;z-index:99999;background:#ffecd6;pointer-events:none'; document.body.append(d) } d.style.opacity = String(v) }, k); shot = await page.screenshot({ type: 'jpeg', quality: 92 }); await page.evaluate(() => { document.getElementById('zz-cream').style.opacity = '0' }) }
        await write(shot); i++
      }
      if (i !== n) die(name + ' ' + query + ': ' + i + '/' + n)
    } else {
      await page.goto(`${BASE}?${query}`); await page.waitForFunction('window.ready||window.err', null, { timeout: 120_000 }); const err = await page.evaluate('window.err'); if (err) die(`${name} ${query}\n${err}`)
      if (previous && c === 0) await page.evaluate(async src => {
        const image = new Image()
        image.src = src
        await image.decode()
        window.bridge = image
      }, 'data:image/jpeg;base64,'+previous.toString('base64'))
      const list = steps(plan), n = list.filter(s => s === null).length; let i = 0
      for (let pos=0;pos<list.length;pos++) {
        const s=list[pos]
        if (s !== null) { await page.evaluate(s); continue }
        const count = E.TWOS && list[pos+1] === null && i>8 && i<n-9 ? 2 : 1
        const url = await page.evaluate(async ([k, bridge,step]) => { await window.go(step / 30); const v = window.app.canvas; if (!k && !bridge) return v.toDataURL('image/jpeg', 0.92); const c = document.createElement('canvas'); c.width = v.width; c.height = v.height; const g = c.getContext('2d'); g.drawImage(v, 0, 0); if (bridge) { g.globalAlpha = bridge; g.drawImage(window.bridge,0,0) } g.globalAlpha = k; g.fillStyle = '#ffecd6'; g.fillRect(0, 0, c.width, c.height); return c.toDataURL('image/jpeg', 0.92) }, [n === 1 ? 0 : cream(i, n, first, end), head?.seamless && c === 0 ? Math.max(0,(8-i)/9) : 0,count]); i+=count; pos+=count-1
        const image = Buffer.from(url.split(',')[1], 'base64'); await write(image); if(count===2) await write(image); if (tail && i === n) previous = image
      }
      const sound = await page.evaluate(()=>window.events??[])
      for (const e of sound) events.push({...e,at:e.at+offset})
      offset+=n/30
    }
    await page.close()
  }
  for (const file of tail ?? []) {
    const src = file.startsWith('@out/') ? path.join(OUT,file.slice(5)) : path.join(path.resolve(E.CODEX_OUT ?? path.join(ROOT, '../../play-codex-out')), file)
    if (!fs.existsSync(src)) die(src + ' 가 없다')
    const film = spawn(FFMPEG, ['-v','error','-i',src,'-framerate','30','-f','image2pipe','-c:v','mjpeg','-i','pipe:0','-an','-filter_complex',
      '[0:v]fps=30,scale='+W+':'+H+',format=yuv420p[a];[1:v]format=yuv420p,tpad=stop_mode=clone:stop_duration=90[b];[a][b]blend=all_expr=if(lt(N\\,16)\\,A*N/16+B*(1-N/16)\\,A):shortest=1',
      '-f','image2pipe','-c:v','mjpeg','-q:v','2','-'], {stdio:['pipe','pipe','inherit']})
    film.stdin.end(previous)
    const done = new Promise(resolve => film.once('close',resolve))
    let recent = Buffer.alloc(0)
    for await (const chunk of film.stdout) { await write(chunk); recent = Buffer.concat([recent,chunk]).subarray(-1048576) }
    previous = lastImage(recent)
    if (await done) die(file + ' 연결 실패')
  }
  enc.stdin.end(); if (await ended) die(`${name} 굽기 실패`)
  fs.renameSync(tmp, to)
  if (events.length) fs.writeFileSync(to+'.events.json',JSON.stringify(events,null,2))
  // 눈으로 볼 모음 한 장: SHEET=1 이면 1초에 한 장씩 여섯 줄
  if (E.SHEET) spawnSync(FFMPEG, ['-v', 'error', '-y', '-i', to, '-vf', `fps=${E.SHEET},scale=360:-2,tile=6x8`, '-frames:v', '1', path.join(OUT, `${name}.sheet.jpg`)])
  console.log(name, Math.round(fs.statSync(to).size / 1024), 'KB')
}
if (!E.PERF) { await browser.close(); server.close() }

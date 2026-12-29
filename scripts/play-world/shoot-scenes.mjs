// scripts/play-world/shoot-scenes.mjs
// 뜻 장면을 하나씩 띄워 연속 그림과 한 장짜리 모음(sheet)을 만든다. 만든 장면을 눈으로 보고, 다른 모델에게 뜻을 물을 때 쓴다. 아이 기록 · DB 를 건드리지 않는다.
// 1) next dev 를 띄운다   2) BASE=http://127.0.0.1:3000 OUT=<그림 둘 폴더> node scripts/play-world/shoot-scenes.mjs <단추 이름> …   예: "소리 drum" "입기 cap" "동물 bee"
//    단추 이름 = /dev/play-machine 아래 단추의 글자 그대로. NOWORD=1 낱말 카드를 가린다(뜻 묻기) · REDUCED=1 움직임 줄이기 · SIZE=1024x768 · FRAMES=6 · EVERY=750(ms) · CHROME=<크롬 자리>
// Playwright 를 쓰므로 이 PC 에서는 D:/workspace/.play-browser.lock 규칙을 지킨다(20분).
import { chromium } from 'playwright'
import fs from 'node:fs'
import path from 'node:path'
const E = process.env, labels = process.argv.slice(2), OUT = path.resolve(E.OUT ?? 'scene-shots'), [w, h] = (E.SIZE ?? '1024x768').split('x').map(Number), N = +(E.FRAMES ?? 6), EVERY = +(E.EVERY ?? 750)
if (!labels.length) { console.error('단추 이름을 하나 이상 적는다'); process.exit(1) }
fs.mkdirSync(OUT, { recursive: true })
const b = await chromium.launch({ ...(E.CHROME ? { executablePath: E.CHROME } : {}), args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] })
const rows = []
for (const label of labels) {
  const p = await b.newPage({ viewport: { width: w, height: h } }), errs = []; p.on('pageerror', e => errs.push(e.message))
  await p.goto(`${E.BASE ?? 'http://127.0.0.1:3000'}/dev/play-machine${E.REDUCED ? '?reduced' : ''}`, { timeout: 180_000 }); await p.waitForTimeout(2500)
  // 단추 줄은 화면을 가리므로 감춘다(누르기는 코드로 한다)
  await p.addStyleTag({ content: `nav{display:none!important}${E.NOWORD ? '.gb-word{visibility:hidden!important}' : ''}` })
  const ok = await p.evaluate(t => { const e = [...document.querySelectorAll('nav button')].find(x => x.textContent === t); if (!e || e.disabled) return false; e.click(); return true }, label)
  if (!ok) { console.log(label, '단추 없음'); await p.close(); continue }
  await p.waitForTimeout(600); await p.waitForFunction(() => [...document.querySelectorAll('nav button')].every(x => !x.disabled), null, { timeout: 20_000 })
  const shots = [], T = Date.now(), name = label.replace(/[^\p{L}\p{N}]+/gu, '-')
  for (let i = 0; i < N; i++) { await p.waitForTimeout(Math.max(0, EVERY * i - (Date.now() - T))); const f = `${name}-${i}.jpg`; await p.screenshot({ path: path.join(OUT, f), type: 'jpeg', quality: 85 }); shots.push(f) }
  rows.push(shots); console.log(label, '찍음', errs.length ? errs : '오류 0'); await p.close()
}
if (rows.length) {
  const p = await b.newPage({ viewport: { width: 330 * N, height: 200 } }), img = f => `<img width=326 src="data:image/jpeg;base64,${fs.readFileSync(path.join(OUT, f)).toString('base64')}">`
  await p.setContent(`<body style="margin:0;background:#fff;font:700 26px sans-serif">${rows.map((r, i) => `<div style="position:relative;display:flex;gap:4px;margin-bottom:4px"><span style="position:absolute;left:6px;top:2px">${i + 1}</span>${r.map(img).join('')}</div>`).join('')}</body>`)
  await p.screenshot({ path: path.join(OUT, 'sheet.jpg'), type: 'jpeg', quality: 88, fullPage: true }); console.log('모음', path.join(OUT, 'sheet.jpg'), '— 줄 번호 = 적은 차례')
}
await b.close()

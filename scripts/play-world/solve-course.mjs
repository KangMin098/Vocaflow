// scripts/play-world/solve-course.mjs
// 진짜 코스 화면(/dev/play-day)을 처음부터 바르게 풀어, 계획된 뜻 장면이 정말 떴는지 적는다. 아이 기록 · DB 를 건드리지 않는다(개발 화면은 가짜 저장이다).
// 1) 코스와 계획 뽑기: export-courses.ts 의 머리글대로 → courses.json
// 2) next dev 를 띄운 뒤: COURSES=courses.json BASE=http://127.0.0.1:3000 SHOTS=<그림 둘 폴더> node solve-course.mjs <이름> <유닛/날> …   예: numbers/3 my-family/1
// 여러 개를 나란히 돌리면 그림이 2초 안에 준비되지 않아 장면을 건너뛰는 날이 있다(앱의 규칙). 빠진 날은 하나씩 다시 돌린다.
// Playwright 를 쓰므로 이 PC 에서는 D:/workspace/.play-browser.lock 규칙을 지킨다. 크롬 자리는 CHROME 으로 바꾼다.
import { chromium } from 'playwright'
import fs from 'fs'
const C = JSON.parse(fs.readFileSync(process.env.COURSES ?? 'courses.json','utf8')), [,,TAG,...keys] = process.argv, SHOTS = process.env.SHOTS ?? '.', BASE = process.env.BASE ?? 'http://127.0.0.1:3000', OUT = `${SHOTS}/solve-${TAG}.jsonl`
const b = await chromium.launch({ ...(process.env.CHROME ? { executablePath: process.env.CHROME } : {}), args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--autoplay-policy=no-user-gesture-required'] })
const click = (p, sel, label) => p.evaluate(([sel, label]) => { const e = [...document.querySelectorAll(sel)].find(b => !b.disabled && (label === null || (b.getAttribute('aria-label') ?? '') === label)); if (!e) return false; e.click(); return true }, [sel, label])
async function act(p, a, st) {
  const S = 'main.kids-course button', want = w => click(p, S, w)
  switch (a.kind) {
    case 'picture-card': case 'chant': for (const w of a.words) { await want(`${w.ko} 듣기`); await p.waitForTimeout(150) } return
    case 'listen': case 'listen-find': case 'word-find': case 'read-pick': case 'rhyme-match': case 'odd-one-out': case 'sentence-blank': { const ans = a.kind === 'rhyme-match' || a.kind === 'odd-one-out' ? a.choices.find(c => c.word === a.answer) : a.target; if (!(await want(ans.ko))) await want(`${ans.ko} 그림`); return }
    case 'picture-match': case 'word-bingo': case 'listen-order': for (const w of a.sequence) { await want(w.ko); await p.waitForTimeout(220) } return
    case 'listen-color': await want(`${a.palette.find(x => x.id === a.answer)?.ko} 물감`); return
    case 'sound-compare': await want(a.pair[0].word === a.pair[1].word ? '같은 소리' : '다른 소리'); return
    case 'listen-move': { const from = await p.$(`.play-delivery-parcel[aria-label="${a.target.ko}"]`), to = await p.$('.play-delivery-boat'); if (!from || !to) return; await from.scrollIntoViewIfNeeded(); const f = await from.boundingBox(), t = await to.boundingBox(); await p.mouse.move(f.x+f.width/2, f.y+f.height/2); await p.mouse.down(); await p.mouse.move(f.x+f.width/2+30, f.y+f.height/2+10, {steps:3}); await p.mouse.move(t.x+t.width/2, t.y+t.height/2, {steps:6}); await p.mouse.up(); return }
    case 'trace': { const r = await p.$('.kids-trace-pad'); if (!r) return; const f = await r.boundingBox(); await p.mouse.move(f.x+f.width*.4, f.y+f.height*.3); await p.mouse.down(); await p.mouse.move(f.x+f.width*.6, f.y+f.height*.7, {steps:6}); await p.mouse.up(); return }
    case 'letter-tiles': case 'write-picture': for (const l of a.target.word) { await want(`글자 ${l}`); await p.waitForTimeout(250) } return
    case 'read-match': for (const w of a.words) { await want(`${w.ko} 그림`); await p.waitForTimeout(350) } return
    case 'repeat': return // 다음 단추가 처음부터 있다
    default: // 글자 고르기: 이름에 정답 글자가 든 단추
      if (a.answer) await p.evaluate(ans => { const e = [...document.querySelectorAll('main.kids-course button.kids-answer, main.kids-course button.pc-standee')].find(b => !b.disabled && ((b.getAttribute('aria-label') ?? '') + ' ' + b.textContent).split(/[^A-Za-z]+/).includes(ans)); e?.click() }, a.answer)
  }
}
for (const key of keys) {
  const [unit, day] = key.split('/'), c = C[key], last = Math.max(...c.plan.map(x => x.i)), errs = [], seen = [], p = await b.newPage({ viewport: { width: 1180, height: 820 } })
  // SLOW=6 이면 느린 기기를 흉내 낸다(중앙 처리 장치만 여섯 배 느리게 — 실제 패드를 잰 것이 아니다)
  if (process.env.SLOW) await (await p.context().newCDPSession(p)).send('Emulation.setCPUThrottlingRate', { rate: +process.env.SLOW })
  if (process.env.NET) { const n = await p.context().newCDPSession(p); await n.send('Network.enable'); await n.send('Network.emulateNetworkConditions', { offline: false, latency: 120, downloadThroughput: +process.env.NET * 125000, uploadThroughput: 125000 }) } // NET=6 이면 초당 6메가비트
  p.on('pageerror', e => errs.push(e.message.slice(0,160)))
  let idx = 0, tries = 0, stuck = ''; const T = Date.now()
  try {
    await p.goto(`${BASE}/dev/play-day?unit=${unit}&day=${day}`, { waitUntil:'load', timeout:120000 }); await p.waitForSelector('main.kids-course', { timeout:60000 }); await p.waitForTimeout(1500)
    while (idx <= last && Date.now() - T < 520000) {
      const kind = await p.evaluate(() => document.querySelector('main.kids-course')?.getAttribute('data-scene'))
      await p.evaluate(() => document.querySelector('button[aria-label="Skip Pip\'s demo"]')?.click())
      if (await p.evaluate(() => { const e = document.querySelector('button[aria-label="안내 듣고 활동 시작"]'); if (!e || e.disabled) return false; e.click(); return true })) { await p.waitForTimeout(900); if (++tries > 60) { stuck = '시작 단추'; break } continue }
      if (kind !== c.activities[idx].kind) { await p.waitForTimeout(300); if (++tries > 60) { stuck = `${idx} ${c.activities[idx].kind} ≠ ${kind}`; break } continue }
      if (process.env.PACE && await p.evaluate(() => { const e = document.querySelector('main.kids-course .kids-next'); return !!e && !e.disabled })) await p.waitForTimeout(+process.env.PACE) // 아이는 도구처럼 곧바로 넘기지 않는다
      const next = await p.evaluate(() => { const e = document.querySelector('main.kids-course .kids-next'); if (!e || e.disabled) return false; e.click(); return true })
      if (!next) { await act(p, c.activities[idx], tries); await p.waitForTimeout(700); if (++tries > 25) { stuck = `${idx} ${c.activities[idx].kind} 풀지 못함`; break } continue }
      // 넘어가는 동안: 뜻 장면이 떴는가
      tries = 0; const t0 = Date.now(); let word = null, first = 0, n = 0
      while (Date.now() - t0 < 16000) {
        const s = await p.evaluate(() => { const e = document.querySelector('[data-word-scene]'), g = document.querySelector('[data-gears]'), nx = document.querySelector('main.kids-course .kids-next'); return { w: e?.getAttribute('data-word') ?? null, sc: e?.getAttribute('data-word-scene') ?? null, ready: e?.hasAttribute('data-ready') ?? false, gear: g ? getComputedStyle(g).visibility === 'visible' : false, next: !!nx } })
        if (s.w && s.ready) { if (!word) { word = `${s.sc}:${s.w}`; first = Date.now() - t0 } if (!s.gear) { await p.screenshot({ path:`${SHOTS}/${s.sc}-${s.w}.jpg`, type:'jpeg', quality:80 }); n++ } }
        else if (!s.w && !s.next && !s.gear && Date.now() - t0 > 900) break
        await p.waitForTimeout(350)
      }
      const plan = c.plan.find(x => x.i === idx); seen.push({ i: idx, kind, plan: plan ? `${plan.scene}:${plan.word}` : null, got: word, ms: first, shots: n }); idx++
    }
  } catch (e) { errs.push('X ' + e.message.slice(0,160)) }
  const bad = seen.filter(s => s.plan !== s.got); fs.appendFileSync(OUT, JSON.stringify({ key, sec: Math.round((Date.now()-T)/1000), done: idx > last, stuck, errs, bad, seen }) + '\n')
  console.log(key, Math.round((Date.now()-T)/1000)+'s', idx > last ? 'OK' : 'STUCK ' + stuck, 'plan', c.plan.map(x => x.word).join(','), 'bad', JSON.stringify(bad), errs.length ? errs : '')
  await p.close()
}
await b.close()

// scripts/play-world/solve-course.mjs
// 진짜 코스 화면(/dev/play-day)을 처음부터 바르게 풀어, 계획된 뜻 장면이 정말 떴는지 적는다. 아이 기록 · DB 를 건드리지 않는다(개발 화면은 가짜 저장이다).
// 1) 코스와 계획 뽑기: export-courses.ts 의 머리글대로 → courses.json
// 2) next dev 를 띄운 뒤: COURSES=courses.json BASE=http://127.0.0.1:3000 SHOTS=<그림 둘 폴더> node solve-course.mjs <이름> <유닛/날> …   예: numbers/3 my-family/1
// 여러 개를 나란히 돌리면 그림이 2초 안에 준비되지 않아 장면을 건너뛰는 날이 있다(앱의 규칙). 빠진 날은 하나씩 다시 돌린다.
// Playwright 를 쓰므로 이 PC 에서는 D:/workspace/.play-browser.lock 규칙을 지킨다. 크롬 자리는 CHROME 으로 바꾼다.
import { createRequire } from 'node:module'
const { chromium } = createRequire(new URL('../../apps/web/package.json', import.meta.url))('@playwright/test')
import fs from 'fs'
const C = JSON.parse(fs.readFileSync(process.env.COURSES ?? 'courses.json','utf8')), [,,TAG,...keys] = process.argv, SHOTS = process.env.SHOTS ?? '.', BASE = process.env.BASE ?? 'http://127.0.0.1:3000', OUT = `${SHOTS}/solve-${TAG}.jsonl`
const b = await chromium.launch({ ...(process.env.CHROME ? { executablePath: process.env.CHROME } : {}), args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--autoplay-policy=no-user-gesture-required'] })
const click = (p, sel, label) => p.evaluate(([sel, label]) => { const e = [...document.querySelectorAll(sel)].find(b => !b.disabled && (label === null || (b.getAttribute('aria-label') ?? '') === label)); if (!e) return false; e.click(); return true }, [sel, label])
async function act(p, a, st) {
  const S = 'main.kids-course button', want = w => click(p, S, w)
  switch (a.kind) {
    case 'picture-card': case 'chant': for (const w of a.words) { await want(`${w.ko} 듣기`); await p.waitForTimeout(150) } return
    case 'listen': case 'listen-find': case 'word-find': case 'read-pick': case 'rhyme-match': case 'odd-one-out': case 'sentence-blank': { const ans = a.kind === 'rhyme-match' || a.kind === 'odd-one-out' ? a.choices.find(c => c.word === a.answer) : a.target; if (!(await want(ans.ko)) && !(await want(`${ans.ko} 그림`))) await want(ans.word); return } // 섬 3: 그림 없는 낱말은 글자만 보인다
    case 'word-sort': for (const id of a.answer) { await want(`${a.groups.find(g => g.id === id)?.ko} 바구니`); await p.waitForTimeout(250) } return
    case 'picture-match': case 'word-bingo': case 'listen-order': for (const w of a.sequence) { await want(w.ko); await p.waitForTimeout(220) } return
    case 'listen-color': await want(`${a.palette.find(x => x.id === a.answer)?.ko} 물감`); return
    case 'sound-compare': await want(a.pair[0].word === a.pair[1].word ? '같은 소리' : '다른 소리'); return
    case 'listen-move': { const from = await p.$(`.play-delivery-parcel[aria-label="${a.target.ko}"]`), to = await p.$('.play-delivery-boat'); if (!from || !to) return; await from.scrollIntoViewIfNeeded(); const f = await from.boundingBox(), t = await to.boundingBox(); await p.mouse.move(f.x+f.width/2, f.y+f.height/2); await p.mouse.down(); await p.mouse.move(f.x+f.width/2+30, f.y+f.height/2+10, {steps:3}); await p.mouse.move(t.x+t.width/2, t.y+t.height/2, {steps:6}); await p.mouse.up(); return }
    case 'trace': { const r = await p.$('.kids-trace-pad'); if (!r) return; const f = await r.boundingBox(); await p.mouse.move(f.x+f.width*.4, f.y+f.height*.3); await p.mouse.down(); await p.mouse.move(f.x+f.width*.6, f.y+f.height*.7, {steps:6}); await p.mouse.up(); return }
    case 'letter-tiles': case 'write-picture': for (const l of a.target.word) { await want(`글자 ${l}`); await p.waitForTimeout(250) } return
    case 'read-match': for (const w of a.words) { await want(`${w.ko} 그림`); await p.waitForTimeout(350) } return
    case 'sentence-build': case 'scene-order': { const many = a.kind === 'sentence-build' ? a.pieces : a.scenes; for (let i = 0; i < many.length; i++) { await p.evaluate(at => { const e = document.querySelectorAll('main.kids-course .kids-choices button.kids-answer')[at]; e?.click() }, a.shown.indexOf(i)); await p.waitForTimeout(300) } return }
    case 'sentence-picture': { const alt = a.choices.find(c => c.image === a.answer)?.imageAlt; if (!(await want(alt))) await p.evaluate(at => document.querySelectorAll('main.kids-course button.kids-answer')[at]?.click(), a.choices.findIndex(c => c.image === a.answer)); return }
    case 'say-frame': if (!a.retell) { await want(`${a.choices[0].ko} 그림 고르기`); await p.waitForTimeout(250) } await want('소리 내어 말했어요'); return // 마이크 없이 「말했어요」로 지나간다
    case 'write-frame': { const words = a.allowed[0].split(' '), used = new Set(); for (const w of words) { const at = a.shown.findIndex(i => !used.has(i) && a.pieces[i] === w); used.add(a.shown[at]); await p.evaluate(n => document.querySelectorAll('main.kids-course .kids-build-pieces button')[n]?.click(), at); await p.waitForTimeout(250) } return }
    case 'repeat': return // 다음 단추가 처음부터 있다
    default: // 글자 고르기: 이름에 정답 글자가 든 단추
      if (a.answer) await p.evaluate(ans => { const e = [...document.querySelectorAll('main.kids-course button.kids-answer, main.kids-course button.pc-standee')].find(b => !b.disabled && ((b.getAttribute('aria-label') ?? '') + ' ' + b.textContent).split(/[^A-Za-z]+/).includes(ans)); e?.click() }, a.answer)
  }
}
for (const key of keys) {
  const [unit, day] = key.split('/'), c = C[key], last = c.activities.length - 1, errs = [], seen = [], p = await b.newPage({ viewport: { width: 1180, height: 820 } })
  // SLOW=6 이면 느린 기기를 흉내 낸다(중앙 처리 장치만 여섯 배 느리게 — 실제 패드를 잰 것이 아니다)
  if (process.env.SLOW) await (await p.context().newCDPSession(p)).send('Emulation.setCPUThrottlingRate', { rate: +process.env.SLOW })
  if (process.env.NET) { const n = await p.context().newCDPSession(p); await n.send('Network.enable'); await n.send('Network.emulateNetworkConditions', { offline: false, latency: 120, downloadThroughput: +process.env.NET * 125000, uploadThroughput: 125000 }) } // NET=6 이면 초당 6메가비트
  // 개발 코스의 통계는 저장하지 않고, 장면이 빠진 까닭만 남긴다.
  const outcomes = []
  await p.route('**/api/analytics/event', route => {
    const data = route.request().postData() ?? ''
    outcomes.push(...(data.match(/\bscene_(?:shown|late|art|wrong|story)\b/g) ?? []))
    return route.fulfill({ status: 204 })
  })
  if (process.env.GAME) { const quiet = Buffer.concat([Buffer.from('524946462408000057415645666d74201000000001000100401f0000803e0000020010006461746100080000', 'hex'), Buffer.alloc(2048)]); await p.route(/\.(wav|mp3|m4a)(\?|$)/, r => r.fulfill({ status: 200, contentType: 'audio/wav', body: r.request().method() === 'HEAD' ? '' : quiet })) }
  if (process.env.GAME) await p.route(/\/scenes\/.*\.webp/, r => r.fulfill({ status: 200, contentType: 'image/webp', path: 'apps/web/public/kids/media/word-island/contrast/dog-runs-back.webp' })) // stand-in: 아직 없는 장면 그림
  p.on('pageerror', e => errs.push(e.message.slice(0,160)))
  let idx = process.env.RESUME ? Math.max(0, c.activities.findIndex(a => a.kind === 'book')) : 0, tries = 0, done = false, stuck = ''; const T = Date.now()
  try {
    await p.goto(`${BASE}/dev/play-day?unit=${unit}&day=${day}${process.env.RESUME ? '&resume=book' : ''}`, { waitUntil:'load', timeout:120000 }); await p.waitForSelector('main.kids-course', { timeout:60000 }); if (process.env.CSS) await p.addStyleTag({ content: process.env.CSS }) // 고칠 모양을 미리 대 본다
   
    if (process.env.VOYAGE && day === '1') { await p.locator('[data-arrival][data-phase="on"]').waitFor({ timeout: 8000 }); outcomes.push('arrive'); await p.waitForTimeout(3700); await p.screenshot({ path: `${SHOTS}/${unit}-arrive.jpg`, type: 'jpeg', quality: 82 }); await p.locator('[data-arrival]').waitFor({ state: 'detached', timeout: 12000 }); if (process.env.ARRIVE_ONLY) { console.log(key, 'OK', outcomes.join(',')); await p.close(); continue } } await p.waitForTimeout(1500)
    while (idx <= last && Date.now() - T < 520000) {
      const kind = await p.evaluate(() => document.querySelector('main.kids-course')?.getAttribute('data-scene'))
      await p.evaluate(() => document.querySelector('button[aria-label="Skip Pip\'s demo"]')?.click())
      if (await p.evaluate(() => { const e = document.querySelector('button[aria-label="안내 듣고 활동 시작"]'); if (!e || e.disabled) return false; e.click(); return true })) { await p.waitForTimeout(900); if (++tries > 60) { stuck = '시작 단추'; break } continue }
      if (kind !== c.activities[idx].kind) { await p.waitForTimeout(300); if (++tries > 60) { stuck = `${idx} ${c.activities[idx].kind} ≠ ${kind}`; break } continue }
      // 책의 '다음'은 마지막 쪽을 제외하면 활동이 아니라 쪽을 넘긴다.
      if (kind === 'book') {
        const book = 'main.kids-course .pb-page, main.kids-course .kids-book-picture'
        const page = await p.locator(book).first().getAttribute('data-page', { timeout: 8000 })
        if (page === null) throw new Error('책 쪽 번호 없음')
        if (Number(page) < c.activities[idx].pages.length - 1) {
          if (!(await click(p, 'main.kids-course .kids-next', null))) throw new Error('책 넘기기 불가')
          await p.waitForFunction(([sel, previous]) => document.querySelector(sel)?.getAttribute('data-page') === String(Number(previous) + 1), [book, page], { timeout: 8000 })
          continue
        }
      }
      // 다시 말하기의 '다음'은 마지막 장면을 빼면 장면을 넘긴다. 장면마다 그림이 실제로 떴는지도 적는다.
      if (kind === 'say-frame' && c.activities[idx].retell) {
        const at = await p.evaluate(() => +(document.querySelector('.kids-say-retell')?.getAttribute('data-scene') ?? -1)), pic = await p.evaluate(() => { const e = document.querySelector('.kids-say-retell .kids-picture img'); return e ? e.complete && e.naturalWidth > 0 : null })
        if (pic === false) errs.push(`장면 그림 없음 ${idx}-${at}`)
        const low = await p.evaluate(() => { const e = document.querySelector('.kids-say-retell .kids-tools button'); return e ? Math.round(e.getBoundingClientRect().bottom - innerHeight) : 0 }); if (low > 0) errs.push(`단추가 화면 아래로 ${low}px ${idx}-${at}`)
        await p.screenshot({ path: `${SHOTS}/${unit}-${day}-say-${at}.jpg`, type: 'jpeg', quality: 80 })
        if (at >= 0 && at < c.activities[idx].retell.length - 1) { await act(p, c.activities[idx]); await p.waitForTimeout(400); if (!(await click(p, 'main.kids-course .kids-next', '다음 장면'))) { if (++tries > 25) { stuck = `${idx} 다시 말하기 ${at}번째`; break } } await p.waitForTimeout(400); continue }
      }
      if (kind === 'write-frame') await p.screenshot({ path: `${SHOTS}/${unit}-${day}-write.jpg`, type: 'jpeg', quality: 80 })
      if (process.env.PACE && await p.evaluate(() => { const e = document.querySelector('main.kids-course .kids-next'); return !!e && !e.disabled })) await p.waitForTimeout(+process.env.PACE) // 아이는 도구처럼 곧바로 넘기지 않는다
      const next = await p.evaluate(() => { const e = document.querySelector('main.kids-course .kids-next'); if (!e || e.disabled) return false; e.click(); return true })
      if (!next) { await act(p, c.activities[idx], tries); await p.waitForTimeout(700); if (++tries > 25) { stuck = `${idx} ${c.activities[idx].kind} 풀지 못함`; break } continue }
      // 넘어가는 동안: 뜻 장면이 떴는가
      tries = 0; const t0 = Date.now(); let word = null, first = 0, n = 0
      while (Date.now() - t0 < 16000) {
        const s = await p.evaluate(() => { const e = document.querySelector('[data-word-scene]'), g = document.querySelector('[data-turn], [data-gears]'), nx = document.querySelector('main.kids-course .kids-next'); return { w: e?.getAttribute('data-word') ?? null, sc: e?.getAttribute('data-word-scene') ?? null, ready: e?.hasAttribute('data-ready') ?? false, gear: g ? getComputedStyle(g).visibility === 'visible' : false, next: !!nx } })
        if (s.w && s.ready) { if (!word) { word = `${s.sc}:${s.w}`; first = Date.now() - t0 } if (!s.gear) { await p.screenshot({ path:`${SHOTS}/${s.sc}-${s.w}.jpg`, type:'jpeg', quality:80 }); n++ } }
        else if (!s.w && !s.next && !s.gear && Date.now() - t0 > 900) break
        await p.waitForTimeout(350)
      }
      const plan = c.plan.find(x => x.i === idx); seen.push({ i: idx, kind, plan: plan ? `${plan.scene}:${plan.word}` : null, got: word, ms: first, shots: n }); idx++
    }
    // 마지막 뜻 장면 뒤의 활동과 장면이 없는 날도 실제 마침 화면까지 확인한다.
    if (idx > last && last >= 0) {
      if (process.env.VOYAGE) for (const t = Date.now(); Date.now() - t < 40000;) {
        const now = await p.evaluate(() => { const e = document.querySelector('[data-unit-end]'); if (!e) return document.querySelector('[data-papercut-screen="complete"], main.kids-complete') ? 'complete' : null; const v = e.querySelector('[data-passage][data-on]'), m = e.querySelector('[data-moment^="symbol"]'); return m && !e.querySelector('[aria-hidden="true"] [data-moment^="symbol"]') ? m.getAttribute('data-moment') : v ? `passage-${v.getAttribute('data-passage')}` : null })
        if (now && outcomes.at(-1) !== now) { outcomes.push(now); if (now !== 'complete') { await p.waitForTimeout(now.startsWith('passage') ? 4100 : 2600); await p.screenshot({ path: `${SHOTS}/${unit}-${now}.jpg`, type: 'jpeg', quality: 82 }) } }
        if (now === 'complete') break
        await p.waitForTimeout(200)
      }
      await p.locator('[data-papercut-screen="complete"], main.kids-complete').first().waitFor({ state: 'visible', timeout: 30_000 })
      done = true
      // VOYAGE=1: 마침 화면 앞의 큰 순간(상징물 · 떠남 · 열린 바다)을 차례대로 적고 한 장씩 남긴다
      // GAME=1 이면 마침 화면의 놀이 단추를 눌러 첫 화면까지 본다(아직 없는 녹음은 소리 없는 답으로 대신한다)
      if (process.env.GAME) { const g = p.locator('[data-course-game]').first(); await g.waitFor({ state: 'visible', timeout: 20_000 }); await p.screenshot({ path: `${SHOTS}/finish-${unit}-${day}.jpg`, type: 'jpeg', quality: 80 }); await g.click(); await p.waitForTimeout(2500); await p.screenshot({ path: `${SHOTS}/game-${unit}-${day}.jpg`, type: 'jpeg', quality: 80 }); outcomes.push('game_open') }
    } else if (!stuck) stuck = last < 0 ? '빈 코스' : '시간 초과'
  } catch (e) { stuck = '실행 오류'; errs.push('X ' + e.message.slice(0,160)) }
  const bad = seen.filter(s => s.plan !== s.got); fs.appendFileSync(OUT, JSON.stringify({ key, sec: Math.round((Date.now()-T)/1000), done, stuck, errs, bad, outcomes, seen }) + '\n')
  const passed = done && !bad.length && !errs.length
  if (!passed) process.exitCode = 1
  console.log(key, Math.round((Date.now()-T)/1000)+'s', passed ? 'OK' : done ? 'CHECK' : 'STUCK ' + stuck, 'plan', c.plan.map(x => x.word).join(','), 'bad', JSON.stringify(bad), outcomes.join(','), errs.length ? errs : '')
  await p.close()
}
await b.close()

// output/claude-team/wordvault-study-ack-recovery/run-harness.mjs
// T-0433 — 구운 하네스(baseline | current)를 실제 http://127.0.0.1 서버로 띄우고 Chromium 으로 실제 입력을 넣는다.
// 마지막 평가 → 완료 화면 → 서버 응답(부분 ACK · 실패 · 범위 밖 ACK · 늦은 응답)을 골라 돌려주며 화면 상태 · 대기열 · 액션 호출을 잰다.
//   node output/claude-team/wordvault-study-ack-recovery/run-harness.mjs <baseline|current>
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import http from 'node:http'
import { createRequire } from 'node:module'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const MODE = process.argv[2] === 'baseline' ? 'baseline' : 'current'
const DIR = path.join(process.env.T0433_HARNESS_DIR ? path.resolve(process.env.T0433_HARNESS_DIR) : path.join(HERE, 'harness'), MODE)
const SHOTS = process.env.T0433_SHOT_DIR ? path.resolve(process.env.T0433_SHOT_DIR) : DIR
const req = createRequire(path.resolve(HERE, '../../../apps/web/package.json'))
const { chromium } = req('@playwright/test')

const server = http.createServer((q, s) => {
  const f = path.join(DIR, q.url === '/' ? 'index.html' : q.url.split('?')[0].replace(/^\//, ''))
  if (!f.startsWith(DIR) || !fs.existsSync(f)) { s.writeHead(404); s.end(); return }
  s.writeHead(200, { 'content-type': f.endsWith('.html') ? 'text/html; charset=utf-8' : 'text/javascript' })
  s.end(fs.readFileSync(f))
})
await new Promise((r) => server.listen(0, '127.0.0.1', r))
const URL_ = `http://127.0.0.1:${server.address().port}/`
const browser = await chromium.launch()

async function open(width = 1280) {
  const page = await browser.newPage({ viewport: { width, height: 900 } })
  const errors = []
  page.on('pageerror', (e) => errors.push(String(e)))
  await page.goto(URL_)
  await page.waitForFunction(() => window.__ready === true)
  await page.waitForSelector('text=harbor')
  await page.waitForTimeout(30)
  return { page, errors }
}
const tick = (page, ms = 60) => page.waitForTimeout(ms)
async function rateAll(page, ratings = ['2', '4', '5']) {
  for (const k of ratings) {
    await page.keyboard.press('Space'); await page.keyboard.press('Space')
    await page.getByRole('button', { name: /Fair/ }).waitFor()
    await page.keyboard.press(k)
    await tick(page, 20)
  }
  await page.waitForSelector('text=오늘 잘 마쳤어요')
}
const snap = (page) => page.evaluate(() => {
  const st = document.querySelector('[data-testid="study-done-ack"]')
  const btn = document.querySelector('[data-testid="study-done-ack-retry"]')
  const ops = (op) => window.__rec.filter((e) => e.op === op)
  return {
    done: document.body.innerText.includes('오늘 잘 마쳤어요'),
    phase: st?.getAttribute('data-phase') ?? null,
    statusRole: st?.getAttribute('role') ?? null,
    status: st?.textContent ?? null,
    promisesInterval: document.body.innerText.includes('간격에 맞춰 다시 만나게 돼요'),
    showsServerError: document.body.innerText.includes('relation') || document.body.innerText.includes('network down'),
    retry: btn ? { text: btn.textContent, disabled: btn.getAttribute('aria-disabled') } : null,
    links: [...document.querySelectorAll('a')].map((a) => a.getAttribute('href')),
    calls: window.__calls.map((c) => c.items.map((i) => ({ word: i.word, rating: i.rating, at: i.reviewedAt, owner: i.owner }))),
    applyReview: ops('applyReview').length, cacheCard: ops('cacheCard').length,
    enqueue: ops('enqueue').map((e) => ({ word: e.word, rating: e.rating, at: e.at })),
    queue: window.__queue().map((p) => ({ word: p.word, owner: p.owner, rating: p.rating, at: p.reviewedAt })),
    text: document.body.innerText.slice(0, 400),
  }
})
const respond = (page, i, spec) => page.evaluate(([i, spec]) => window.__respond(i, spec), [i, spec])
const lastCall = (page) => page.evaluate(() => window.__calls.length - 1)

const scenarios = {
  // 마지막 평가 → 응답 대기 → 부분 ACK → 키보드로 다시 보내기(Enter + Space 같은 task 중복 · 연속 click) → 전체 ACK
  async partial_then_retry(page) {
    await rateAll(page)
    const s = {}
    s.pending = await snap(page)
    await respond(page, await lastCall(page), { kind: 'words', words: ['harbor'] }); await tick(page)
    s.partial = await snap(page)
    const before = await snap(page)
    if (before.retry) {
      await page.focus('[data-testid="study-done-ack-retry"]')
      await page.keyboard.press('Enter'); await page.keyboard.press('Space')
      await page.evaluate(() => { const b = document.querySelector('[data-testid="study-done-ack-retry"]'); b?.click(); b?.click() })
      await tick(page)
      s.retrying = await snap(page)
      await respond(page, await lastCall(page), { kind: 'all' }); await tick(page)
    }
    s.final = await snap(page)
    s.focusAfter = await page.evaluate(() => document.activeElement?.getAttribute('data-testid') ?? document.activeElement?.tagName)
    return s
  },
  // 실패(ok:false) · 예외 → 미확인 · 서버 원문 없음
  async failure(page) {
    await rateAll(page)
    await respond(page, await lastCall(page), { kind: 'fail' }); await tick(page)
    const fail = await snap(page)
    return { fail }
  },
  async throw_then_retry_fail(page) {
    await rateAll(page)
    await respond(page, await lastCall(page), { kind: 'throw' }); await tick(page)
    const first = await snap(page)
    await page.click('[data-testid="study-done-ack-retry"]').catch(() => {})
    await tick(page)
    if ((await page.evaluate(() => window.__calls.length)) > 1) { await respond(page, await lastCall(page), { kind: 'throw' }); await tick(page) }
    return { first, second: await snap(page) }
  },
  // 범위 밖 키 ACK · ok 인데 ACK 없음 + duplicated 건수만 → 모두 저장됐다고 말하지 않는다
  async mismatched_ack(page) {
    await rateAll(page)
    await respond(page, await lastCall(page), { kind: 'keys', acked: ['harbor@2020-01-01T00:00:00.000Z@wordvault', 'meadow@x@flashcard'] }); await tick(page)
    return { mismatched: await snap(page) }
  },
  async counts_without_ack(page) {
    await rateAll(page)
    await respond(page, await lastCall(page), { kind: 'keys', acked: [], persisted: 3, duplicated: 3 }); await tick(page)
    return { counts: await snap(page) }
  },
  // 범위 키 하나가 큐에서 사라짐(ACK 없이) → 다시 보내기는 남은 원래 항목만, 사라진 키는 미확인으로 남는다
  async missing_queued_key(page) {
    await rateAll(page)
    await respond(page, await lastCall(page), { kind: 'words', words: ['harbor'] }); await tick(page)
    await page.evaluate(() => localStorage.setItem('srs_pending', JSON.stringify(window.__queue().filter((p) => p.word !== 'meadow'))))
    await page.click('[data-testid="study-done-ack-retry"]').catch(() => {})
    await tick(page)
    const callsAfterRetry = await page.evaluate(() => window.__calls.length)
    if (callsAfterRetry > 1) { await respond(page, await lastCall(page), { kind: 'all' }); await tick(page) }
    const s = await snap(page)
    // 남은 1개(큐에 없는 meadow)로 다시 보내면 보낼 원래 항목이 없다 — 서버를 부르지 않고 미확인 유지
    await page.click('[data-testid="study-done-ack-retry"]').catch(() => {})
    await tick(page)
    return { afterRetry: s, afterSecondRetry: await snap(page) }
  },
  // F02 — 세 번째 평가의 대기열 쓰기가 실패(localStorage 용량 초과) → 범위 키 2개만 · 둘 다 ACK 받아도 「모두 저장」이 아니다
  async capture_quota_failure(page) {
    for (const k of ['2', '4']) {
      await page.keyboard.press('Space'); await page.keyboard.press('Space')
      await page.getByRole('button', { name: /Fair/ }).waitFor()
      await page.keyboard.press(k); await tick(page, 20)
    }
    await page.evaluate(() => {
      const orig = Storage.prototype.setItem
      Storage.prototype.setItem = function (k, v) { if (k === 'srs_pending' && String(v).includes('meadow')) throw new DOMException('quota', 'QuotaExceededError'); return orig.call(this, k, v) }
    })
    await page.keyboard.press('Space'); await page.keyboard.press('Space')
    await page.getByRole('button', { name: /Fair/ }).waitFor()
    await page.keyboard.press('5')
    await page.waitForSelector('text=오늘 잘 마쳤어요')
    const pending = await snap(page)
    await respond(page, await lastCall(page), { kind: 'all' }); await tick(page)
    return { pending, after: await snap(page)}
  },
  // A→B: 응답 대기 중 계정이 B 로 바뀐 뒤 A 의 전체 ACK 가 늦게 온다 — B 화면에 「모두 저장」 · 다시 보내기를 띄우지 않는다
  async a_to_b_late(page) {
    await page.evaluate(() => localStorage.setItem('srs_pending', JSON.stringify([...window.__queue(), { cardId: 'c-apple', word: 'apple', cardUpdate: {}, rating: 3, reviewedAt: '2026-11-01T00:00:00.000Z', module: 'flashcard', owner: 'viewer-b' }])))
    await rateAll(page)
    await page.evaluate(() => window.__switchAccount('viewer-b')); await tick(page)
    const switched = await snap(page)
    await respond(page, await lastCall(page), { kind: 'all' }); await tick(page)
    const late = await snap(page)
    await page.click('[data-testid="study-done-ack-retry"]', { timeout: 200 }).catch(() => {})
    await tick(page)
    return { switched, late, afterClick: await snap(page) }
  },
  // 미확인 상태에서 로그아웃 → 다시 보내기를 거두고 보내지 않는다
  async signout_unconfirmed(page) {
    await rateAll(page)
    await respond(page, await lastCall(page), { kind: 'words', words: ['harbor'] }); await tick(page)
    const partial = await snap(page)
    await page.evaluate(() => window.__switchAccount(null)); await tick(page)
    const out = await snap(page)
    await page.click('[data-testid="study-done-ack-retry"]', { timeout: 200 }).catch(() => {})
    await tick(page)
    return { partial, out, afterClick: await snap(page) }
  },
  // 응답 대기 중 자료(props)가 바뀐 뒤 옛 응답이 온다 — 새 화면을 덮지 않는다 · 언마운트 뒤 응답도 오류 없음
  async props_change_late(page) {
    await rateAll(page)
    await page.evaluate(() => window.__setMaterial('b')); await tick(page)
    const replaced = await snap(page)
    await respond(page, 0, { kind: 'all' }); await tick(page) // 옛 완주 전송의 응답(0번) — 새 화면 진입 전송과 구별
    const late = await snap(page)
    const studyCardStill = await page.evaluate(() => document.body.innerText.includes('orchard'))
    await page.evaluate(() => window.__unmount()); await tick(page)
    return { replaced, late, studyCardStill }
  },
  async unmount_late(page) {
    await rateAll(page)
    await page.evaluate(() => window.__unmount()); await tick(page)
    await respond(page, await lastCall(page), { kind: 'all' }); await tick(page)
    return { after: await snap(page) }
  },
}

const results = {}
for (const [name, run] of Object.entries(scenarios)) {
  const { page, errors } = await open()
  try { results[name] = { ...(await run(page)), pageErrors: errors } } catch (e) { results[name] = { error: String(e), pageErrors: errors } }
  await page.close()
}

// PC 1280 / 1440 — 실제 앱 CSS · 실제 Tab 초점 · 44px · 상태 영역 · 넘침 · 링크
const pc = {}
const measure = (page, sel) => page.evaluate((sel) => {
  const el = document.querySelector(sel)
  if (!el) return null
  const cs = getComputedStyle(el); const r = el.getBoundingClientRect()
  const transparent = (c) => !c || c === 'transparent' || /rgba\([^)]*,\s*0\)$/.test(c)
  return { w: r.width, h: r.height, outline: `${cs.outlineStyle} ${cs.outlineWidth} ${cs.outlineColor}`, outlineOk: cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0 && !transparent(cs.outlineColor) }
}, sel)
for (const width of [1280, 1440]) {
  const { page, errors } = await open(width)
  await rateAll(page)
  await respond(page, await lastCall(page), { kind: 'words', words: ['harbor'] }); await tick(page)
  const row = {}
  if (MODE === 'current') {
    let reached = null
    for (let i = 0; i < 20; i++) {
      await page.keyboard.press('Tab')
      reached = await page.evaluate(() => document.activeElement?.getAttribute('data-testid') ?? '')
      if (reached === 'study-done-ack-retry') break
    }
    row.tabReachedRetry = reached === 'study-done-ack-retry'
    row.retryFocus = await measure(page, '[data-testid="study-done-ack-retry"]')
    row.linkSizes = await page.evaluate(() => [...document.querySelectorAll('a')].map((a) => { const r = a.getBoundingClientRect(); return { href: a.getAttribute('href'), w: r.width, h: r.height } }))
  }
  row.overflow = await page.evaluate(() => ({ scrollW: document.documentElement.scrollWidth, clientW: document.documentElement.clientWidth }))
  row.unconfirmed = await snap(page)
  const shotU = path.join(SHOTS, `pc-${MODE}-${width}-unconfirmed.png`)
  await page.screenshot({ path: shotU })
  row.shot_unconfirmed = { file: path.basename(shotU), sha256: createHash('sha256').update(fs.readFileSync(shotU)).digest('hex') }
  if (MODE === 'current') {
    await page.keyboard.press('Space'); await tick(page) // 초점된 단추의 기본 동작
    row.retrying = await snap(page)
    await respond(page, await lastCall(page), { kind: 'all' }); await tick(page)
    row.acknowledged = await snap(page)
    row.focusAfter = await page.evaluate(() => document.activeElement?.getAttribute('data-testid') ?? document.activeElement?.tagName)
    row.statusFocus = await measure(page, '[data-testid="study-done-ack"]')
    row.overflowAfter = await page.evaluate(() => ({ scrollW: document.documentElement.scrollWidth, clientW: document.documentElement.clientWidth }))
    const shotA = path.join(SHOTS, `pc-${MODE}-${width}-acknowledged.png`)
    await page.screenshot({ path: shotA })
    row.shot_acknowledged = { file: path.basename(shotA), sha256: createHash('sha256').update(fs.readFileSync(shotA)).digest('hex') }
  }
  row.pageErrors = errors
  pc[width] = row
  await page.close()
}

await browser.close()
server.close()
const manifest = JSON.parse(fs.readFileSync(path.join(DIR, 'manifest.json'), 'utf8'))
const out = { mode: MODE, url_origin: 'http://127.0.0.1 (real node http server)', manifest, results, pc, at: new Date().toISOString() }
const file = process.env.T0433_RUN_OUT ? path.resolve(process.env.T0433_RUN_OUT) : path.join(HERE, `run-${MODE}.json`)
fs.writeFileSync(file, JSON.stringify(out, null, 2))
console.log(`wrote ${file}`)

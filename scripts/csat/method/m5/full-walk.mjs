// scripts/csat/method/m5/full-walk.mjs
// 실서버 완주 걷기(INBOX 2026-12-06 20:30 #10 · ⓒ 준비) — 회차당 유형이 서로 다른 3문항 × 1440 · 375.
//   순서: 걸음 → 선지 → 공개 → 오답 물음 → 짚은 곳↔근거 → 한 줄 네 줄 → 전이 연결. 단계가 처음 보인 차례를 재고 단계마다 캡처한다.
//   탐침: 제출 전 같은 출처 응답(문서 · RSC · JSON — JS 조각은 따로 셈)에 정답 · 근거 · 원장 오답 자료가 몇 번 나오는지 잰다(목표 0).
//   회차: docs/csat-learner/method/M5_LECTURE.md 표의 「통과」 회차. 결과: output/csat-pilot/full-walk-<회차>-*.png · full-walk-<회차>.json.
//   375 고정 띠(#9 합류): 선지 · 확신 · 제출에 초점이 갈 때 단추 중심을 덮는 요소와 가린 px · 그 시점 뷰포트 캡처.
//   결정 ①: 제출 전 JS 조각의 원장 오답 갈래 이름 · 오답 물음 · 통념 · 한 줄 개수(probe.ledgerJs · 목표 0).
//   대조 지도 머리(「{유형} · 첫 걸음 「{say}」」)와 「n번째」 번호가 공개 뒤 보이는지.
//   env 값을 담지 않는다. 실행은 apps/web 에서 이 파일을 .csat-walk.tmp.mjs 로 복사한 뒤
//     node --env-file=.env.csat-pilot.local .csat-walk.tmp.mjs
//   (인증 CSAT_PILOT_EMAIL · CSAT_PILOT_PASSWORD, 주소 CSAT_WALK_BASE 가 있으면 그것 · 없으면 http://localhost:3021).
//   재실행 안전: 같은 이름 캡처 · json 을 덮어쓴다. DB 에는 학습 기록(제출)만 남는다 — 테스트 계정 그대로.
import { chromium } from '@playwright/test'
import fs from 'node:fs'
import path from 'node:path'

const ROOT = path.resolve(process.cwd(), '../..')
const BASE = process.env.CSAT_WALK_BASE || 'http://localhost:3021'
const OUT = path.join(ROOT, 'output/csat-pilot')
const ITEMS_DIR = path.join(ROOT, 'apps/web/src/lib/csat/items')
const CRITERIA = path.join(ROOT, 'apps/web/src/lib/csat/method/ledger/criteria.json')
const LECTURE_TABLE = path.join(ROOT, 'docs/csat-learner/method/M5_LECTURE.md')
const email = process.env.CSAT_PILOT_EMAIL
const password = process.env.CSAT_PILOT_PASSWORD
if (!email || !password) {
  console.log('NO_CREDS')
  process.exit(2)
}
fs.mkdirSync(OUT, { recursive: true })

const STAGES = ['steps', 'options', 'reveal', 'lureAsk', 'compare', 'takeaway', 'transfer']
const STAGE_KO = { steps: '걸음', options: '선지', reveal: '공개', lureAsk: '오답 물음', compare: '짚은 곳↔근거', takeaway: '한 줄', transfer: '전이' }

/** M5_LECTURE.md 표에서 「통과」 회차 */
function passedExams() {
  const md = fs.readFileSync(LECTURE_TABLE, 'utf8')
  return md
    .split(/\r?\n/)
    .filter((l) => /^\|\s*[0-9A-Z]+\s*\|/.test(l) && /\|\s*통과\s*\|/.test(l))
    .map((l) => l.split('|')[1].trim())
}

/** 회차당 유형이 서로 다른 3문항 — 강의가 있는 문항을 번호 순으로 놓고 앞 · 가운데 · 뒤에서 고른다 */
export function sampleOf(items) {
  const ids = Object.keys(items)
    .filter((id) => items[id].lecture)
    .sort((a, b) => Number(a.split('#')[1]) - Number(b.split('#')[1]))
  const byType = []
  const seen = new Set()
  for (const id of ids) if (!seen.has(items[id].type_id)) { seen.add(items[id].type_id); byType.push(id) }
  if (byType.length <= 3) return byType
  return [byType[0], byType[Math.floor(byType.length / 2)], byType[byType.length - 1]]
}

/** 제출 전에 나오면 안 되는 문자열 — 오답 풀이 · 짚은 곳 문장 · 강의 함정 줄 · 원장 오답 갈래 이름 */
function secretsOf(item, criteria) {
  const s = new Set()
  for (const v of Object.values(item.note?.lureHow ?? {})) if (typeof v === 'string' && v.length >= 12) s.add(v.slice(0, 24))
  if (item.case_line?.cue) s.add(item.case_line.cue.slice(0, 24))
  for (const l of Object.values(item.lecture?.lures ?? {})) {
    const first = l?.long?.cues?.[0]?.s?.find((x) => typeof x === 'string')
    if (first && first.length >= 12) s.add(first.slice(0, 24))
  }
  const ledger = criteria.types[item.type_id]
  for (const q of ledger?.lure_questions ?? []) if (q.group && q.group.length >= 4) s.add(q.group)
  return [...s]
}
const KEY_PATTERNS = [/"lureHow"\s*:/, /"lureSpots"\s*:/, /"case_line"\s*:/, /"evidence"\s*:\s*\[\s*\d/, /"(answer|correct)(No|_no)?"\s*:\s*\d/]

const criteria = JSON.parse(fs.readFileSync(CRITERIA, 'utf8'))
const exams = passedExams()
console.log(JSON.stringify({ exams, base: BASE }))

const browser = await chromium.launch()
const focusInfo = (p) =>
  p.evaluate(() => {
    const e = document.activeElement
    if (!e || e === document.body) return { tag: 'BODY' }
    const grp = e.closest('[role=radiogroup]')
    return { tid: e.getAttribute('data-testid') || '', role: e.getAttribute('role') || '', dis: e.disabled === true, group: grp ? grp.getAttribute('aria-label') : '', checked: e.getAttribute('aria-checked'), pressed: e.getAttribute('aria-pressed') }
  })
const visibleTids = (p) => p.evaluate(() => [...document.querySelectorAll('main [data-testid]')].filter((e) => e.offsetParent !== null).map((e) => e.getAttribute('data-testid')))
// 375 고정 띠(#9): 초점 간 단추 중심을 elementFromPoint 로 재 단추 · 자손이 아닌 요소가 덮는지 · 덮으면 가린 높이(px)
const occlusion = (p) =>
  p.evaluate(() => {
    const e = document.activeElement
    if (!e || e === document.body) return null
    const b = e.getBoundingClientRect()
    const x = b.left + b.width / 2
    const y = b.top + b.height / 2
    const top = document.elementFromPoint(x, y)
    const ok = !!top && (top === e || e.contains(top))
    let by = null
    let px = 0
    if (!ok && top) {
      let n = top
      while (n && n !== document.body && getComputedStyle(n).position !== 'fixed' && getComputedStyle(n).position !== 'sticky') n = n.parentElement
      const cover = (n && n !== document.body ? n : top).getBoundingClientRect()
      px = Math.round(Math.max(0, Math.min(b.bottom, cover.bottom) - Math.max(b.top, cover.top)))
      const t = n && n !== document.body ? n : top
      by = (t.getAttribute('data-testid') || t.tagName.toLowerCase()) + (t.className && typeof t.className === 'string' ? '.' + t.className.split(' ')[0].slice(0, 30) : '')
    }
    return { ok, by, px, btnH: Math.round(b.height), y: Math.round(b.top), vh: window.innerHeight }
  })
const mainText = (p) => p.evaluate(() => (document.querySelector('main') || document.body).innerText)

function stagesIn(tids, submitted) {
  const has = (re) => tids.some((t) => re.test(t))
  const got = []
  if (has(/^ledger-steps$|^ledger-step-\d+$/)) got.push('steps')
  if (has(/^ledger-options$|^judge-option|^ledger-option/)) got.push('options')
  if (submitted && has(/^bundle-stage-title$|^bundle-scene-answer$|^process-/)) got.push('reveal')
  if (submitted && has(/^judge-lure-asks$|^bundle-contrast-ask$/)) got.push('lureAsk')
  if (has(/^process-compare$/)) got.push('compare')
  if (has(/^bundle-take-line$/)) got.push('takeaway')
  if (has(/^transfer-link$/)) got.push('transfer')
  return got
}

const all = {}
for (const exam of exams) {
  const items = JSON.parse(fs.readFileSync(path.join(ITEMS_DIR, `${exam}.json`), 'utf8')).items
  const sample = sampleOf(items)
  const results = []
  for (const w of [1440, 375]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: 900 } })
    const lp = await ctx.newPage()
    await lp.goto(`${BASE}/login`, { waitUntil: 'networkidle', timeout: 240000 })
    await lp.fill('input[type="email"]', email)
    await lp.fill('input[type="password"]', password)
    await lp.click('form button[type="submit"]:not([disabled])', { timeout: 180000 })
    await lp.waitForURL((u) => !u.pathname.startsWith('/login'), { timeout: 120000 })
    await lp.close()
    const p = await ctx.newPage()
    for (const id of sample) {
      const slug = id.replace('#', '-')
      const tag = `full-walk-${exam}-${slug.split('-')[1]}-${w}`
      const occ = {}
      const checkOcc = async (kind) => {
        if (w !== 375 || occ[kind]) return
        occ[kind] = await occlusion(p)
        const file = `${tag}-viewport-${kind}.png`
        await p.screenshot({ path: path.join(OUT, file), timeout: 90000 }).catch(() => { occ[kind].shotFailed = true })
        occ[kind].shot = file
      }
      const r = { id, type: items[id].type_id, width: w, first: {}, order: [], shots: [], probe: { data: 0, js: 0, ledgerJs: { group: 0, ask: 0, myth: 0, line: 0 }, hits: [] }, actions: [] }
      const secrets = secretsOf(items[id], criteria)
      const lt = criteria.types[items[id].type_id] ?? {}
      const tk = lt.takeaway ?? {}
      const ledgerJs = {
        group: [...new Set((lt.lure_questions ?? []).map((q) => q.group).filter((g) => g && g.length >= 4))],
        ask: (lt.lure_questions ?? []).map((q) => q.ask).filter(Boolean),
        myth: (lt.myths ?? []).map((m) => m.myth).filter(Boolean),
        line: [tk.line, tk.but, tk.ask].filter(Boolean),
      }
      let submitted = false
      const pending = []
      const onResp = (resp) => {
        if (submitted) return
        const url = resp.url()
        if (!url.startsWith(BASE)) return
        const ct = resp.headers()['content-type'] || ''
        if (/image|font|css/.test(ct)) return
        const isJs = /javascript/.test(ct)
        pending.push(
          resp
            .text()
            .then((body) => {
              const found = secrets.filter((x) => body.includes(x)).map((x) => `text:${x.slice(0, 12)}`)
              for (const re of KEY_PATTERNS) if (re.test(body)) found.push(`key:${re.source.slice(0, 18)}`)
              // 결정 ①(INBOX 21:15): JS 조각에 원장 오답 갈래 이름 · 오답 물음 · 통념 · 한 줄이 0개인가
              if (isJs) {
                for (const [k, list] of Object.entries(ledgerJs)) {
                  const n = list.filter((x) => body.includes(x)).length
                  if (n) {
                    r.probe.ledgerJs[k] += n
                    r.probe.hits.push({ url: url.replace(BASE, '').slice(0, 80), js: true, ledger: k, n })
                  }
                }
              }
              if (found.length) {
                if (isJs) r.probe.js += found.length
                else r.probe.data += found.length
                r.probe.hits.push({ url: url.replace(BASE, '').slice(0, 80), js: isJs, found: found.slice(0, 5) })
              }
            })
            .catch(() => {}),
        )
      }
      p.on('response', onResp)
      r.errors = []
      const onErr = (e) => r.errors.push(String(e.stack || e.message).split('\n').slice(0, 6).join(' <- ').slice(0, 600))
      p.on('pageerror', onErr)
      let snap = 0
      const mark = async (label) => {
        const got = stagesIn(await visibleTids(p), submitted)
        for (const s of got) if (r.first[s] === undefined) { r.first[s] = snap; r.order.push(s) }
        if (submitted && !r.mapHead) {
          const mh = await p.evaluate(() => {
            const h = [...document.querySelectorAll('[data-testid$=-map-head]')].find((e) => e.offsetParent !== null)
            const nos = [...document.querySelectorAll('main span')].filter((e) => e.offsetParent !== null && /^\d+번째$/.test(e.textContent.trim())).length
            return h ? { text: h.innerText.replace(/\s+/g, ' ').trim(), nos } : nos ? { text: null, nos } : null
          })
          if (mh) r.mapHead = { ...mh, sayOk: !!mh.text && /· 첫 걸음 「.+」/.test(mh.text) }
        }
        const file = `${tag}-${String(snap).padStart(2, '0')}-${label}.png`
        await p.screenshot({ path: path.join(OUT, file), fullPage: true, timeout: 90000 }).catch(() => { r.shotFailed = (r.shotFailed ?? 0) + 1 })
        r.shots.push(file)
        snap++
      }
      await p.goto(`${BASE}/csat/item/${slug}`, { waitUntil: 'networkidle', timeout: 240000 })
      await p.waitForTimeout(1500)
      await mark('open')
      r.preHasAnswer = /정답\s*[①-⑤]|정답은/.test(await mainText(p))
      // 제출까지 키보드로 걷는다(#5 walk2 와 같은 규칙)
      let tabs = 0
      let ready = false
      let conf = false
      let sawSteps = false
      while (tabs < 250) {
        await p.keyboard.press('Tab')
        tabs++
        await p.waitForTimeout(60)
        const f = await focusInfo(p)
        if (f.tid === 'judge-submit') { if (!f.dis) { await checkOcc('submit'); ready = true; break } continue }
        if (/^ledger-branch-\d+-(yes|no)$/.test(f.tid) && f.checked !== 'true') { await p.keyboard.press('Space'); r.actions.push(`branch@${tabs}`); await p.waitForTimeout(300); continue }
        if (/^ledger-pick-\d+$/.test(f.tid) && f.pressed !== 'true') { await p.keyboard.press('Space'); r.actions.push(`pick@${tabs}`); await p.waitForTimeout(150); continue }
        if (f.tid === 'ledger-next' && !f.dis) {
          if (!sawSteps) { sawSteps = true; await mark('steps') }
          await p.keyboard.press('Enter'); r.actions.push(`next@${tabs}`); await p.waitForTimeout(400); continue
        }
        if (f.role === 'radio' && /답/.test(f.group) && f.checked !== 'true') { await checkOcc('option'); await mark('options'); await p.keyboard.press('Space'); r.actions.push(`option@${tabs}`); await p.waitForTimeout(200); continue }
        if (f.role === 'radio' && /확신/.test(f.group) && !conf) { conf = true; await checkOcc('confidence'); await p.keyboard.press('ArrowRight'); await p.waitForTimeout(200); continue }
        if (/^judge-(sentence|underline)-\d+$/.test(f.tid) && f.pressed !== 'true') { await p.keyboard.press('Space'); r.actions.push(`evid@${tabs}`); await p.waitForTimeout(150); continue }
      }
      r.tabsToSubmit = ready ? tabs : null
      await Promise.all(pending)
      await mark('before-submit')
      if (ready) {
        submitted = true
        p.off('response', onResp)
        await p.keyboard.press('Enter')
        await p.locator('[data-testid=judge-submit]').waitFor({ state: 'detached', timeout: 180000 }).catch(() => { r.submitTimeout = true })
        await p.waitForTimeout(2500)
        await mark('reveal')
        const clicked = new Set()
        for (let i = 0; i < 12; i++) {
          const t = await visibleTids(p)
          const mapPick = t.find((x) => /^bundle-contrast-map-s\d+$/.test(x))
          let btn = null
          if (mapPick && !clicked.has('map')) { clicked.add('map'); btn = mapPick }
          else btn = ['bundle-scene-answer', 'bundle-next', 'bundle-take-next', 'bundle-to-transfer-unsaved', 'bundle-recall-go'].find((b) => t.includes(b) && !clicked.has(`${b}${i}`))
          if (!btn) break
          clicked.add(`${btn}${i}`)
          r.actions.push(`click:${btn}`)
          await p.locator(`[data-testid=${btn}]`).first().click().catch(() => {})
          await p.waitForTimeout(2500)
          await mark(`after-${btn.replace(/^bundle-/, '')}`)
        }
        const tl = p.locator('[data-testid=transfer-link]')
        if (await tl.count()) {
          await tl.scrollIntoViewIfNeeded()
          await mark('transfer')
          r.transferHref = await p.locator('[data-testid=transfer-link-open]').getAttribute('href').catch(() => null)
        }
      } else p.off('response', onResp)
      // 차례 판정: 처음 보인 순번이 STAGES 차례를 거스르지 않는가(같은 화면에 함께 보이면 같은 순번)
      const seen = STAGES.filter((s) => r.first[s] !== undefined)
      r.inOrder = seen.every((s, i) => i === 0 || r.first[seen[i - 1]] <= r.first[s])
      r.missing = STAGES.filter((s) => r.first[s] === undefined).map((s) => STAGE_KO[s])
      p.off('pageerror', onErr)
      r.occlusion = w === 375 ? occ : undefined
      results.push(r)
      console.log(JSON.stringify({ id, w, order: r.order.map((s) => STAGE_KO[s]), inOrder: r.inOrder, missing: r.missing, tabs: r.tabsToSubmit, occ: r.occlusion, mapHead: r.mapHead, probe: r.probe, shotFailed: r.shotFailed, submitTimeout: r.submitTimeout, errors: r.errors }))
    }
    await ctx.close()
  }
  all[exam] = { sample, results }
  fs.writeFileSync(path.join(OUT, `full-walk-${exam}.json`), JSON.stringify(all[exam], null, 1))
}
await browser.close()

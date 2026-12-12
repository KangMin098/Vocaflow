// scripts/csat/method/m5/full-walk.mjs
// 실서버 완주 걷기(INBOX 2026-12-06 20:30 #10 · ⓒ 준비) — 회차당 유형이 서로 다른 3문항 × 1440 · 375.
//   순서: 걸음 → 선지 → 공개 → 오답 물음 → 짚은 곳↔근거 → 한 줄 네 줄 → 전이 연결. 단계가 처음 보인 차례를 재고 단계마다 캡처한다.
//   탐침: 제출 전 같은 출처 응답(문서 · RSC · JSON — JS 조각은 따로 셈)에 정답 · 근거 · 원장 오답 자료가 몇 번 나오는지 잰다(목표 0).
//   회차: items/*.json 전 회차 — M5_LECTURE.md 표의 「통과」 → 「잠정」 → 미판정 차례. 같은 판으로 오류 없이 끝낸 회차는 건너뛴다(이어 걷기).
//   그 뒤 묶음 표본 6(끝 화면까지) · /csat/pilot 한 번(1440 끝까지 · 375 열기). 기록 full-walk-extra.json. 결과: output/csat-pilot/full-walk-<회차>-*.png · full-walk-<회차>.json.
//   375 고정 띠(#9 합류): 선지 · 확신 · 제출에 초점이 갈 때 단추 중심을 덮는 요소와 가린 px · 그 시점 뷰포트 캡처.
//   결정 ①: 제출 전 JS 조각의 원장 오답 갈래 이름 · 오답 물음 · 통념 · 한 줄 개수(probe.ledgerJs · 목표 0).
//   대조 지도 머리(「{유형} · 첫 걸음 「{say}」」)와 「n번째」 번호가 공개 뒤 보이는지.
//   캡처(02:58): 실패 화면 + 회차당 대표 1장만 · JPEG 60 · scripts/csat/method/tmp/full-walk/ · 빈 공간 5GB 아래면 끔.
//   env 값을 담지 않는다. 실행은 apps/web 에서 이 파일을 .csat-walk.tmp.mjs 로 복사한 뒤
//     node --env-file=.env.csat-pilot.local .csat-walk.tmp.mjs
//   (인증 CSAT_PILOT_EMAIL · CSAT_PILOT_PASSWORD, 주소 CSAT_WALK_BASE 가 있으면 그것 · 없으면 http://localhost:3021).
//   재실행 안전: 같은 이름 캡처 · json 을 덮어쓴다. DB 에는 학습 기록(제출)만 남는다 — 테스트 계정 그대로.
import { chromium } from '@playwright/test'
import fs from 'node:fs'
import path from 'node:path'

const ROOT = path.resolve(process.cwd(), '../..')
const BASE = process.env.CSAT_WALK_BASE || 'http://localhost:3021'
// 02:58 지시: 임시 출력은 scripts/csat/method/tmp/ (git 제외) · 캡처는 실패 화면 + 회차당 대표 1장만, JPEG 60 · 빈 공간 5GB 아래면 캡처 끔
const OUT = path.join(ROOT, 'scripts/csat/method/tmp/full-walk')
const LEGACY_OUT = path.join(ROOT, 'output/csat-pilot')
const MIN_FREE = 5 * 1024 ** 3
function capturesOn() {
  try {
    const st = fs.statfsSync(ROOT)
    return st.bavail * st.bsize >= MIN_FREE
  } catch {
    return false
  }
}
/** 캡처 한 장(JPEG 60) — 공간이 모자라면 찍지 않고 null */
async function shot(p, name, fullPage = true) {
  if (!capturesOn()) return null
  const file = `${name}.jpg`
  const ok = await p.screenshot({ path: path.join(OUT, file), fullPage, type: 'jpeg', quality: 60, timeout: 90000 }).then(() => true).catch(() => false)
  return ok ? file : null
}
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

/** 걸을 회차 — items/*.json 전 회차를 M5_LECTURE.md 표의 「통과」 → 「잠정」 → 미판정 차례로. 판정 글을 함께 돌려준다 */
function examPlan() {
  const md = fs.readFileSync(LECTURE_TABLE, 'utf8')
  const rows = md
    .split(/\r?\n/)
    .filter((l) => /^\|\s*[0-9A-Z]+\s*\|/.test(l))
    .map((l) => l.split('|').map((c) => c.trim()))
    .map((c) => ({ exam: c[1], verdict: c.find((x) => /^(통과|잠정)/.test(x)) ?? '미판정' }))
  const files = fs.readdirSync(ITEMS_DIR).filter((x) => /^[0-9A-Z]+\.json$/.test(x)).map((x) => x.replace('.json', '')).sort()
  const verdictOf = (e) => rows.find((r) => r.exam === e)?.verdict ?? '미판정'
  const rank = (v) => (v.startsWith('통과') ? 0 : v.startsWith('잠정') ? 1 : 2)
  return files.map((e) => ({ exam: e, verdict: verdictOf(e) })).sort((a, b) => rank(a.verdict) - rank(b.verdict))
}
const WALK_VERSION = 3
/** 이어 걷기 — 같은 판(walkVersion · 판정 글)으로 오류 없이 끝낸 회차는 건너뛴다 */
function doneBefore(exam, verdict) {
  const file = [OUT, LEGACY_OUT].map((d) => path.join(d, `full-walk-${exam}.json`)).find((x) => fs.existsSync(x))
  if (!file) return false
  try {
    const j = JSON.parse(fs.readFileSync(file, 'utf8'))
    return j.walkVersion === WALK_VERSION && j.verdict === verdict && (j.results ?? []).length > 0 && j.results.every((r) => !r.errors?.length && r.tabsToSubmit != null && !r.submitTimeout)
  } catch {
    return false
  }
}

/** 회차당 표본 수 — 22:45 지시로 3 → 2(앞 · 가운데) */
const PER_EXAM = 2
/** 다시 잴 문항(이미 끝난 회차 안) — 그 폭만 다시 걷고 full-walk-<회차>-rewalk.json 에 쓴다 */
//   12-12: 12-07 걷기에서 끝에 못 닿은 행(문항 자료 있음 · 옛 극장이 떴거나 채점 실패 — 일시 실패로 보고 다시 잰다). 2014A#36 은 12-07 다시 걸음 끝.
const REWALK = {
  '2016': { ids: ['2016#18', '2016#30'], widths: [1440, 375] },
  '2021': { ids: ['2021#18', '2021#30'], widths: [1440, 375] },
  '2023': { ids: ['2023#18'], widths: [1440] },
  M2006: { ids: ['M2006#18'], widths: [375] },
  M2409: { ids: ['M2409#30'], widths: [375] },
}
/** 회차당 유형이 서로 다른 PER_EXAM 문항 — 강의가 있는 문항을 번호 순으로 놓고 앞 · 가운데(· 뒤)에서 고른다 */
export function sampleOf(items) {
  const ids = Object.keys(items)
    .filter((id) => items[id].lecture)
    .sort((a, b) => Number(a.split('#')[1]) - Number(b.split('#')[1]))
  const byType = []
  const seen = new Set()
  for (const id of ids) if (!seen.has(items[id].type_id)) { seen.add(items[id].type_id); byType.push(id) }
  if (byType.length <= PER_EXAM) return byType
  const picks = [byType[0], byType[Math.floor(byType.length / 2)], byType[byType.length - 1]]
  return picks.slice(0, PER_EXAM)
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
const plan = examPlan()
console.log(JSON.stringify({ plan: plan.map((x) => `${x.exam}:${x.verdict}`), base: BASE }))

const browser = await chromium.launch()
const focusInfo = (p) =>
  p.evaluate(() => {
    const e = document.activeElement
    if (!e || e === document.body) return { tag: 'BODY' }
    const grp = e.closest('[role=radiogroup]')
    return { tid: e.getAttribute('data-testid') || '', role: e.getAttribute('role') || '', dis: e.disabled === true, group: grp ? grp.getAttribute('aria-label') : '', checked: e.getAttribute('aria-checked'), pressed: e.getAttribute('aria-pressed') }
  }).catch(() => ({ tag: 'NAV' }))
const visibleTids = (p) => p.evaluate(() => [...document.querySelectorAll('main [data-testid]')].filter((e) => e.offsetParent !== null).map((e) => e.getAttribute("data-testid"))).catch(() => [])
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
  }).catch(() => null)
const mainText = (p) => p.evaluate(() => (document.querySelector('main') || document.body).innerText).catch(() => '')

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
for (const { exam, verdict } of plan) {
  // WALK_ONLY_EXTRA=1 이면 회차 걷기를 건너뛰고 묶음 표본 · pilot 만 걷는다
  if (process.env.WALK_ONLY_EXTRA === '1') continue
  // WALK_EXAMS=2015,M2409 이면 그 회차만 새로 걷는다(이어 걷기 무시 · production 서버 측정용) · 결과 이름에 WALK_TAG 를 붙인다
  const forced = process.env.WALK_EXAMS ? process.env.WALK_EXAMS.split(',') : null
  if (forced && !forced.includes(exam)) continue
  const done = forced ? false : doneBefore(exam, verdict)
  if (done && !REWALK[exam]) {
    console.log(JSON.stringify({ skip: exam, verdict }))
    continue
  }
  const items = JSON.parse(fs.readFileSync(path.join(ITEMS_DIR, `${exam}.json`), 'utf8')).items
  const sample = done ? REWALK[exam].ids : sampleOf(items)
  const widths = done ? REWALK[exam].widths : [1440, 375]
  const results = []
  for (const w of widths) {
    const ctx = await browser.newContext({ viewport: { width: w, height: 900 } })
    // 12-12: 스크립트 밖 Playwright 의 click 등은 기본 시간 제한이 없다(0) — 눌리지 않는 단추에서 영영 멈춘다(묶음 걷기 21:40 정지). 90초로 묶는다.
    ctx.setDefaultTimeout(90000)
    const lp = await ctx.newPage()
    await lp.goto(`${BASE}/login`, { waitUntil: 'networkidle', timeout: 600000 })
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
        // 가렸을 때만 그 시점 뷰포트를 남긴다(실패 화면)
        if (occ[kind] && !occ[kind].ok) occ[kind].shot = await shot(p, `${tag}-viewport-${kind}`, false)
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
              // 통계 칸 {"items":n,"correct":n}(재확인 · 적용 맞힌 수 — /csat 홈 RSC 미리받기)은 정답 키가 아니다(12-13 production 오탐)
              const keyBody = body.replace(/"items"\s*:\s*\d+\s*,\s*"correct"\s*:\s*\d+/g, '')
              for (const re of KEY_PATTERNS) if (re.test(keyBody)) found.push(`key:${re.source.slice(0, 18)}`)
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
          }).catch(() => null)
          if (mh) r.mapHead = { ...mh, sayOk: !!mh.text && /· 첫 걸음 「.+」/.test(mh.text) }
        }
        r.shots.push(label)
        snap++
      }
      await p.goto(`${BASE}/csat/item/${slug}`, { waitUntil: 'networkidle', timeout: 600000 })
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
          else btn = ['bundle-scene-answer', 'bundle-next', 'bundle-take-next', 'bundle-to-transfer-unsaved', 'bundle-recall-go', 'bundle-finish-go'].find((b) => t.includes(b) && !clicked.has(`${b}${i}`))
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
      const lateMissing = r.missing.filter((m) => m !== STAGE_KO.transfer)
      r.failed = !!(r.errors.length || r.submitTimeout || !r.inOrder || lateMissing.length || r.tabsToSubmit == null)
      if (r.failed) r.capture = await shot(p, `${tag}-fail`)
      else if (w === 1440 && id === sample[0]) r.capture = await shot(p, `${tag}-rep`)
      results.push(r)
      console.log(JSON.stringify({ id, w, order: r.order.map((s) => STAGE_KO[s]), inOrder: r.inOrder, missing: r.missing, tabs: r.tabsToSubmit, occ: r.occlusion, mapHead: r.mapHead, probe: r.probe, shotFailed: r.shotFailed, submitTimeout: r.submitTimeout, errors: r.errors }))
    }
    await ctx.close()
  }
  all[exam] = { walkVersion: WALK_VERSION, verdict, sample, results }
  fs.writeFileSync(path.join(OUT, done ? `full-walk-${exam}-rewalk.json` : `full-walk-${exam}${process.env.WALK_TAG ? '-' + process.env.WALK_TAG : ''}.json`), JSON.stringify(all[exam], null, 1))
}

// ── 묶음 표본 6 · /csat/pilot ────────────────────────────────────────────
const BUNDLE_SAMPLE = process.env.WALK_BUNDLES ? process.env.WALK_BUNDLES.split(',') : ['blank-01', 'chart-01', 'grammar-01', 'order-01', 'imply-01', 'xfact-01']
const ADVANCE = ['bundle-start', 'bundle-no-paper-go', 'bundle-overlay-go', 'bundle-scene-answer', 'bundle-next', 'bundle-take-next', 'bundle-to-transfer-unsaved', 'bundle-recall-go', 'bundle-finish-go']
async function fillTake(p) {
  for (let i = 0; i < 40; i++) {
    if (await p.locator('[data-testid=bundle-take-next], [data-testid=bundle-recall-go]').count()) return true
    const pcs = p.locator('[data-testid^="bundle-take-piece-"]:enabled')
    const n = await pcs.count()
    if (!n) return false
    await pcs.nth(i % n).click().catch(() => {})
    await p.waitForTimeout(400)
  }
  return false
}
async function keyboardJudge(p) {
  let tabs = 0
  let conf = false
  while (tabs < 250) {
    await p.keyboard.press('Tab')
    tabs++
    await p.waitForTimeout(60)
    const fo = await focusInfo(p)
    if (fo.tid === 'judge-submit') { if (!fo.dis) return tabs; continue }
    if (/^ledger-branch-\d+-(yes|no)$/.test(fo.tid) && fo.checked !== 'true') { await p.keyboard.press('Space'); await p.waitForTimeout(300); continue }
    if (/^ledger-pick-\d+$/.test(fo.tid) && fo.pressed !== 'true') { await p.keyboard.press('Space'); await p.waitForTimeout(150); continue }
    if (fo.tid === 'ledger-next' && !fo.dis) { await p.keyboard.press('Enter'); await p.waitForTimeout(400); continue }
    if (fo.role === 'radio' && /답/.test(fo.group) && fo.checked !== 'true') { await p.keyboard.press('Space'); await p.waitForTimeout(200); continue }
    if (fo.role === 'radio' && /확신/.test(fo.group) && !conf) { conf = true; await p.keyboard.press('ArrowRight'); await p.waitForTimeout(200); continue }
    if (/^judge-(sentence|underline)-\d+$/.test(fo.tid) && fo.pressed !== 'true') { await p.keyboard.press('Space'); await p.waitForTimeout(150); continue }
  }
  return null
}
async function loginCtx(ctx) {
  const lp = await ctx.newPage()
  await lp.goto(`${BASE}/login`, { waitUntil: 'networkidle', timeout: 600000 })
  await lp.fill('input[type="email"]', email)
  await lp.fill('input[type="password"]', password)
  await lp.click('form button[type="submit"]:not([disabled])', { timeout: 180000 })
  await lp.waitForURL((u) => !u.pathname.startsWith('/login'), { timeout: 120000 })
  await lp.close()
}
const errOf = (e) => String(e.stack || e.message).split('\n').slice(0, 4).join(' <- ').slice(0, 400)
const extra = { bundles: [], pilot: [] }
// WALK_SKIP_EXTRA=1 이면 묶음 표본 · pilot 을 건너뛴다(문항 다시 걷기만 할 때)
for (const w of process.env.WALK_SKIP_EXTRA === '1' ? [] : [1440, 375]) {
  const ctx = await browser.newContext({ viewport: { width: w, height: 900 } })
  ctx.setDefaultTimeout(90000)
  await loginCtx(ctx)
  const p = await ctx.newPage()
  for (const id of BUNDLE_SAMPLE) {
    const r = { id, width: w, submits: 0, finished: false, errors: [], clicks: [], status: null }
    const onErr = (e) => r.errors.push(errOf(e))
    p.on('pageerror', onErr)
    const resp = await p.goto(`${BASE}/csat/bundle/${id}`, { waitUntil: 'networkidle', timeout: 600000 }).catch(() => null)
    r.status = resp ? resp.status() : null
    await p.waitForTimeout(1500)
    for (let i = 0; i < 120 && !r.finished; i++) {
      const t = await visibleTids(p)
      // WALK_TRACE=1: 묶음 걸음마다 보이는 단추 · 누른 것(멈춘 곳 찾기)
      if (process.env.WALK_TRACE === '1') console.log(JSON.stringify({ trace: id, w, i, at: new Date().toISOString().slice(11, 19), t: t.filter((x) => /^bundle-|^judge-|^ledger-/.test(x)).slice(0, 14) }))
      if (t.includes('bundle-finish')) { r.finished = true; break }
      if (t.includes('bundle-blocked') || t.includes('bundle-signin')) { r.blocked = t.find((x) => /blocked|signin/.test(x)); break }
      // 새 과정은 판단 걸음(ledger-steps)이 먼저고 제출 단추는 그 뒤에 나온다 — 걸음이 보이면 키보드 판단을 시작한다(keyboardJudge 가 걸음 → 선지 → 제출까지 간다)
      if (t.includes('judge-submit') || (t.includes('ledger-steps') && !r.clicks.includes(`judged@${r.submits}`))) {
        r.clicks.push(`judged@${r.submits}`)
        const tabs = await keyboardJudge(p)
        if (tabs == null) { r.stuck = 'judge'; break }
        await p.keyboard.press('Enter')
        r.submits++
        await p.locator('[data-testid=judge-submit]').waitFor({ state: 'detached', timeout: 180000 }).catch(() => { r.submitTimeout = true })
        await p.waitForTimeout(2500)
        continue
      }
      // 첫 화면 물음(bundle-task-n)에 답해야 「첫 문항 열기」가 켜진다 — 답이 아직 없으면 첫 선택지를 고른다(12-12 · 꺼진 단추를 90초씩 누르던 것)
      if (t.includes('bundle-task-0') && !t.includes('bundle-task-feedback') && !r.clicks.includes('bundle-task-0')) {
        r.clicks.push('bundle-task-0')
        await p.locator('[data-testid=bundle-task-0]').first().click().catch(() => {})
        await p.waitForTimeout(2000)
        continue
      }
      // 「가져갈 한 줄」 · 「떠올리기」 빈 곳(12-13) — 다음 단추가 나올 때까지 켜진 조각을 차례로 누른다(틀린 조각은 왜 아닌지 말만 하고 점수에 들지 않는다)
      if (t.some((x) => x.startsWith('bundle-take-piece-')) && !t.includes('bundle-take-next') && !t.includes('bundle-recall-go')) {
        r.clicks.push('take-fill')
        if (!(await fillTake(p))) { r.stuck = 'take'; break }
        continue
      }
      // 켜진 진행 단추가 먼저 — 꺼진 단추는 건너뛴다(시험지 확인 전 「첫 문항 열기」 등)
      let btn = null
      for (const b of ADVANCE.filter((x) => t.includes(x))) {
        if (await p.locator(`[data-testid=${b}]`).first().isEnabled().catch(() => false)) { btn = b; break }
      }
      // 진행 단추가 없을 때만 대조 지도 문장을 짚는다 — 문항(제출 차례)마다 아직 안 누른 문장부터(12-13: 공개 뒤에도 남은 지도를 다 눌러 둘째 문항에서 고를 문장이 없던 것)
      if (!btn) {
        const mapPick = t.find((x) => /^bundle-contrast-map-s\d+$/.test(x) && !r.clicks.includes(`${x}@${r.submits}`))
        if (mapPick) {
          r.clicks.push(`${mapPick}@${r.submits}`)
          await p.locator(`[data-testid=${mapPick}]`).first().click().catch(() => {})
          await p.waitForTimeout(2000)
          continue
        }
      }
      // 불러오는 중(「두 문항을 겹치는 중이에요…」 등)이면 단추가 나올 때까지 최대 60초 기다린다 — 기다린 시간을 남긴다(12-13: 2초 만에 멈추던 것)
      if (!btn && (r.waited ?? 0) < 60000) {
        r.waited = (r.waited ?? 0) + 3000
        await p.waitForTimeout(3000)
        continue
      }
      if (!btn) { r.stopAt = t.filter((x) => /^bundle-|^judge-/.test(x)).slice(0, 10).join(','); break }
      if (r.waited) { r.waits = [...(r.waits ?? []), r.waited]; r.waited = 0 }
      r.clicks.push(btn)
      await p.locator(`[data-testid=${btn}]`).first().click().catch(() => {})
      await p.waitForTimeout(2000)
    }
    if (!r.finished || r.errors.length || r.submitTimeout) r.capture = await shot(p, `full-walk-bundle-${id}-${w}-fail`)
    else if (w === 1440 && id === BUNDLE_SAMPLE[0]) r.capture = await shot(p, `full-walk-bundle-${id}-${w}-rep`)
    p.off('pageerror', onErr)
    extra.bundles.push(r)
    console.log(JSON.stringify({ bundle: id, w, status: r.status, submits: r.submits, finished: r.finished, blocked: r.blocked, stuck: r.stuck, stopAt: r.stopAt, errors: r.errors }))
  }
  // 시범 화면(개발 전용) — 1440 은 끝(pilot-done)까지, 375 는 첫 문항까지
  {
    const r = { width: w, errors: [], status: null, items: 0, done: false }
    const onErr = (e) => r.errors.push(errOf(e))
    p.on('pageerror', onErr)
    const resp = await p.goto(`${BASE}/csat/pilot`, { waitUntil: 'networkidle', timeout: 600000 }).catch(() => null)
    r.status = resp ? resp.status() : null
    await p.waitForTimeout(1500)
    if (await p.locator('[data-testid=pilot-begin]').count()) {
      await p.fill('[data-testid=pilot-code]', 'walk-01')
      await p.locator('[data-testid=pilot-form-pre]').check().catch(() => {})
      await p.locator('[data-testid=pilot-begin]').click()
      await p.waitForTimeout(1500)
      for (let i = 0; i < 40; i++) {
        if (await p.locator('[data-testid=pilot-done]').count()) { r.done = true; break }
        if (!(await p.locator('[data-testid=pilot-item]').count())) { r.stopAt = (await visibleTids(p)).slice(0, 6).join(','); break }
        await p.locator('[data-testid=pilot-seen-no]').check()
        await p.locator('[data-testid=pilot-sentence]').first().click()
        await p.locator('[data-testid=pilot-answer][data-option="1"]').check()
        await p.locator('[data-testid=pilot-elim][data-option="2"]').check()
        await p.locator('[data-testid=pilot-elim][data-option="3"]').check()
        for (const g of await p.locator('[data-testid=pilot-reason-group]').all()) await g.locator('[data-testid=pilot-reason]').first().check()
        r.items++
        if (w === 375) break
        if (await p.locator('[data-testid=pilot-next]').isDisabled()) { r.stopAt = 'next-disabled'; break }
        await p.locator('[data-testid=pilot-next]').click()
        await p.waitForTimeout(1200)
      }
      const pilotFail = r.errors.length || (w === 1440 && !r.done) || r.stopAt
      if (pilotFail) r.capture = await shot(p, `full-walk-pilot-${w}-fail`)
      else if (w === 1440) r.capture = await shot(p, `full-walk-pilot-${w}-rep`)
    } else r.stopAt = 'no-begin'
    p.off('pageerror', onErr)
    extra.pilot.push(r)
    console.log(JSON.stringify({ pilot: w, ...r }))
  }
  await ctx.close()
}
if (process.env.WALK_SKIP_EXTRA !== '1') fs.writeFileSync(path.join(OUT, `full-walk-extra${process.env.WALK_TAG ? '-' + process.env.WALK_TAG : ''}.json`), JSON.stringify(extra, null, 1))
await browser.close()

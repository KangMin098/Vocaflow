// scripts/csat/method/m5/live-walk-report.mjs
// 실서버 완주 걷기 결과(full-walk.mjs 산출 json) → docs/csat-learner/method/LIVE_WALK.md 회차별 표(INBOX #10).
//   입력: scripts/csat/method/tmp/full-walk/full-walk-<회차>.json(우선) · output/csat-pilot/full-walk-<회차>.json(옛 경로) ·
//         full-walk-<회차>-rewalk.json(같은 문항 · 폭의 행을 덮는다). walkVersion 3 만 센다.
//   통과 판정(행): failed 아님 · errors 0 · 제출 전 정답 노출 없음(preHasAnswer false · probe.data 0) · 단계 차례 맞음.
//   「전이」 누락은 따로 센다 — 전이 묶음이 없는 유형은 연결이 없는 것이 맞다(결함 아님).
//   파일만 쓴다(DB · 서버 접근 없음) · 재실행 안전(같은 입력이면 같은 출력).
//   production 측정(12-13): full-walk-<회차>-prod.json(WALK_TAG=prod · next start) 의 제출 전 원장 JS 조각 · full-walk-extra-prod.json 의 묶음 6 · pilot 응답.
import fs from 'node:fs'
import path from 'node:path'

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), '../../../..')
const TMP = path.join(ROOT, 'scripts/csat/method/tmp/full-walk')
const LEGACY = path.join(ROOT, 'output/csat-pilot')
const ITEMS = path.join(ROOT, 'apps/web/src/lib/csat/items')
const OUT = path.join(ROOT, 'docs/csat-learner/method/LIVE_WALK.md')

const read = (f) => (fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : null)
const exams = fs.readdirSync(ITEMS).filter((f) => /^(\d{4}[AB]?|M\d{4})\.json$/.test(f)).map((f) => f.replace('.json', ''))

const STAGES = ['걸음', '선지', '공개', '오답 물음', '짚은 곳↔근거', '한 줄']
const rowOk = (r) => !r.failed && r.errors.length === 0 && !r.preHasAnswer && r.probe.data === 0 && r.inOrder !== false && !r.missing.some((m) => STAGES.includes(m))

const rows = []
let walked = 0
const ledgerJsMax = { group: 0, ask: 0, myth: 0, line: 0 }
let occBad = 0
let occSeen = 0
for (const exam of exams) {
  const main = [path.join(TMP, `full-walk-${exam}.json`), path.join(LEGACY, `full-walk-${exam}.json`)].map(read).find((j) => j?.walkVersion === 3)
  if (!main) {
    rows.push({ exam, walked: false })
    continue
  }
  walked++
  const byKey = new Map(main.results.map((r) => [`${r.id}@${r.width}`, { ...r, rewalk: false }]))
  const re = [path.join(TMP, `full-walk-${exam}-rewalk.json`), path.join(LEGACY, `full-walk-${exam}-rewalk.json`)].map(read).find((j) => j?.walkVersion === 3)
  for (const r of re?.results ?? []) byKey.set(`${r.id}@${r.width}`, { ...r, rewalk: true })
  const rs = [...byKey.values()]
  for (const r of rs) {
    for (const k of Object.keys(ledgerJsMax)) ledgerJsMax[k] = Math.max(ledgerJsMax[k], r.probe.ledgerJs?.[k] ?? 0)
    if (r.occlusion) for (const o of Object.values(r.occlusion)) if (o) { occSeen++; if (!o.ok) occBad++ }
  }
  const bad = rs.filter((r) => !rowOk(r))
  rows.push({
    exam,
    walked: true,
    sample: [...new Set(rs.map((r) => r.id))].map((id) => `#${id.split('#')[1]}(${rs.find((r) => r.id === id).type})`).join(' '),
    n: rs.length,
    pass: rs.length - bad.length,
    rewalk: rs.filter((r) => r.rewalk).length,
    noTransfer: rs.filter((r) => r.missing.includes('전이')).length,
    tabs: Math.max(...rs.map((r) => r.tabsToSubmit ?? 0)),
    mapOk: rs.filter((r) => r.mapHead?.sayOk).length,
    bad: bad.map((r) => `${r.id}@${r.width}: ${r.failed ? '끝 못 닿음' : ''}${r.errors.length ? ` 오류 ${r.errors.length}` : ''}${r.preHasAnswer || r.probe.data ? ' 제출 전 정답' : ''} 빠짐 ${r.missing.filter((m) => STAGES.includes(m)).join('/') || '-'}`),
  })
}

// production(next start) 측정 — 있으면 원장 JS 줄을 production 값으로 쓴다
const prodRows = exams.flatMap((exam) => read(path.join(TMP, `full-walk-${exam}-prod.json`))?.results?.map((r) => ({ ...r, exam })) ?? [])
const prodLedger = { group: 0, ask: 0, myth: 0, line: 0 }
for (const r of prodRows) for (const k of Object.keys(prodLedger)) prodLedger[k] = Math.max(prodLedger[k], r.probe.ledgerJs?.[k] ?? 0)
const prodPass = prodRows.filter(rowOk).length
const prodExams = [...new Set(prodRows.map((r) => r.exam))]
const extraProd = read(path.join(TMP, 'full-walk-extra-prod.json'))
const bundles = extraProd?.bundles ?? []
const bundleOk = (b) => b.finished && b.errors.length === 0 && !b.submitTimeout && b.status === 200
const pilotProd = extraProd?.pilot ?? []

const total = rows.filter((r) => r.walked)
const nRows = total.reduce((a, r) => a + r.n, 0)
const nPass = total.reduce((a, r) => a + r.pass, 0)
const lines = [
  '# 실서버 완주 걷기 — 회차별 표 (INBOX #10)',
  '',
  '> `node scripts/csat/method/m5/live-walk-report.mjs` 가 걷기 결과 json 에서 만든다 — 손으로 고치지 않는다.',
  '> 걷기: `scripts/csat/method/m5/full-walk.mjs`(walkVersion 3 · 회차당 유형이 다른 문항 × 1440 · 375 · 개발 서버 3021 · 테스트 계정).',
  '> 행 통과 = 끝 화면 닿음 · 오류 0 · 제출 전 정답/근거 응답 0 · 단계 차례 맞음 · 걸음~한 줄 빠짐 없음. 「전이 없음」은 전이 묶음이 없는 유형이라 결함으로 세지 않는다.',
  '',
  `- 회차 **${walked} / ${exams.length}** · 행 **${nPass} / ${nRows}** 통과 · 다시 걸은 행 ${total.reduce((a, r) => a + r.rewalk, 0)}`,
  `- 375 고정 띠: 선지 · 확신 · 제출 단추를 가린 경우 **${occBad} / ${occSeen}**`,
  prodRows.length
    ? `- 제출 전 JS 조각의 원장 오답 자료(목표 0): **production(next start) ${prodExams.join(' · ')} ${prodRows.length}행 — 행 최대 갈래 이름 ${prodLedger.group} · 오답 물음 ${prodLedger.ask} · 통념 ${prodLedger.myth} · 한 줄 ${prodLedger.line}** · 행 통과 ${prodPass}/${prodRows.length}. 참고: 개발 서버 값(청크를 나누지 않아 page.js 하나에 다 실림) 갈래 이름 ${ledgerJsMax.group} · 오답 물음 ${ledgerJsMax.ask} · 통념 ${ledgerJsMax.myth} · 한 줄 ${ledgerJsMax.line}`
    : `- 제출 전 JS 조각의 원장 오답 자료(목표 0 · KNOWN_GAPS 「남은 경로」): 행 최대 갈래 이름 ${ledgerJsMax.group} · 오답 물음 ${ledgerJsMax.ask} · 통념 ${ledgerJsMax.myth} · 한 줄 ${ledgerJsMax.line} — **미달 · 개발 서버 측정**(개발 서버는 청크를 나누지 않아 page.js 하나에 다 실린다 — production 값은 빌드 측정으로 따로 적는다)`,
  bundles.length
    ? `- 묶음 표본(production · 1440 · 375): 끝 화면까지 **${bundles.filter(bundleOk).length} / ${bundles.length}** — ${bundles.map((b) => `${b.id}@${b.width} ${bundleOk(b) ? '통과' : `미달(${b.status ?? '응답 없음'}${b.stopAt ? ` · 멈춤 ${b.stopAt}` : ''}${b.stuck ? ` · ${b.stuck}` : ''}${b.errors.length ? ` · 오류 ${b.errors.length}` : ''})`} · 제출 ${b.submits}`).join(' / ')}`
    : '- 묶음 표본: production 걷기 기록 없음',
  pilotProd.length ? `- /csat/pilot(production): 응답 ${pilotProd.map((p) => `${p.width} ${p.status}`).join(' · ')} · 시범 화면 요소 ${pilotProd.filter((p) => p.stopAt === 'no-begin').length}/${pilotProd.length} 곳에서 없음 — 본문은 not-found 화면(notFound())이고 상태만 200 이다(상위 (app)/loading.tsx 스트리밍으로 상태가 먼저 나감 · 미들웨어 404 는 범위 밖). 시범 완주는 개발 서버 CSAT_PILOT=1 에서 따로` : '- /csat/pilot(production): 기록 없음',
  '',
  '| 회차 | 표본(유형) | 행 통과 | 다시 걸음 | 전이 없음 | 제출까지 Tab 최대 | 지도 머리 맞음 | 남은 실패 |',
  '|---|---|---|---|---|---|---|---|',
  ...rows.map((r) => (r.walked
    ? `| ${r.exam} | ${r.sample} | ${r.pass}/${r.n} | ${r.rewalk} | ${r.noTransfer} | ${r.tabs} | ${r.mapOk}/${r.n} | ${r.bad.join('<br>') || '-'} |`
    : `| ${r.exam} | — | 안 걸음 | | | | | |`)),
  '',
]
fs.writeFileSync(OUT, lines.join('\n'))
console.log(JSON.stringify({ exams: exams.length, walked, rows: nRows, pass: nPass, occBad, occSeen, ledgerJsMax, prod: { rows: prodRows.length, pass: prodPass, ledger: prodLedger }, bundles: { ok: bundles.filter(bundleOk).length, n: bundles.length }, pilotProd: pilotProd.map((p) => p.status) }))

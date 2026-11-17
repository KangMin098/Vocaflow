// scripts/csat/work-f/a2-tally.mjs
//
// **작업 F · A-2 — 두 검수자의 출력을 검사·집계한다(DB 접근 없음).**
//
// 입력  <dir>/manifest.json · <dir>/packets/packet-NN.json · <dir>/out/{A,B,C}/packet-NN.out.json
// 출력  <dir>/tally.json — 칸별 일치율·Cohen κ · 확정 결함 · 코드별 단순/가중 비율 · 전수 검색 대상 코드
//       <dir>/disagreements.json — A·B 가 갈린 문항(제3 판정 C 의 입력)
//
// 확정 결함 = 같은 문항에 A·B 가 같은 코드를 적었거나, C(제3 판정)가 적은 코드.
//             C 가 그 문항을 봤으면 C 의 판정이 A·B 를 대신한다.
// 가중 비율 = Σ(층 가중치 × 그 층 결함 문항) ÷ 모집단 — 층 가중치는 manifest.strata[].weight.
// 전수 검색 대상 = 확정 결함 가중 비율 ≥ 5% 또는 표본 3문항 이상인 코드(REVIEW_GUIDE §5).
//
// 실행: node scripts/csat/work-f/a2-tally.mjs [--dir D:/workspace/work-f-data/research/a2]
// 재실행 안전(출력 두 파일만 새로 쓴다). 출력 형식이 어긋난 파일이 있으면 목록을 내고 exit 1.

import fs from 'node:fs'
import path from 'node:path'

const argv = process.argv.slice(2)
const di = argv.indexOf('--dir')
const DIR = path.resolve(di >= 0 ? argv[di + 1] : 'D:/workspace/work-f-data/research/a2')
const CHECKS = ['evidence', 'distractors', 'clues', 'language']
const CODES = new Set(['E0', 'E1', 'E2', 'E3', 'E4', 'C0', 'C1', 'C2', 'C3', 'C4', 'C5', 'C6', 'H1', 'H2', 'H3', 'H4', 'L1', 'L2', 'L3', 'L4', 'X1'])
const VERDICT = new Set(['pass', 'fail', 'na'])

const readJson = (p) => JSON.parse(fs.readFileSync(p, 'utf8'))
const manifest = readJson(path.join(DIR, 'manifest.json'))
const expected = new Map()
for (const f of fs.readdirSync(path.join(DIR, 'packets')).filter((x) => /^packet-\d+\.json$/.test(x)).sort()) {
  const p = readJson(path.join(DIR, 'packets', f))
  for (const it of p.items) expected.set(it.item_id, { packet: p.packet, version: it.analysis_version, type_id: it.type_id })
}
const weightOf = new Map(manifest.strata.map((s) => [s.type_id, s.weight]))

const problems = []
/** reviewer → item_id → 출력 */
const byReviewer = { A: new Map(), B: new Map(), C: new Map() }
const sessions = {}
for (const rid of Object.keys(byReviewer)) {
  const d = path.join(DIR, 'out', rid)
  if (!fs.existsSync(d)) continue
  for (const f of fs.readdirSync(d).filter((x) => x.endsWith('.out.json')).sort()) {
    let o
    try {
      o = readJson(path.join(d, f))
    } catch (e) {
      problems.push(`${rid}/${f}: JSON 아님 — ${e.message}`)
      continue
    }
    if (o.reviewer?.id !== rid) problems.push(`${rid}/${f}: reviewer.id=${o.reviewer?.id}`)
    if (o.reviewer?.kind !== 'ai') problems.push(`${rid}/${f}: reviewer.kind 는 "ai"`)
    if (o.reviewer?.session) (sessions[rid] ??= new Set()).add(o.reviewer.session)
    for (const it of o.items ?? []) {
      const exp = expected.get(it.item_id)
      const at = `${rid}/${f} ${it.item_id}`
      if (!exp) { problems.push(`${at}: 표본에 없는 문항`); continue }
      if (exp.packet !== o.packet) problems.push(`${at}: 묶음 ${exp.packet} 의 문항인데 ${o.packet} 에 적었다`)
      if (it.analysis_version !== exp.version) problems.push(`${at}: 판본 ${it.analysis_version} ≠ 묶음 ${exp.version}`)
      for (const c of CHECKS) if (!VERDICT.has(it.checks?.[c])) problems.push(`${at}: checks.${c} 값 없음`)
      for (const df of it.defects ?? []) {
        if (!CODES.has(df.code)) problems.push(`${at}: 결함 코드 ${df.code}`)
        if (!['major', 'minor'].includes(df.severity)) problems.push(`${at}: severity ${df.severity}`)
        if (!df.problem || df.problem.length < 10) problems.push(`${at}: ${df.code} problem 설명 부족`)
        if (df.fix && (!df.fix.proposed || df.fix.proposed.length < 10)) problems.push(`${at}: ${df.code} fix.proposed 부족`)
      }
      const anyFail = CHECKS.some((c) => it.checks?.[c] === 'fail')
      if ((it.overall === 'fail') !== anyFail) problems.push(`${at}: overall 이 칸 판정과 어긋난다`)
      byReviewer[rid].set(it.item_id, it)
    }
  }
}
const shared = [...(sessions.A ?? [])].filter((s) => sessions.B?.has(s))
if (shared.length) problems.push(`A·B 가 같은 세션(${shared.join(', ')}) — 독립 검수가 아니다`)
for (const rid of ['A', 'B']) {
  const missing = [...expected.keys()].filter((id) => !byReviewer[rid].has(id))
  if (byReviewer[rid].size && missing.length) problems.push(`${rid}: ${missing.length}문항 미검수(첫 5: ${missing.slice(0, 5).join(', ')})`)
}

// ── 일치도 ──────────────────────────────────────────────────────────
function kappa(pairs) {
  const n = pairs.length
  if (!n) return { n: 0, agree: null, kappa: null }
  const cats = ['pass', 'fail', 'na']
  const agree = pairs.filter(([a, b]) => a === b).length / n
  const pe = cats.reduce((s, c) => s + (pairs.filter(([a]) => a === c).length / n) * (pairs.filter(([, b]) => b === c).length / n), 0)
  return { n, agree: +agree.toFixed(4), kappa: pe === 1 ? 1 : +((agree - pe) / (1 - pe)).toFixed(4) }
}
const both = [...expected.keys()].filter((id) => byReviewer.A.has(id) && byReviewer.B.has(id))
const agreement = Object.fromEntries(CHECKS.map((c) => [c, kappa(both.map((id) => [byReviewer.A.get(id).checks[c], byReviewer.B.get(id).checks[c]]))]))

const disagreements = []
for (const id of both) {
  const a = byReviewer.A.get(id)
  const b = byReviewer.B.get(id)
  const ca = new Set(a.defects.map((d) => d.code))
  const cb = new Set(b.defects.map((d) => d.code))
  const checks = CHECKS.filter((c) => a.checks[c] !== b.checks[c])
  const codes = [...new Set([...ca, ...cb])].filter((c) => ca.has(c) !== cb.has(c))
  if (checks.length || codes.length) disagreements.push({ item_id: id, packet: expected.get(id).packet, checks, codes_only_one: codes, adjudicated: byReviewer.C.has(id) })
}

// ── 확정 결함 · 비율 ────────────────────────────────────────────────
const confirmed = new Map()
for (const id of expected.keys()) {
  const c = byReviewer.C.get(id)
  let codes
  if (c) codes = new Set(c.defects.map((d) => d.code))
  else if (byReviewer.A.has(id) && byReviewer.B.has(id)) {
    const cb = new Set(byReviewer.B.get(id).defects.map((d) => d.code))
    codes = new Set(byReviewer.A.get(id).defects.map((d) => d.code).filter((x) => cb.has(x)))
  } else continue
  if (codes.size) confirmed.set(id, codes)
}
const judged = [...expected.keys()].filter((id) => byReviewer.C.has(id) || (byReviewer.A.has(id) && byReviewer.B.has(id)))
const judgedWeight = judged.reduce((s, id) => s + (weightOf.get(expected.get(id).type_id) ?? 0), 0)
const rates = {}
for (const code of CODES) {
  const hit = [...confirmed.entries()].filter(([, s]) => s.has(code)).map(([id]) => id)
  if (!hit.length) continue
  const w = hit.reduce((s, id) => s + (weightOf.get(expected.get(id).type_id) ?? 0), 0)
  const byType = {}
  for (const id of hit) byType[expected.get(id).type_id] = (byType[expected.get(id).type_id] ?? 0) + 1
  rates[code] = {
    items: hit.length,
    simple_rate: +(hit.length / judged.length).toFixed(4),
    weighted_rate: judgedWeight ? +(w / judgedWeight).toFixed(4) : null,
    by_type: byType,
    full_search: hit.length >= 3 || (judgedWeight && w / judgedWeight >= 0.05),
  }
}

const tally = {
  dir: DIR,
  sample: expected.size,
  judged: judged.length,
  reviewers: Object.fromEntries(Object.entries(byReviewer).map(([k, m]) => [k, m.size])),
  agreement,
  disagreements: disagreements.length,
  confirmed_items: confirmed.size,
  rates,
  full_search_codes: Object.entries(rates).filter(([, r]) => r.full_search).map(([c]) => c),
  low_agreement_checks: Object.entries(agreement).filter(([, k]) => k.kappa != null && k.kappa < 0.6).map(([c]) => c),
  problems,
}
fs.writeFileSync(path.join(DIR, 'tally.json'), JSON.stringify(tally, null, 2))
fs.writeFileSync(path.join(DIR, 'disagreements.json'), JSON.stringify(disagreements, null, 2))
console.log(`표본 ${expected.size} · 판정 ${judged.length} · A ${byReviewer.A.size} · B ${byReviewer.B.size} · C ${byReviewer.C.size} · 갈림 ${disagreements.length}`)
console.log('칸별 일치:', JSON.stringify(agreement))
console.log('전수 검색 대상:', tally.full_search_codes.join(', ') || '없음')
if (problems.length) {
  console.log(`형식 문제 ${problems.length}건:`)
  for (const p of problems.slice(0, 30)) console.log('  ' + p)
  process.exit(1)
}

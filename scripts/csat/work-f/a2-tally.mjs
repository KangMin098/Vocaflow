// scripts/csat/work-f/a2-tally.mjs
//
// **작업 F · A-2 — 두 검수자의 출력을 검사·집계한다(DB 접근 없음).**
//
// 입력  <dir>/manifest.json · <dir>/packets/packet-NN.json
//       <dir>/out/{A,B}/packet-NN.out.json        독립 검수자 둘(review-output.schema.json)
//       <dir>/out/C/decisions.json                 제3 판정(c-input/c-output.schema.json) — 갈린 결함만
// 출력  <dir>/tally.json         일치도(결함 코드 단위가 주 지표) · 확정 결함 · 코드별 단순/층 가중 비율 · 전수 검색 대상
//       <dir>/disagreements.json 코드 단위로 갈린 결함(제3 판정 C 의 필수 입력 — 한쪽만 major · 심각도 갈림)
//       <dir>/minor-unconfirmed.json 한쪽만 minor 로 적은 결함(미확정 — C 에 맡길지는 리드 결정)
//       <dir>/confirmed.json    확정 결함 목록(지적 원문 · 고칠 문장 제안 포함 — 새 판 작성의 입력)
//
// ── 주 지표는 결함 코드 단위다(2026-11-17 리드 지시) ─────────────────────────────
// 두 검수자가 칸 pass/fail 규칙을 다르게 읽었다(A: minor 하나면 fail · B: minor 둘 이상이면 fail → fail 87 대 29).
// 그래서 ① 일치는 「문항 × 결함 키」 단위로 잰다. 결함 키 = 코드(한 문항에 같은 코드가 여러 곳이면 하나로 · 심각도는 큰 쪽).
//    X1(기타)만은 뜻이 제각각이라 칸 뿌리(where 의 첫 마디: answer_locus · choice_analysis[n=k] · solve_procedure · hint ·
//    measured_ability · design_intent)를 붙여 `X1@<뿌리>` 로 가른다.
// ② 칸 판정은 검수자가 적은 값을 쓰지 않고 **기준서 §3 문구 하나로 다시 계산**한다 —
//    「major 가 하나라도 있으면 fail, minor 만 있으면 두 개 이상(결함 항목 수)일 때 fail」(기준서의 「두 개 이상이면 fail 권장」을 규칙으로).
//    결함이 없고 검수자가 na 라 적은 칸만 na, 나머지는 pass. 칸 배정: E→evidence · C→distractors · H→clues · L→language ·
//    X1 은 where 뿌리로(answer_locus→evidence · choice_analysis→distractors · solve_procedure/hint→clues · 그 밖→language).
//
// 갈림(C 로 보내는 것): 같은 결함 키를 ⓐ 한쪽만 major 로 적었다 ⓑ 둘 다 적었는데 심각도가 다르다.
// 한쪽만 minor 로 적은 것은 C 로 보내지 않고 **미확정**으로 따로 센다(리드 지시 범위 — 보고에 수를 적는다).
// 확정 결함 = 두 검수자가 같은 심각도로 적은 키 + C 가 defect:true 로 판정한 키(심각도는 C 의 것).
// 가중 비율 = Σ(층 가중치 × 그 층 결함 문항) ÷ Σ(층 가중치 × 그 층 표본) — 층 가중치는 manifest.strata[].weight.
// 전수 검색 대상 = 확정 결함 가중 비율 ≥ 5% 또는 표본 3문항 이상인 코드(REVIEW_GUIDE §5).
//
// 실행: node scripts/csat/work-f/a2-tally.mjs [--dir D:/workspace/projects/_workspace-materials/work-f-data/research/a2] [--check-only]
//   --check-only  형식 검사만 — 일치도 · 갈린 문항 · 결함 비율을 **계산하지도 출력하지도 않고** 파일도 쓰지 않는다.
//                 검수 도중 검수자가 자기 출력을 점검할 때 쓴다(다른 검수자 결과가 보이면 독립성이 깨진다).
//                 --reviewer A|B|C 를 주면 그 검수자 출력만 검사한다.
//   --help        사용법만 출력하고 끝난다(아무것도 읽지 않는다).
// 모르는 인자는 사용법과 함께 exit 2 — 잘못 친 옵션으로 전체 집계가 화면에 나오지 않게 한다.
// 재실행 안전(출력 네 파일만 새로 쓴다). 출력 형식이 어긋난 파일이 있으면 목록을 내고 exit 1.

import fs from 'node:fs'
import path from 'node:path'

const USAGE = `사용법: node scripts/csat/work-f/a2-tally.mjs [--dir <a2 폴더>] [--check-only [--reviewer A|B|C]] [--help]
  (옵션 없음)    전체 집계 — tally.json · disagreements.json 을 쓴다(검수가 모두 끝난 뒤 리드가 돌린다)
  --check-only   형식 검사만(집계 · 일치도 출력 없음 · 파일 쓰기 없음)
  --reviewer X   --check-only 와 함께 — 그 검수자 출력만 검사
  --help         이 안내`
const argv = process.argv.slice(2)
const KNOWN_FLAGS = new Set(['--check-only', '--help', '-h'])
const WITH_VALUE = new Set(['--dir', '--reviewer'])
for (let i = 0; i < argv.length; i += 1) {
  if (WITH_VALUE.has(argv[i])) {
    if (argv[i + 1] === undefined || argv[i + 1].startsWith('-')) {
      console.error(`${argv[i]} 뒤에 값이 없다\n${USAGE}`)
      process.exit(2)
    }
    i += 1
  } else if (!KNOWN_FLAGS.has(argv[i])) {
    console.error(`모르는 인자: ${argv[i]}\n${USAGE}`)
    process.exit(2)
  }
}
if (argv.includes('--help') || argv.includes('-h')) {
  console.log(USAGE)
  process.exit(0)
}
const CHECK_ONLY = argv.includes('--check-only')
const ri = argv.indexOf('--reviewer')
const ONLY_REVIEWER = ri >= 0 ? argv[ri + 1] : null
if (ONLY_REVIEWER && !['A', 'B', 'C'].includes(ONLY_REVIEWER)) {
  console.error(`--reviewer 는 A · B · C 중 하나: ${ONLY_REVIEWER}`)
  process.exit(2)
}
if (ONLY_REVIEWER && !CHECK_ONLY) {
  console.error('--reviewer 는 --check-only 와 함께만 쓴다(전체 집계는 세 검수자를 모두 읽는다)')
  process.exit(2)
}
const di = argv.indexOf('--dir')
const DIR = path.resolve(di >= 0 ? argv[di + 1] : 'D:/workspace/projects/_workspace-materials/work-f-data/research/a2')
const CHECKS = ['evidence', 'distractors', 'clues', 'language']
const CODES = new Set(['E0', 'E1', 'E2', 'E3', 'E4', 'C0', 'C1', 'C2', 'C3', 'C4', 'C5', 'C6', 'H1', 'H2', 'H3', 'H4', 'L1', 'L2', 'L3', 'L4', 'X1'])
const VERDICT = new Set(['pass', 'fail', 'na'])
const SEV_RANK = { minor: 1, major: 2 }

const readJson = (p) => JSON.parse(fs.readFileSync(p, 'utf8'))
const manifest = readJson(path.join(DIR, 'manifest.json'))
const expected = new Map()
for (const f of fs.readdirSync(path.join(DIR, 'packets')).filter((x) => /^packet-\d+\.json$/.test(x)).sort()) {
  const p = readJson(path.join(DIR, 'packets', f))
  for (const it of p.items) expected.set(it.item_id, { packet: p.packet, version: it.analysis_version, type_id: it.type_id })
}
const weightOf = new Map(manifest.strata.map((s) => [s.type_id, s.weight]))

/** where 의 첫 마디 — `choice_analysis[n=3].how_to_reject` → `choice_analysis[n=3]` */
const whereRoot = (where) => String(where ?? '').split('.')[0].trim() || '(위치 없음)'
/** 결함 키 — X1 만 위치 뿌리로 가른다 */
const defectKey = (d) => (d.code === 'X1' ? `X1@${whereRoot(d.where)}` : d.code)
/** 결함이 속하는 칸 */
function columnOf(d) {
  const c = d.code[0]
  if (c === 'E') return 'evidence'
  if (c === 'C') return 'distractors'
  if (c === 'H') return 'clues'
  if (c === 'L') return 'language'
  const r = whereRoot(d.where)
  if (r.startsWith('answer_locus')) return 'evidence'
  if (r.startsWith('choice_analysis')) return 'distractors'
  if (r.startsWith('solve_procedure') || r.startsWith('hint')) return 'clues'
  return 'language'
}
/** 기준서 §3 문구 하나로 다시 계산한 칸 판정 */
function unifiedChecks(item) {
  const out = {}
  for (const col of CHECKS) {
    const ds = (item.defects ?? []).filter((d) => columnOf(d) === col)
    if (ds.some((d) => d.severity === 'major') || ds.filter((d) => d.severity === 'minor').length >= 2) out[col] = 'fail'
    else if (!ds.length && item.checks?.[col] === 'na') out[col] = 'na'
    else out[col] = 'pass'
  }
  return out
}
/** 문항 하나의 결함 키 → { severity(큰 쪽), entries } */
function keysOf(item) {
  const m = new Map()
  for (const d of item.defects ?? []) {
    const k = defectKey(d)
    const cur = m.get(k) ?? { severity: 'minor', entries: [] }
    if (SEV_RANK[d.severity] > SEV_RANK[cur.severity]) cur.severity = d.severity
    cur.entries.push(d)
    m.set(k, cur)
  }
  return m
}

const problems = []
/** reviewer → item_id → 출력 */
const byReviewer = { A: new Map(), B: new Map() }
const sessions = {}
for (const rid of Object.keys(byReviewer)) {
  if (ONLY_REVIEWER && rid !== ONLY_REVIEWER) continue // 다른 검수자 폴더는 열지도 않는다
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

// ── 제3 판정 C — 갈린 결함 키마다 하나의 결정 ───────────────────────────
const cDecisions = new Map()
let cReviewer = null
const cFile = path.join(DIR, 'out', 'C', 'decisions.json')
if ((!ONLY_REVIEWER || ONLY_REVIEWER === 'C') && fs.existsSync(cFile)) {
  try {
    const o = readJson(cFile)
    cReviewer = o.reviewer ?? null
    if (o.reviewer?.id !== 'C') problems.push(`C/decisions.json: reviewer.id=${o.reviewer?.id}`)
    if (o.reviewer?.kind !== 'ai') problems.push('C/decisions.json: reviewer.kind 는 "ai"')
    for (const dc of o.decisions ?? []) {
      const at = `C ${dc.pair_id}`
      const exp = expected.get(dc.item_id)
      if (!exp) { problems.push(`${at}: 표본에 없는 문항`); continue }
      if (dc.pair_id !== `${dc.item_id}|${dc.key}`) problems.push(`${at}: pair_id 는 「item_id|key」`)
      if (dc.analysis_version !== exp.version) problems.push(`${at}: 판본 ${dc.analysis_version} ≠ 묶음 ${exp.version}`)
      if (typeof dc.defect !== 'boolean') problems.push(`${at}: defect 는 true/false`)
      if (dc.defect === true && !['major', 'minor'].includes(dc.severity)) problems.push(`${at}: defect=true 면 severity major/minor`)
      if (dc.defect === false && dc.severity != null) problems.push(`${at}: defect=false 면 severity null`)
      if (!dc.reason || String(dc.reason).length < 20) problems.push(`${at}: reason 20자 이상`)
      if (cDecisions.has(dc.pair_id)) problems.push(`${at}: 같은 키를 두 번 판정했다`)
      cDecisions.set(dc.pair_id, dc)
    }
    for (const s of [...(sessions.A ?? []), ...(sessions.B ?? [])]) if (o.reviewer?.session === s) problems.push(`C 가 A/B 와 같은 세션(${s}) — 독립 판정이 아니다`)
  } catch (e) {
    problems.push(`C/decisions.json: JSON 아님 — ${e.message}`)
  }
}

const shared = [...(sessions.A ?? [])].filter((s) => sessions.B?.has(s))
if (shared.length) problems.push(`A·B 가 같은 세션(${shared.join(', ')}) — 독립 검수가 아니다`)
const pending = []
for (const rid of ['A', 'B']) {
  if (ONLY_REVIEWER && rid !== ONLY_REVIEWER) continue
  const missing = [...expected.keys()].filter((id) => !byReviewer[rid].has(id))
  if (!byReviewer[rid].size || !missing.length) continue
  // 검수 도중의 형식 검사에서는 아직 안 쓴 묶음이 결함이 아니다 — 남은 수만 알린다
  if (CHECK_ONLY) pending.push(`${rid}: 아직 ${missing.length}문항 남음`)
  else problems.push(`${rid}: ${missing.length}문항 미검수(첫 5: ${missing.slice(0, 5).join(', ')})`)
}

// ── 형식 검사만 — 일치도 · 갈림 · 결함 비율은 계산하지 않고 파일도 쓰지 않는다 ─────────
if (CHECK_ONLY) {
  const seen = Object.entries(byReviewer).filter(([, m]) => m.size).map(([k, m]) => `${k} ${m.size}문항`)
  if (cDecisions.size) seen.push(`C ${cDecisions.size}결정`)
  console.log(`형식 검사만 · 표본 ${expected.size} · 읽은 출력: ${seen.join(' · ') || '없음'}`)
  for (const p of pending) console.log(`  ${p}`)
  if (problems.length) {
    console.log(`형식 문제 ${problems.length}건:`)
    for (const p of problems.slice(0, 30)) console.log('  ' + p)
    process.exit(1)
  }
  console.log('형식 문제 없음')
  process.exit(0)
}

// ── 칸 판정 일치(보조 지표) — 검수자가 적은 값 · 기준서 한 규칙으로 다시 계산한 값 ────────
function kappa(pairs, cats) {
  const n = pairs.length
  if (!n) return { n: 0, agree: null, kappa: null }
  const agree = pairs.filter(([a, b]) => a === b).length / n
  const pe = cats.reduce((s, c) => s + (pairs.filter(([a]) => a === c).length / n) * (pairs.filter(([, b]) => b === c).length / n), 0)
  return { n, agree: +agree.toFixed(4), kappa: pe === 1 ? 1 : +((agree - pe) / (1 - pe)).toFixed(4) }
}
const both = [...expected.keys()].filter((id) => byReviewer.A.has(id) && byReviewer.B.has(id))
const VCATS = ['pass', 'fail', 'na']
const unified = { A: new Map(), B: new Map() }
for (const rid of ['A', 'B']) for (const [id, it] of byReviewer[rid]) unified[rid].set(id, unifiedChecks(it))
const failCount = (rid, src) => Object.fromEntries(CHECKS.map((c) => [c, [...src[rid].values()].filter((v) => (v.checks ?? v)[c] === 'fail').length]))
const columnAgreement = {
  rule: '기준서 §3 — major 1개 이상 또는 minor 2개 이상(같은 칸의 결함 항목 수)이면 fail · 결함 없고 검수자가 na 라 적은 칸만 na',
  as_written: Object.fromEntries(CHECKS.map((c) => [c, kappa(both.map((id) => [byReviewer.A.get(id).checks[c], byReviewer.B.get(id).checks[c]]), VCATS)])),
  unified: Object.fromEntries(CHECKS.map((c) => [c, kappa(both.map((id) => [unified.A.get(id)[c], unified.B.get(id)[c]]), VCATS)])),
  fail_items_as_written: { A: both.filter((id) => byReviewer.A.get(id).overall === 'fail').length, B: both.filter((id) => byReviewer.B.get(id).overall === 'fail').length },
  fail_items_unified: { A: both.filter((id) => CHECKS.some((c) => unified.A.get(id)[c] === 'fail')).length, B: both.filter((id) => CHECKS.some((c) => unified.B.get(id)[c] === 'fail')).length },
  fail_by_column_as_written: { A: failCount('A', byReviewer), B: failCount('B', byReviewer) },
  fail_by_column_unified: { A: failCount('A', unified), B: failCount('B', unified) },
}

// ── 결함 키 단위 일치(주 지표) · 갈림 ─────────────────────────────────
const pairs = [] // { item_id, key, a, b, status }
for (const id of both) {
  const ka = keysOf(byReviewer.A.get(id))
  const kb = keysOf(byReviewer.B.get(id))
  for (const key of new Set([...ka.keys(), ...kb.keys()])) {
    const a = ka.get(key) ?? null
    const b = kb.get(key) ?? null
    let status
    if (a && b) status = a.severity === b.severity ? 'agreed' : 'severity_split'
    else {
      const one = a ?? b
      status = one.severity === 'major' ? 'one_side_major' : 'one_side_minor'
    }
    pairs.push({ item_id: id, key, code: key.split('@')[0], a, b, status })
  }
}
const sum = (xs) => xs.length
const codeAgreement = {}
for (const code of [...CODES].sort()) {
  const ps = pairs.filter((p) => p.code === code)
  if (!ps.length) continue
  const itemsA = new Set(ps.filter((p) => p.a).map((p) => p.item_id))
  const itemsB = new Set(ps.filter((p) => p.b).map((p) => p.item_id))
  codeAgreement[code] = {
    A: itemsA.size,
    B: itemsB.size,
    both: [...itemsA].filter((x) => itemsB.has(x)).length,
    jaccard: +(ps.filter((p) => p.a && p.b).length / ps.length).toFixed(4),
    kappa: kappa(both.map((id) => [itemsA.has(id) ? 'y' : 'n', itemsB.has(id) ? 'y' : 'n']), ['y', 'n']).kappa,
  }
}
const majorPairs = pairs.filter((p) => p.a?.severity === 'major' || p.b?.severity === 'major')
const keyAgreement = {
  unit: '문항 × 결함 키(코드 · X1 은 위치 뿌리까지)',
  pairs_union: pairs.length,
  both: sum(pairs.filter((p) => p.a && p.b)),
  only_A: sum(pairs.filter((p) => p.a && !p.b)),
  only_B: sum(pairs.filter((p) => !p.a && p.b)),
  jaccard: pairs.length ? +(pairs.filter((p) => p.a && p.b).length / pairs.length).toFixed(4) : null,
  major_union: majorPairs.length,
  major_both: sum(majorPairs.filter((p) => p.a?.severity === 'major' && p.b?.severity === 'major')),
  major_jaccard: majorPairs.length ? +(majorPairs.filter((p) => p.a?.severity === 'major' && p.b?.severity === 'major').length / majorPairs.length).toFixed(4) : null,
  by_status: pairs.reduce((m, p) => ((m[p.status] = (m[p.status] ?? 0) + 1), m), {}),
  by_code: codeAgreement,
}

const toC = pairs.filter((p) => p.status === 'one_side_major' || p.status === 'severity_split')
const disagreements = toC.map((p) => ({
  pair_id: `${p.item_id}|${p.key}`,
  item_id: p.item_id,
  analysis_version: expected.get(p.item_id).version,
  packet: expected.get(p.item_id).packet,
  key: p.key,
  code: p.code,
  status: p.status,
  A: p.a ? { severity: p.a.severity, entries: p.a.entries } : null,
  B: p.b ? { severity: p.b.severity, entries: p.b.entries } : null,
  decided: cDecisions.has(`${p.item_id}|${p.key}`),
}))
// 한쪽만 minor 로 적은 키(미확정)도 리드가 C 에 맡기기로 하면 decisions.json 에 함께 올 수 있다 — 그때는 C 판정으로 확정한다
const decidable = new Set(pairs.filter((p) => p.status !== 'agreed').map((p) => `${p.item_id}|${p.key}`))
for (const id of cDecisions.keys()) if (!decidable.has(id)) problems.push(`C ${id}: 갈린 결함 목록에 없는 키를 판정했다`)

// ── 확정 결함 · 비율 ────────────────────────────────────────────────
const confirmed = [] // { item_id, key, code, severity, by }
for (const p of pairs) {
  if (p.status === 'agreed') confirmed.push({ item_id: p.item_id, key: p.key, code: p.code, severity: p.a.severity, by: 'A+B', entries: [...p.a.entries, ...p.b.entries] })
  else {
    const dc = cDecisions.get(`${p.item_id}|${p.key}`)
    if (dc?.defect === true) confirmed.push({ item_id: p.item_id, key: p.key, code: p.code, severity: dc.severity, by: 'C', c_reason: dc.reason, entries: [...(p.a?.entries ?? []), ...(p.b?.entries ?? [])] })
  }
}
const cPending = toC.filter((p) => !cDecisions.has(`${p.item_id}|${p.key}`)).length
const totalWeight = both.reduce((s, id) => s + (weightOf.get(expected.get(id).type_id) ?? 0), 0)
const rateOf = (ids) => {
  const w = [...ids].reduce((s, id) => s + (weightOf.get(expected.get(id).type_id) ?? 0), 0)
  return { items: ids.size, simple_rate: both.length ? +(ids.size / both.length).toFixed(4) : null, weighted_rate: totalWeight ? +(w / totalWeight).toFixed(4) : null, w }
}
const rates = {}
for (const code of [...CODES].sort()) {
  const hit = confirmed.filter((c) => c.code === code)
  const unconfirmedMinor = pairs.filter((p) => p.code === code && p.status === 'one_side_minor' && !cDecisions.has(`${p.item_id}|${p.key}`)).length
  const undecided = toC.filter((p) => p.code === code && !cDecisions.has(`${p.item_id}|${p.key}`)).length
  if (!hit.length && !unconfirmedMinor && !undecided) continue
  const ids = new Set(hit.map((c) => c.item_id))
  const majorIds = new Set(hit.filter((c) => c.severity === 'major').map((c) => c.item_id))
  const r = rateOf(ids)
  const byType = {}
  for (const id of ids) byType[expected.get(id).type_id] = (byType[expected.get(id).type_id] ?? 0) + 1
  rates[code] = {
    items: r.items,
    major_items: majorIds.size,
    simple_rate: r.simple_rate,
    weighted_rate: r.weighted_rate,
    by_type: byType,
    pending_c: undecided,
    unconfirmed_one_side_minor: unconfirmedMinor,
    full_search: ids.size >= 3 || (totalWeight > 0 && r.w / totalWeight >= 0.05),
  }
}
const anyDefect = new Set(confirmed.map((c) => c.item_id))
const anyMajor = new Set(confirmed.filter((c) => c.severity === 'major').map((c) => c.item_id))

const tally = {
  dir: DIR,
  sample: expected.size,
  judged: both.length,
  reviewers: { A: byReviewer.A.size, B: byReviewer.B.size, C_decisions: cDecisions.size, C: cReviewer },
  status: cPending ? `제3 판정 대기 — 갈린 결함 ${toC.length} 중 ${cPending} 미판정(확정 결함 비율은 아직 최종이 아니다)` : '최종',
  key_agreement: keyAgreement,
  column_agreement: columnAgreement,
  disagreements_to_c: toC.length,
  confirmed_defects: confirmed.length,
  confirmed_items: { any: rateOf(anyDefect), major: rateOf(anyMajor) },
  rates,
  full_search_codes: Object.entries(rates).filter(([, r]) => r.full_search).map(([c]) => c),
  low_agreement_codes: Object.entries(codeAgreement).filter(([, k]) => k.kappa != null && k.kappa < 0.6 && k.A + k.B >= 4).map(([c]) => c),
  problems,
}
fs.writeFileSync(path.join(DIR, 'tally.json'), JSON.stringify(tally, null, 2))
fs.writeFileSync(path.join(DIR, 'disagreements.json'), JSON.stringify(disagreements, null, 2))
fs.writeFileSync(path.join(DIR, 'confirmed.json'), JSON.stringify(confirmed.map((c) => ({ ...c, analysis_version: expected.get(c.item_id).version, type_id: expected.get(c.item_id).type_id })), null, 2))
fs.writeFileSync(path.join(DIR, 'minor-unconfirmed.json'), JSON.stringify(pairs.filter((p) => p.status === 'one_side_minor').map((p) => ({
  pair_id: `${p.item_id}|${p.key}`, item_id: p.item_id, analysis_version: expected.get(p.item_id).version, packet: expected.get(p.item_id).packet,
  key: p.key, code: p.code, status: p.status,
  A: p.a ? { severity: p.a.severity, entries: p.a.entries } : null, B: p.b ? { severity: p.b.severity, entries: p.b.entries } : null,
  decided: cDecisions.has(`${p.item_id}|${p.key}`),
})), null, 2))
console.log(`표본 ${expected.size} · 판정 ${both.length} · A ${byReviewer.A.size} · B ${byReviewer.B.size} · C 결정 ${cDecisions.size} · C 로 갈 결함 ${toC.length}(미판정 ${cPending})`)
console.log('결함 키 일치:', JSON.stringify({ union: keyAgreement.pairs_union, both: keyAgreement.both, only_A: keyAgreement.only_A, only_B: keyAgreement.only_B, jaccard: keyAgreement.jaccard, major_jaccard: keyAgreement.major_jaccard }))
console.log('칸별 일치(기준서 규칙으로 다시 계산):', JSON.stringify(Object.fromEntries(Object.entries(columnAgreement.unified).map(([k, v]) => [k, v.kappa]))))
console.log('전수 검색 대상:', tally.full_search_codes.join(', ') || '없음', cPending ? '(C 판정 전 — 잠정)' : '')
if (problems.length) {
  console.log(`형식 문제 ${problems.length}건:`)
  for (const p of problems.slice(0, 30)) console.log('  ' + p)
  process.exit(1)
}

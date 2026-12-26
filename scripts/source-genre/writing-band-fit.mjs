// scripts/source-genre/writing-band-fit.mjs
//
// 집필 글 띠 쏠림 셈(지시판 21:44) — W(작업 G) 가 원장 · 띠를 낸 자체 집필 글(source original · 작업 E e8 · 순서 주문 · P4R) 전부를
//   유형 × 목표 띠 × 판정 띠(잣대 2.1) 표와 축별 측정 중앙(G 측정기 = BANDS.json 과 같은 자)으로 센다. 기출 범위(BANDS 산문 백분위)와 견줘
//   유형 × 띠마다 어느 축이 어느 쪽(높음 · 낮음)으로 어긋나는지 낸다.
// 입력(읽기만): G 의 out/exam-band/candidates-<무리>.ndjson(측정값 · 이미 G 가 같은 측정기로 잰 값) · v21-judge-<무리>-*.ndjson(띠 판정)
//   · DB library_articles.composed_spec(목표 유형 · 목표 수준 — e8: target_type · target_level / P4R: slot.item_type · slot.band / 순서 주문: order)
// 출력: scripts/source-genre/work/writing-band-fit/writing-band-fit.json(표 · 중앙 · 어긋남) — 원문 없음(수치 · id 만).
// 실행(cwd = D:/workspace/projects/vocaflow/main):
//   pnpm dlx tsx D:/workspace/projects/vocaflow/worktrees/Vocaflow-source-admin/scripts/source-genre/writing-band-fit.mjs

import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { selectIn, serviceDb, writeJson } from '../textbook/_bank.mjs'
import { BANDS_KEY, FIT_AXES } from './_seed-rewrite.mjs'
import { applyAxes } from './_band-fit-axes.mjs'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const G = process.env.G_CENSUS_DIR ?? 'D:/workspace/projects/vocaflow/materials/vocaflow-csat-redesign-20261114/_g/census'
const EB = path.join(G, 'out/exam-band')
const nd = (f) => fs.readFileSync(f, 'utf8').split(/\r?\n/).filter(Boolean).map((l) => JSON.parse(l))
const BANDS = JSON.parse(fs.readFileSync(path.join(EB, 'BANDS.json'), 'utf8')).bands

const WRITTEN = /^(newtext-|p4r-|order-)/
const groups = fs.readdirSync(EB).map((n) => n.match(/^candidates-(.+)\.ndjson$/)?.[1]).filter((g) => g && WRITTEN.test(g))
const cands = []
for (const g of groups) for (const c of nd(path.join(EB, `candidates-${g}.ndjson`))) if (c.source === 'original') cands.push({ ...c, group: g })
const judged = new Map()
for (const f of fs.readdirSync(EB).filter((n) => /^v21-judge-.*\.ndjson$/.test(n))) for (const j of nd(path.join(EB, f))) if (!judged.has(j.key)) judged.set(j.key, j)

// --no-db: DB 를 읽지 않고 지난 실행의 칸(work/writing-band-fit/writing-band-fit.json cells)을 그대로 쓰고 W 실측 보정만 다시 얹는다(DB 조회가 막힌 때).
const NO_DB = process.argv.includes('--no-db')
const PRIOR_FILE = path.join(ROOT, 'scripts/source-genre/work/writing-band-fit/writing-band-fit.json')
let specs = new Map()
if (!NO_DB) {
  const db = await serviceDb()
  const ids = [...new Set(cands.map((c) => c.article_id))]
  specs = new Map((await selectIn(db, 'library_articles', 'id, source_id, composed_spec', 'id', ids)).map((r) => [r.id, r]))
}

// 목표 유형 · 띠 이름 맞추기(작업 E 의 target_type · P4R 의 item_type → 공장 유형 이름)
const TYPE = { insertion: 'insert', insert: 'insert', order: 'order_choice', order_choice: 'order_choice', blank: 'blank', purpose: 'purpose', mood: 'mood', emotion: 'mood', implication: 'implication', irrelevant: 'irrelevant', topic: 'topic', main_point: 'main_point', claim: 'claim', title: 'title', summary: 'summary', reference: 'long_reference', long_reference: 'long_reference', content_match: 'content_match', gist: 'main_point' }
const LEVEL_BAND = { H1: 'hak1', H2: 'hak2', H3: 'top', M1: 'below', M2: 'below' }
function targetOf(row, group) {
  const s = row?.composed_spec ?? {}
  if (s.route === 'P4R') return { type: TYPE[s.slot?.item_type] ?? s.slot?.item_type, band: s.slot?.band, route: 'P4R' }
  const t = s.target_type ?? s.order?.target_type ?? (/order/.test(group) ? 'order' : null)
  const lvl = s.target_level ?? s.order?.level ?? s.level ?? null
  return { type: TYPE[t] ?? t ?? 'unknown', band: LEVEL_BAND[lvl] ?? lvl ?? 'unknown', route: /^order-|newtext-order/.test(group) ? 'order' : 'e8' }
}

const med = (xs) => { const s = xs.filter((x) => typeof x === 'number').sort((a, b) => a - b); return s.length ? s[Math.floor((s.length - 1) / 2)] : null }
const r3 = (x) => (x == null ? null : Math.round(x * 1000) / 1000)
const cells = new Map()
let noJudge = 0
for (const c of cands) {
  const j = judged.get(`${c.group}|${c.article_id}|${c.span_index}`)
  if (!j) { noJudge++; continue }
  const t = targetOf(specs.get(c.article_id), c.group)
  const key = `${t.type}|${t.band}`
  const cell = cells.get(key) ?? cells.set(key, { type: t.type, target_band: t.band, routes: {}, judged: {}, rows: [] }).get(key)
  cell.routes[t.route] = (cell.routes[t.route] ?? 0) + 1
  cell.judged[j.band] = (cell.judged[j.band] ?? 0) + 1
  cell.rows.push({ ...Object.fromEntries(FIT_AXES.map((k) => [k, c[k]])), words: c.words, j_abstraction: j.abstraction, j_syntax: j.syntax, j_vocab: j.vocab, j_inference: j.inference })
}


// ── 기준 ── 유형 × 띠 기출 범위(BANDS.by_type · 없으면 띠 산문 전체) · 판정 축 기준(자체 집필이 아닌 글의 v21 판정 · 띠별 평균)
const TYPE_KO = { order_choice: '순서', insert: '넣기', blank: '빈칸', implication: '함축', topic: '주제', main_point: '요지', claim: '주장', title: '제목', summary: '요약', irrelevant: '무관한 문장', purpose: '목적', mood: '심경', long_reference: '장문', content_match: '내용 일치' }
const TABLE_AXES = ['sent_mean', 'vl_avg', 'hard_ratio', 'clauses_per_sent', 'passive_per_sent', 'abstract_ratio', 'concepts_per_sent']
const AXIS_KO = { sent_mean: '문장 길이', vl_avg: '낱말 수준', hard_ratio: '수준 6+ 비율', clauses_per_sent: '문장당 절', passive_per_sent: '문장당 수동', abstract_ratio: '추상 명사', concepts_per_sent: '문장당 개념' }
const J_AXES = ['abstraction', 'syntax', 'vocab', 'inference']
const J_KO = { abstraction: '추상도', syntax: '구문', vocab: '어휘', inference: '추론' }
const pool = {}
for (const [key, j] of judged) if (!WRITTEN.test(key.split('|')[0]) && typeof j.vocab === 'number') (pool[j.band] ??= []).push(j)
const jRef = Object.fromEntries(['hak1', 'hak2', 'top'].map((b) => [b, Object.fromEntries(J_AXES.map((a) => [a, r3((pool[b] ?? []).reduce((s, j) => s + j[a], 0) / Math.max(1, (pool[b] ?? []).length))]))]))
const examRange = (type, band) => {
  const B = BANDS[BANDS_KEY[band]]
  const t = B?.by_type?.[TYPE_KO[type]]
  return { src: t && t.n >= 15 ? `기출 ${TYPE_KO[type]} ${t.n}편` : `기출 산문 전체(${TYPE_KO[type] ?? type} 표본 부족)`, p: t && t.n >= 15 ? t : B?.prose }
}

const out = []
for (const cell of [...cells.values()].sort((a, b) => a.type.localeCompare(b.type) || a.target_band.localeCompare(b.target_band))) {
  const n = cell.rows.length
  const medians = Object.fromEntries([...FIT_AXES, 'words', ...J_AXES.map((a) => `j_${a}`)].map((k) => [k, r3(med(cell.rows.map((r) => r[k])))]))
  const means = Object.fromEntries(J_AXES.map((a) => [a, r3(cell.rows.reduce((s, r) => s + (r[`j_${a}`] ?? 0), 0) / n)]))
  const hit = cell.judged[cell.target_band] ?? 0
  const row = { type: cell.type, target_band: cell.target_band, n, routes: cell.routes, judged: cell.judged, hit_rate: r3(hit / n), medians, judge_means: means }
  if (jRef[cell.target_band]) {
    const ex = examRange(cell.type, cell.target_band)
    row.exam = { src: ex.src, ranges: Object.fromEntries(TABLE_AXES.map((k) => [k, Array.isArray(ex.p?.[k]) ? [r3(ex.p[k][1]), r3(ex.p[k][2]), r3(ex.p[k][3])] : null])) }
    row.axis_drift = TABLE_AXES.flatMap((k) => { const r = row.exam.ranges[k]; const v = medians[k]; if (!r || v == null) return []; return v > r[2] ? [{ axis: k, dir: 'down', median: v, iqr: [r[0], r[2]] }] : v < r[0] ? [{ axis: k, dir: 'up', median: v, iqr: [r[0], r[2]] }] : [] })
    row.judge_drift = J_AXES.flatMap((a) => { const d = means[a] - jRef[cell.target_band][a]; return Math.abs(d) >= 0.4 ? [{ axis: a, dir: d > 0 ? 'down' : 'up', mean: means[a], ref: jRef[cell.target_band][a], diff: r3(d) }] : [] })
  }
  out.push(row)
}
if (NO_DB) out.splice(0, out.length, ...JSON.parse(fs.readFileSync(PRIOR_FILE, 'utf8')).cells)

// ── W 실측 보정(지시판 23:44) ── W 의 집필 주문 라운드(_f/W_order-<주문>[-rN]-ids.json)마다 G 의 측정 · 띠 판정으로 적중을 센다(DB 없음).
// 목표 띠는 주문마다 W 기록(NOW_W · STATUS_W)에서 옮긴 writing-band-fit.orders.json — 거기 없는 주문은 세지 않는다.
// 적중 80% 이상 · 4편 이상인 라운드(성공 라운드)의 축 중앙이 표의 지시와 반대쪽 기출 범위 밖이면(내리라는데 성공 글은 위 · 올리라는데 성공 글은 아래)
// 그 지시를 뗀다 — 그 축을 따르면 실제로 맞은 글에서 멀어진다. 뗀 축은 칸의 w_dropped 에 근거와 함께 남긴다.
const W_DIR = process.env.W_DIR ?? 'D:/workspace/projects/vocaflow/materials/vocaflow-csat-redesign-20261114/_f'
const ORDERS = JSON.parse(fs.readFileSync(path.join(ROOT, 'scripts/source-genre/writing-band-fit.orders.json'), 'utf8')).orders
const W_TYPE = { mood: 'mood', purpose: 'purpose', insert: 'insert', order: 'order_choice', reference: 'long_reference', refer: 'long_reference', long_reference: 'long_reference' }
const wRounds = []
for (const f of fs.existsSync(W_DIR) ? fs.readdirSync(W_DIR).filter((n) => /^W_order-.+-ids\.json$/.test(n)).sort() : []) {
  const name = f.slice('W_order-'.length, -'-ids.json'.length)
  const band = ORDERS[name.split('-')[0]]?.band
  if (!band) continue
  const group = `newtext-order-${name}`
  const idsj = JSON.parse(fs.readFileSync(path.join(W_DIR, f), 'utf8'))
  const type = W_TYPE[idsj.rows?.[0]?.bank_type] ?? idsj.rows?.[0]?.bank_type
  const cf = path.join(EB, `candidates-${group}.ndjson`)
  if (!fs.existsSync(cf)) continue
  const rows = nd(cf).map((c) => ({ c, j: judged.get(`${group}|${c.article_id}|${c.span_index}`) })).filter((x) => x.j)
  if (!rows.length) continue
  const dist = {}
  for (const x of rows) dist[x.j.band] = (dist[x.j.band] ?? 0) + 1
  wRounds.push({ round: name, type, band, n: rows.length, judged: dist, hit_rate: r3((dist[band] ?? 0) / rows.length), medians: Object.fromEntries(TABLE_AXES.map((k) => [k, r3(med(rows.map((x) => x.c[k])))])) })
}

// ── 유형 × 띠 집필 맞춤 표(_seed-rewrite bandGuidance 가 읽는다) ── 표본 10편 이상인 목표 띠 칸만 · 목표 범위 = 기출 IQR
// 적중 80% 이상 칸은 판정 축 지시를 붙이지 않는다 — 이미 띠에 맞는데 판정 평균 차이만으로 흔들면 적중을 잃는다(수치 축만 기출 IQR 로 다듬음).
const HIT_OK = 0.8
const GROUP = { purpose: 'practical', mood: 'narrative', long_reference: 'narrative' }
const table = {}
for (const r of out.filter((x) => x.exam && x.n >= 10)) {
  (table[r.type] ??= {})[r.target_band] = {
    n: r.n, hit_rate: r.hit_rate, judged: r.judged, exam_src: r.exam.src,
    targets: Object.fromEntries(TABLE_AXES.filter((k) => r.exam.ranges[k]).map((k) => [k, [r.exam.ranges[k][0], r.exam.ranges[k][2]]])),
    raise: [...r.axis_drift.filter((d) => d.dir === 'up').map((d) => d.axis), ...(r.hit_rate >= HIT_OK ? [] : r.judge_drift).filter((d) => d.dir === 'up').map((d) => `judge_${d.axis}`)],
    lower: [...r.axis_drift.filter((d) => d.dir === 'down').map((d) => d.axis), ...(r.hit_rate >= HIT_OK ? [] : r.judge_drift).filter((d) => d.dir === 'down').map((d) => `judge_${d.axis}`)],
    group: GROUP[r.type] ?? 'expository',
  }
}
const W_OK = { hit: 0.8, n: 4 }
for (const [type, bs] of Object.entries(table)) for (const [band, c] of Object.entries(bs)) {
  const rounds = wRounds.filter((w) => w.type === type && w.band === band)
  if (!rounds.length) continue
  c.w_rounds = rounds.map((w) => ({ round: w.round, n: w.n, hit_rate: w.hit_rate, judged: w.judged }))
  const ok = rounds.filter((w) => w.hit_rate >= W_OK.hit && w.n >= W_OK.n)
  if (!ok.length) continue
  const dropped = []
  const against = (axis, dir) => {
    const t = c.targets[axis]
    if (!t) return null
    const meds = ok.map((w) => w.medians[axis]).filter((v) => v != null)
    const m = med(meds)
    if (m == null) return null
    return (dir === 'down' && m > t[1]) || (dir === 'up' && m < t[0]) ? m : null
  }
  // 빗나간 라운드가 그 지시 방향 쪽으로 빗나갔으면(올리라는 칸에서 띠 아래로 떨어진 라운드가 있으면) 지시를 그대로 둔다 — 떼면 그쪽으로 다시 떨어진다.
  const RANK = { below: 0, hak1: 1, hak2: 2, top: 3, above: 4 }
  const side = (w) => Object.entries(w.judged).reduce((s, [b, n]) => s + Math.sign((RANK[b] ?? RANK[band]) - RANK[band]) * n, 0)
  const missed = rounds.filter((w) => w.hit_rate < W_OK.hit)
  const missedUnder = missed.some((w) => side(w) < 0)
  const missedOver = missed.some((w) => side(w) > 0)
  for (const [list, dir] of [['raise', 'up'], ['lower', 'down']]) {
    if ((dir === 'up' && missedUnder) || (dir === 'down' && missedOver)) continue
    c[list] = c[list].filter((axis) => {
      const m = axis.startsWith('judge_') ? null : against(axis, dir)
      if (m == null) return true
      dropped.push({ axis, was: list, ok_median: m, target: c.targets[axis], ok_rounds: ok.map((w) => w.round) })
      return false
    })
  }
  if (dropped.length) {
    c.w_dropped = dropped
    // 뗀 축은 기출 범위를 집필 목표로 내보내지 않는다(그 범위로 쓰면 맞은 글에서 멀어진다) — 범위는 w_dropped.target 에 남김
    for (const d of dropped) delete c.targets[d.axis]
  }
}
// ── 띠 맞음 축 보정(지시판 03:18) ── band-fit-axes.mjs 가 W 라운드 전량으로 잰 「맞은 글 / 벗어난 글」 축 차이 가운데
// 근거 강한 축(_band-fit-axes.mjs 규칙)만 raise · lower 에 반영한다. 대상 칸은 띠 맞음이 낮다고 짚은 칸만(BAND_FIT_AXES.md).
const AXES_FILE = path.join(ROOT, 'scripts/source-genre/work/band-fit-axes/band-fit-axes.json')
const AXES_CELLS = new Set(['mood|hak2', 'mood|top', 'purpose|hak2', 'purpose|top', 'order_choice|hak2'])
if (fs.existsSync(AXES_FILE)) {
  for (const res of JSON.parse(fs.readFileSync(AXES_FILE, 'utf8')).cells) {
    const c = table[res.type]?.[res.target]
    if (!c || !AXES_CELLS.has(`${res.type}|${res.target}`)) continue
    const { raise, lower, changes } = applyAxes(c, res)
    if (!changes.length) continue
    c.raise = raise
    c.lower = lower
    c.w_axes = { n: res.n, hit: res.hit, under: res.under, over: res.over, changes, strong: Object.fromEntries(Object.entries(res.axes).filter(([, v]) => v.strong).map(([k, v]) => [k, { dir: v.dir, hit_median: v.hit_median, miss_median: v.miss_median, hi: v.hi, lo: v.lo }])) }
    // 올리라는 축의 기출 범위 하한이 맞은 글 중앙보다 낮으면 그대로 둔다 — 범위는 바꾸지 않는다(지시 방향만).
  }
}

const tableFile = path.join(ROOT, 'scripts/source-genre/writing-band-fit.table.json')
writeJson(tableFile, { made_by: 'scripts/source-genre/writing-band-fit.mjs', at: new Date().toISOString(), judge_ref: jRef, axis_ko: AXIS_KO, judge_ko: J_KO, type_ko: TYPE_KO, table })

const dir = path.join(ROOT, 'scripts/source-genre/work/writing-band-fit')
writeJson(path.join(dir, 'writing-band-fit.json'), { at: new Date().toISOString(), groups, candidates: cands.length, no_judge: noJudge, judge_ref: jRef, cells: out })
console.log(JSON.stringify({ groups: groups.length, candidates: cands.length, no_judge: noJudge, cells: out.length, table_cells: Object.values(table).reduce((s, t) => s + Object.keys(t).length, 0), table: path.relative(ROOT, tableFile) }))

// ── 정본 문서 ── docs/source-admin/WRITING_BAND_FIT.md(이 스크립트가 다시 쓴다 · 손으로 고치지 않는다 — 고칠 곳은 이 스크립트 · 표 JSON 은 _seed-rewrite bandGuidance 가 읽는다)
const BAND_KO = { hak1: '고1(hak1)', hak2: '고2(hak2)', top: '고3·수능(top)' }
const f2 = (v) => (v == null ? '·' : Math.abs(v) >= 10 ? (Math.round(v * 10) / 10).toString() : (Math.round(v * 100) / 100).toString())
const axisName = (k) => (k.startsWith('judge_') ? `판정 ${J_KO[k.slice(6)]}` : AXIS_KO[k] ?? k)
const md = []
md.push('# 집필 글 띠 맞춤 표 (유형 × 띠)', '')
md.push(`> 생성: \`scripts/source-genre/writing-band-fit.mjs\` · ${new Date().toISOString().slice(0, 10)} — **손으로 고치지 않는다**(다시 돌리면 덮인다). 같은 표가 \`scripts/source-genre/writing-band-fit.table.json\` 으로 나가고, \`_seed-rewrite.mjs\` 의 \`bandGuidance(band, type)\` 가 그것을 읽어 집필 청크의 \`slot.band_fit\` 지시를 만든다.`, '')
md.push('## 무엇을 셌나', '')
md.push(`- 대상: 작업 W(G) 가 원장 · 잣대 2.1 띠를 낸 자체 집필 글(source original) ${cands.length}구간 · 무리 ${groups.length}(작업 E e8 · 순서 주문 · P4R). 목표 유형 · 목표 수준은 \`library_articles.composed_spec\`(e8: target_type · target_level H1/H2/H3 → hak1/hak2/top · P4R: slot).`)
md.push('- 측정: G 의 측정기(`census-band-features` · BANDS.json 과 같은 자)가 이미 잰 candidates 값. 기준 범위 = 그 유형 · 띠 기출 산문 지문의 25~75 백분위(`BANDS.by_type` · 표본 15편 미만이면 띠 산문 전체).')
md.push(`- 판정 축(1~5): 자체 집필이 아닌 글의 v21 판정 띠별 평균 — 고1 추상도 ${jRef.hak1.abstraction} · 구문 ${jRef.hak1.syntax} · 어휘 ${jRef.hak1.vocab} · 추론 ${jRef.hak1.inference} / 고2 ${jRef.hak2.abstraction} · ${jRef.hak2.syntax} · ${jRef.hak2.vocab} · ${jRef.hak2.inference} / 고3·수능 ${jRef.top.abstraction} · ${jRef.top.syntax} · ${jRef.top.vocab} · ${jRef.top.inference}. 우리 평균과 0.4 이상 차이면 올림 · 내림.`)
md.push('- 적중 80% 이상 칸은 판정 축 올림 · 내림을 붙이지 않는다(이미 맞는 띠를 흔들지 않음 · 수치 축만).')
md.push('- 수치 축 어긋남: 우리 중앙이 기출 75백분위 위 → 내림 · 25백분위 아래 → 올림.', '')
md.push('## 읽는 법 — 「수능 문체」를 띠 맞춤 안에서', '')
md.push('- **설명 · 논증 유형(주제 · 요지 · 제목 · 요약 · 빈칸 · 함축 · 순서 · 넣기)**: 목표보다 한 띠 위로 쏠린다(고1 목표 → 고2 · 고2 목표 → 고3·수능). 원인은 낱말이 아니라 **판정 추상도 · 추론**이 띠 기준보다 높은 것이다. 낱말 수준 · 6+ 비율은 오히려 기출보다 **낮은** 칸이 많다. → 지시: 낱말은 기출 밀도로 올리고(일반 학술어 · 전공어 아님), 추상도 · 추론 부담은 내린다(구체 사례 하나 · 요지 한 번 드러내기 · 연결어 밝히기). 이것이 「수능 문체」 = **풍부한 낱말 · 평이한 논리**다.')
md.push('- **서사 · 실용 유형(심경 · 목적 · 장문)**: 목표보다 아래로 쏠린다(고2·고3 심경 → 고1 · 고3 목적 → 고2). 낱말 수준 · 추상 명사 · 판정 네 축이 모두 낮다. → 지시: 기출 수준 묘사 어휘 · 감정 · 의도를 가리키는 추상 명사 몇 개 · 행동으로 드러내 독자가 한 걸음 추론하게.', '')
md.push('## 표', '')
md.push('칸 = 목표 유형 × 목표 띠(표본 10구간 이상). 「적중」 = 판정 띠가 목표 띠와 같은 비율. 범위 = 그 칸 기출 25–75 백분위(집필 목표).', '')
md.push('| 유형 | 목표 띠 | 표본 | 적중 | 판정 띠(수) | 올릴 축 | 내릴 축 | 문장 길이 | 낱말 수준 | 6+ 비율 | 절/문장 | 추상 명사 | 기준 |')
md.push('|---|---|---:|---:|---|---|---|---|---|---|---|---|---|')
for (const [type, bs] of Object.entries(table).sort()) for (const band of ['hak1', 'hak2', 'top']) {
  const c = bs[band]
  if (!c) continue
  const rng = (k) => (c.targets[k] ? `${f2(c.targets[k][0])}–${f2(c.targets[k][1])}` : '·')
  md.push(`| ${TYPE_KO[type] ?? type} | ${BAND_KO[band]} | ${c.n} | ${Math.round(c.hit_rate * 100)}% | ${Object.entries(c.judged).map(([b, n]) => `${b} ${n}`).join(' · ')} | ${c.raise.map(axisName).join(' · ') || '·'} | ${c.lower.map(axisName).join(' · ') || '·'} | ${rng('sent_mean')} | ${rng('vl_avg')} | ${rng('hard_ratio')} | ${rng('clauses_per_sent')} | ${rng('abstract_ratio')} | ${c.exam_src} |`)
}
md.push('', '## W 실측 보정 — 집필 주문 라운드별 적중', '')
md.push(`W 집필 주문(목표 띠는 \`writing-band-fit.orders.json\`)의 라운드마다 G 띠 판정으로 센 적중. 적중 ${W_OK.hit * 100}% 이상 · ${W_OK.n}편 이상 라운드가 표의 올림 · 내림과 반대쪽으로 기출 범위를 벗어나면 그 지시를 뗐다(맞은 글에서 멀어지는 지시). 판정 축 지시는 그대로 둔다.`, '')
md.push('| 유형 | 목표 띠 | 라운드(편 · 적중) | 뗀 지시(성공 라운드 중앙 · 기출 범위) |', '|---|---|---|---|')
for (const [type, bs] of Object.entries(table).sort()) for (const band of ['hak1', 'hak2', 'top']) {
  const c = bs[band]
  if (!c?.w_rounds) continue
  const dr = (c.w_dropped ?? []).map((d) => `${axisName(d.axis)} ${d.was === 'lower' ? '내림' : '올림'} 뗌(${f2(d.ok_median)} · ${f2(d.target[0])}–${f2(d.target[1])})`).join(' · ') || '·'
  md.push(`| ${TYPE_KO[type] ?? type} | ${BAND_KO[band]} | ${c.w_rounds.map((w) => `${w.round} ${w.n}편 ${Math.round(w.hit_rate * 100)}%`).join(' · ')} | ${dr} |`)
}
md.push('', '- 읽기: 고3 목적 · 심경 · 장문은 **기출보다 긴 문장 · 높은 낱말 · 많은 절**로 쓴 라운드(목적 r3 · 심경 r4 · 지칭 r2 · r3)가 top 에 맞았다. 표의 옛 「내림」(앞 라운드가 아래로 쏠린 칸의 기출 중앙 맞춤)은 그 방향과 반대라 뗐다. 고3 목적 · 심경 출제 통과(R5-D1 1권 25/26 · 2권 11/13)는 출제 K1 결과로, 띠 표와 별개다.')
md.push('', '## 집필 지시 줄', '')
md.push('`bandGuidance(band, type)` 가 칸의 올릴 · 내릴 축마다 아래 줄 하나를 붙인다(맨 앞에 갈래 줄 하나). 줄 글은 `_seed-rewrite.mjs` 의 `AXIS_LINES` · `GROUP_LINES`.', '')
md.push('- 갈래: 설명 · 논증 = 풍부한 낱말 · 평이한 논리 / 서사 = 한 장면 · 한 인물 · 행동과 지각으로 드러낸 마음 / 실용 = 정해진 받는 이 · 격식 어투 · 요청 하나.')
md.push('- 표본이 없는 칸(예: 무관한 문장 · 주장 · 내용 일치)은 띠 전체 범위(`BAND_TARGETS`)와 기본 줄로 물러선다.', '')
md.push('## 다시 만들기', '')
md.push('```', 'cd D:/workspace/projects/vocaflow/main', 'pnpm dlx tsx D:/workspace/projects/vocaflow/worktrees/Vocaflow-source-admin/scripts/source-genre/writing-band-fit.mjs', '```', '')
md.push('G 의 띠 판정 무리가 늘면 다시 돌린다(읽기만 · DB 쓰기 없음). 표가 바뀌면 다음 집필 청크부터 지시가 바뀐다.')
fs.writeFileSync(path.join(ROOT, 'docs/source-admin/WRITING_BAND_FIT.md'), md.join('\n') + '\n')

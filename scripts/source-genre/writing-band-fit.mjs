// scripts/source-genre/writing-band-fit.mjs
//
// 집필 글 띠 쏠림 셈(지시판 21:44) — W(작업 G) 가 원장 · 띠를 낸 자체 집필 글(source original · 작업 E e8 · 순서 주문 · P4R) 전부를
//   유형 × 목표 띠 × 판정 띠(잣대 2.1) 표와 축별 측정 중앙(G 측정기 = BANDS.json 과 같은 자)으로 센다. 기출 범위(BANDS 산문 백분위)와 견줘
//   유형 × 띠마다 어느 축이 어느 쪽(높음 · 낮음)으로 어긋나는지 낸다.
// 입력(읽기만): G 의 out/exam-band/candidates-<무리>.ndjson(측정값 · 이미 G 가 같은 측정기로 잰 값) · v21-judge-<무리>-*.ndjson(띠 판정)
//   · DB library_articles.composed_spec(목표 유형 · 목표 수준 — e8: target_type · target_level / P4R: slot.item_type · slot.band / 순서 주문: order)
// 출력: scripts/source-genre/work/writing-band-fit/writing-band-fit.json(표 · 중앙 · 어긋남) — 원문 없음(수치 · id 만).
// 실행(cwd = D:/workspace/Vocaflow-main-serving):
//   pnpm dlx tsx D:/workspace/Vocaflow-source-admin/scripts/source-genre/writing-band-fit.mjs

import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { selectIn, serviceDb, writeJson } from '../textbook/_bank.mjs'
import { BANDS_KEY, FIT_AXES } from './_seed-rewrite.mjs'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const G = process.env.G_CENSUS_DIR ?? 'D:/workspace/vocaflow-csat-redesign-20261114/_g/census'
const EB = path.join(G, 'out/exam-band')
const nd = (f) => fs.readFileSync(f, 'utf8').split(/\r?\n/).filter(Boolean).map((l) => JSON.parse(l))
const BANDS = JSON.parse(fs.readFileSync(path.join(EB, 'BANDS.json'), 'utf8')).bands

const WRITTEN = /^(newtext-|p4r-|order-)/
const groups = fs.readdirSync(EB).map((n) => n.match(/^candidates-(.+)\.ndjson$/)?.[1]).filter((g) => g && WRITTEN.test(g))
const cands = []
for (const g of groups) for (const c of nd(path.join(EB, `candidates-${g}.ndjson`))) if (c.source === 'original') cands.push({ ...c, group: g })
const judged = new Map()
for (const f of fs.readdirSync(EB).filter((n) => /^v21-judge-.*\.ndjson$/.test(n))) for (const j of nd(path.join(EB, f))) if (!judged.has(j.key)) judged.set(j.key, j)

const db = await serviceDb()
const ids = [...new Set(cands.map((c) => c.article_id))]
const specs = new Map((await selectIn(db, 'library_articles', 'id, source_id, composed_spec', 'id', ids)).map((r) => [r.id, r]))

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
md.push('', '## 집필 지시 줄', '')
md.push('`bandGuidance(band, type)` 가 칸의 올릴 · 내릴 축마다 아래 줄 하나를 붙인다(맨 앞에 갈래 줄 하나). 줄 글은 `_seed-rewrite.mjs` 의 `AXIS_LINES` · `GROUP_LINES`.', '')
md.push('- 갈래: 설명 · 논증 = 풍부한 낱말 · 평이한 논리 / 서사 = 한 장면 · 한 인물 · 행동과 지각으로 드러낸 마음 / 실용 = 정해진 받는 이 · 격식 어투 · 요청 하나.')
md.push('- 표본이 없는 칸(예: 무관한 문장 · 주장 · 내용 일치)은 띠 전체 범위(`BAND_TARGETS`)와 기본 줄로 물러선다.', '')
md.push('## 다시 만들기', '')
md.push('```', 'cd D:/workspace/Vocaflow-main-serving', 'pnpm dlx tsx D:/workspace/Vocaflow-source-admin/scripts/source-genre/writing-band-fit.mjs', '```', '')
md.push('G 의 띠 판정 무리가 늘면 다시 돌린다(읽기만 · DB 쓰기 없음). 표가 바뀌면 다음 집필 청크부터 지시가 바뀐다.')
fs.writeFileSync(path.join(ROOT, 'docs/source-admin/WRITING_BAND_FIT.md'), md.join('\n') + '\n')

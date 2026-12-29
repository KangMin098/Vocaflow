// scripts/csat/work-f/a4-gaps.mjs
//
// **작업 F · A-4 — 고1 · 고2 학력평가 기준이 「분석할 문항」으로 가리키는 문항 가운데 문항 화면이 없는 것을 센다(조회만).**
//
// 무엇을 가리키나(코드 근거):
//   · 학습지도 v5 의 고1 · 고2 기준(`map/v5/basis.ts` · `input-only.ts` trackOfExam)은 그 학년 학력평가 응답지를 받는다.
//     응답지를 넣을 수 있는 회차 = 답 키가 있는 회차(`csat_dx_answer_key`, `map/v5/load.ts`) · 문항 = 1~45번 전부.
//   · 「분석할 문항」 = 응답지의 틀리거나 찍은 문항(`wrongItemsOf`). 어느 문항이든 틀릴 수 있으므로 **모든 문항**이 대상이다.
//   · 링크를 내는 조건(`loadItemCells` withPage) = csat_items 행이 있고 in_scope=true · body_ok=true.
//     아니면 화면에 「N번 · 분석 자료 없음」.
//   · 링크가 열리는 조건(`/csat/item/[slug]` → `loadCsatItemExplain`) = 보류 시험이 아니고(`canRevealItem`)
//     `csat_items_public` 에 있다 — 학평은 **발행 분석이 있을 때만** 뷰에 나온다. 없으면 404(notFound).
//   · 기능 플래그 `CSAT_JUDGE_FIRST_HAKPYEONG`(기본 꺼짐)는 문항 화면의 「판단 먼저」만 막는다 — 화면 자체는 열린다(세지 않고 표시만).
//
// 빈 이유 분류(한 문항에 하나 — 위에서부터 먼저 맞는 것):
//   listening_no_row   1~17번 듣기 — 문항 행 없음(학년 기준은 듣기를 한 덩어리 L0 로 본다)
//   row_missing        18~45번인데 csat_items 행 없음
//   out_of_scope       행은 있으나 in_scope=false
//   body_not_ok        행은 있으나 body_ok=false
//   embargoed          보류 시험(오답 원인 수집 중) — 화면이 정답 · 분석을 싣지 않는다
//   no_published_analysis  링크는 나가는데 발행 분석이 없어 404 — 세부: in_review(검수 대기 판 있음) · draft · rejected · none(분석 행 없음)
//   ok                 링크가 나가고 화면이 열린다
//
// 출력: <out>/a4-gaps.json(요약 · 회차별 · 유형별 · 목록) · 콘솔 요약.
// 실행(저장소 루트): node scripts/csat/work-f/a4-gaps.mjs [--out D:/workspace/projects/_workspace-materials/work-f-data/research/a4]
// 쓰기 없음. 재실행 안전.

import fs from 'node:fs'
import path from 'node:path'
import { createScriptClient } from '../../lib/supabase-client.mjs'

const argv = process.argv.slice(2)
const oi = argv.indexOf('--out')
const OUT = path.resolve(oi >= 0 ? argv[oi + 1] : 'D:/workspace/projects/_workspace-materials/work-f-data/research/a4')

function loadEnv(file) {
  if (!fs.existsSync(file)) return
  for (const line of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/)
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '')
  }
}
loadEnv('apps/web/.env.local')
const db = createScriptClient({ quiet: false })

// 페이지는 OFFSET 이 아니라 키 커서로 넘긴다(저장소 가드 `offset-paging-budget` · scripts/lib/scan-offset-paging.mjs).
async function keyset(build, key, label, size = 1000) {
  const out = []
  let last = null
  for (;;) {
    let q = build().order(key).limit(size)
    if (last !== null) q = q.gt(key, last)
    const { data, error } = await q
    if (error) throw new Error(`${label}: ${error.message}`)
    out.push(...(data ?? []))
    if (!data || data.length < size) break
    last = data[data.length - 1][key]
  }
  return out
}
/** 키 묶음 조회 — 한 묶음의 행이 상한에 닿으면 잘린 것이므로 던진다(조용히 자르지 않는다) */
async function inChunks(ids, build, label, size = 100, cap = 1000) {
  const out = []
  for (let i = 0; i < ids.length; i += size) {
    const { data, error } = await build(ids.slice(i, i + size)).limit(cap)
    if (error) throw new Error(`${label}: ${error.message}`)
    if ((data ?? []).length >= cap) throw new Error(`${label}: 한 묶음이 ${cap}행에 닿았다 — 묶음 크기를 줄여야 한다`)
    out.push(...(data ?? []))
  }
  return out
}

const exams = await keyset(() => db.from('csat_exams').select('id,label,grade,year,month,organizer').eq('organizer', 'edu_office').in('grade', [1, 2]), 'id', '시험')
const examIds = exams.map((e) => e.id)
const keys = await inChunks(examIds, (part) => db.from('csat_dx_answer_key').select('exam_id,no').in('exam_id', part).order('exam_id').order('no'), '답 키', 20)
const items = await inChunks(examIds, (part) => db.from('csat_items').select('id,exam_id,no,type_id,section,in_scope,body_ok').in('exam_id', part).order('id'), '문항', 20)
const itemById = new Map(items.map((i) => [i.id, i]))
const ids = items.map((i) => i.id)
const analyses = await inChunks(ids, (part) => db.from('csat_item_analyses').select('id,item_id,version,status').in('item_id', part).order('id'), '분석', 50)
const units = await inChunks(ids, (part) => db.from('csat_item_units').select('item_id,units_version').in('item_id', part).order('item_id'), '근거 단위', 50)
const unitItems = new Set(units.map((u) => u.item_id))
const inReviewIds = analyses.filter((a) => a.status === 'in_review').map((a) => a.id)
const irev = await inChunks(inReviewIds, (part) => db.from('csat_independent_reviews').select('analysis_id,persona,verdict').in('analysis_id', part).order('id'), '독립 검수', 50)
const embargoed = new Set()
// 보류 판정 RPC(embargo-gate 와 같은 것) — text[] 를 돌려준다. 판정 실패는 던진다(「보류 없음」으로 삼키지 않는다)
for (let i = 0; i < ids.length; i += 500) {
  const { data, error } = await db.rpc('csat_ec_embargoed_items', { p_items: ids.slice(i, i + 500) })
  if (error) throw new Error(`보류 판정: ${error.message}`)
  for (const x of data ?? []) embargoed.add(x)
}

const anByItem = new Map()
for (const a of analyses) {
  if (!anByItem.has(a.item_id)) anByItem.set(a.item_id, [])
  anByItem.get(a.item_id).push(a)
}
const irevBy = new Map()
for (const r of irev) {
  if (!irevBy.has(r.analysis_id)) irevBy.set(r.analysis_id, [])
  irevBy.get(r.analysis_id).push(r)
}

const examById = new Map(exams.map((e) => [e.id, e]))
const list = []
for (const k of keys) {
  const id = `${k.exam_id}#${k.no}`
  const it = itemById.get(id)
  const an = anByItem.get(id) ?? []
  const pub = an.some((a) => a.status === 'published')
  const top = [...an].sort((x, y) => y.version - x.version)[0] ?? null
  let reason
  let detail = null
  if (!it && k.no <= 17) reason = 'listening_no_row'
  else if (!it) reason = 'row_missing'
  else if (it.in_scope !== true) reason = 'out_of_scope'
  else if (it.body_ok !== true) {
    // 지도는 링크를 내지 않지만, 발행 분석이 있으면 문항 화면 자체는 열린다(주소로 직접 들어가면) — 둘을 가른다
    reason = 'body_not_ok'
    detail = pub ? 'published_page_exists' : top ? `no_published(${top.status})` : 'no_analysis'
  }
  else if (embargoed.has(id)) reason = 'embargoed'
  else if (!pub) {
    reason = 'no_published_analysis'
    const ir = an.filter((a) => a.status === 'in_review').sort((x, y) => y.version - x.version)[0]
    detail = ir ? 'in_review' : top ? top.status : 'none'
    if (ir) {
      const rs = irevBy.get(ir.id) ?? []
      detail = `in_review(독립 검수 ${new Set(rs.map((r) => r.persona)).size}명 · pass ${new Set(rs.filter((r) => r.verdict === 'pass').map((r) => r.persona)).size})`
    }
  } else reason = 'ok'
  const e = examById.get(k.exam_id)
  list.push({
    item_id: id,
    exam_id: k.exam_id,
    exam_label: e?.label ?? k.exam_id,
    grade: e?.grade ?? null,
    year: e?.year ?? null,
    month: e?.month ?? null,
    no: k.no,
    type_id: it?.type_id ?? null,
    section: it?.section ?? (k.no <= 17 ? '듣기' : null),
    reason,
    detail,
    link_shown: !!it && it.in_scope === true && it.body_ok === true,
    page_opens: reason === 'ok',
    has_units: unitItems.has(id),
    analysis_versions: an.map((a) => `${a.version}:${a.status}`).sort(),
  })
}

const count = (xs, key) => xs.reduce((m, x) => ((m[key(x)] = (m[key(x)] ?? 0) + 1), m), {})
const gaps = list.filter((x) => x.reason !== 'ok')
const byGrade = {}
for (const g of [1, 2]) {
  const xs = list.filter((x) => x.grade === g)
  byGrade[`g${g}`] = {
    exams: new Set(xs.map((x) => x.exam_id)).size,
    items: xs.length,
    reasons: count(xs, (x) => x.reason),
    reading_items: xs.filter((x) => x.no >= 18).length,
    reading_ok: xs.filter((x) => x.no >= 18 && x.reason === 'ok').length,
  }
}
const noPub = list.filter((x) => x.reason === 'no_published_analysis')
const summary = {
  basis: '고1 · 고2 학력평가 회차 중 답 키가 있는 회차의 1~45번(응답지로 들어올 수 있는 문항 전부)',
  generated_from: 'scripts/csat/work-f/a4-gaps.mjs',
  exams: exams.length,
  exams_with_key: new Set(keys.map((k) => k.exam_id)).size,
  items: list.length,
  reasons: count(list, (x) => x.reason),
  by_grade: byGrade,
  link_but_404: noPub.length,
  no_published_detail: count(noPub, (x) => (x.detail ?? '').replace(/\(.*\)/, '')),
  no_published_review_state: count(noPub, (x) => x.detail ?? ''),
  no_published_without_units: noPub.filter((x) => !x.has_units).length,
  body_not_ok_detail: count(list.filter((x) => x.reason === 'body_not_ok'), (x) => x.detail ?? ''),
  by_exam: Object.fromEntries(
    [...new Set(list.map((x) => x.exam_id))].sort().map((ex) => [ex, count(list.filter((x) => x.exam_id === ex), (x) => x.reason)]),
  ),
  by_type_gap: Object.fromEntries(
    Object.entries(count(gaps.filter((x) => x.no >= 18), (x) => `${x.type_id ?? '(행 없음)'}|${x.reason}`)).sort(),
  ),
}
fs.mkdirSync(OUT, { recursive: true })
fs.writeFileSync(path.join(OUT, 'a4-gaps.json'), JSON.stringify({ summary, gaps, ok_count: list.length - gaps.length }, null, 2))
console.log(JSON.stringify({ items: summary.items, reasons: summary.reasons, by_grade: summary.by_grade, link_but_404: summary.link_but_404, no_published_detail: summary.no_published_detail, no_published_without_units: summary.no_published_without_units }, null, 2))
console.log(`→ ${path.join(OUT, 'a4-gaps.json')}`)

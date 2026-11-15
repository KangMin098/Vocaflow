// apps/web/scripts/csat-virtual/materials-export.mts
//
// **가상 학습자(V1) 보정 재료 — VA2.** 읽기 전용(DB 에 쓰지 않는다). 풀이 입력과 같은 키(`<exam_id>#<no>`)로
// 문항별 실제 선지 선택 분포 · 출처 · 난도 지표를 한 줄씩 내보낸다. 기준서: 공유 폴더 V1_SPEC_virtual-learner.md §6 VA2.
//
//   npx tsx scripts/csat-virtual/materials-export.mts --out <폴더>
//
// 출력
//   items.jsonl  — 응답 통계 또는 발행 분석이 있는 문항마다 한 줄(듣기 1~17번 포함 — 듣기는 통계만 있고 문항 본문은 없다)
//   exams.json   — 회차 정보(종류 · 학년 · 공식 1등급 비율 · 통계 보유 문항 수)
//   summary.json — 수(문항 · 출처별 · 회차별)
// ⚠️ 선지 선택률 · 오답률은 **서버 전용 수치**다. 산출물은 저장소 밖 공유 폴더에만 두고 커밋하지 않는다.
// 재실행 안전: 같은 DB 상태면 같은 파일(문항 id 정렬).
import fs from 'node:fs'
import path from 'node:path'
import { arg, serviceDb, writeJson } from '../csat-lecture/env.mts'

const out = path.resolve(arg('out') ?? '../../scripts/csat/virtual-materials')
const db = await serviceDb()

async function all<T>(table: string, select: string, order: string[]): Promise<T[]> {
  const rows: T[] = []
  for (let from = 0; ; from += 1000) {
    let q = db.from(table).select(select)
    for (const o of order) q = q.order(o)
    const { data, error } = await q.range(from, from + 999)
    if (error) throw new Error(`${table}: ${error.message}`)
    rows.push(...((data ?? []) as T[]))
    if (!data || data.length < 1000) break
  }
  return rows
}

type Stat = { exam_id: string; no: number; source_id: string; correct_rate: number | null; choice_rates: number[] | null; unreported_choice_rate: number | null; answer: number | null; points: number | null; paper_form: string | null; verified: boolean; difficulty: string | null }
type Rate = { exam_id: string; no: number; error_rate: number; metric: string; rank: number | null; source_id: string }
type Item = { id: string; exam_id: string; no: number; type_id: string | null; answer: number | null; points: number | null; section: string | null }
type Idx = { item_id: string; analysis_version: number; vocab_level: number | null; vocab_req_level: number | null; vocab_req_level_p80: number | null; vocab_cov95_rank: number | null; sentence_level: number | null; sent_n: number | null; sent_words_mean: number | null; clause_per_sent: number | null; sent_long_share: number | null; driver_categories: string[] | null }
type MapRow = { item_id: string; primary_task: string | null; source: string; codebook_rev: string; section: string | null }
type Exam = { id: string; label: string | null; kind: string | null; year: number | null; month: number | null; organizer: string | null; grade: number | null; exam_year: number | null; listening_end: number | null; official_grade1_ratio: number | null; official_stats_source: string | null }

const [stats, rates, items, idx, map, exams] = await Promise.all([
  all<Stat>('csat_item_response_stats', 'exam_id,no,source_id,correct_rate,choice_rates,unreported_choice_rate,answer,points,paper_form,verified,difficulty', ['exam_id', 'no']),
  all<Rate>('csat_map_item_rate', 'exam_id,no,error_rate,metric,rank,source_id', ['exam_id', 'no']),
  all<Item>('csat_items', 'id,exam_id,no,type_id,answer,points,section', ['id']),
  all<Idx>('csat_item_difficulty_index', 'item_id,analysis_version,vocab_level,vocab_req_level,vocab_req_level_p80,vocab_cov95_rank,sentence_level,sent_n,sent_words_mean,clause_per_sent,sent_long_share,driver_categories', ['item_id']),
  all<MapRow>('csat_skeleton_item_map', 'item_id,primary_task,source,codebook_rev,section', ['item_id']),
  all<Exam>('csat_exams', 'id,label,kind,year,month,organizer,grade,exam_year,listening_end,official_grade1_ratio,official_stats_source', ['id']),
])

const key = (e: string, n: number) => `${e}#${n}`
const itemBy = new Map(items.map((i) => [key(i.exam_id, i.no), i]))
const idxBy = new Map(idx.map((i) => [i.item_id, i]))
// 대응표에는 학력평가 듣기 행도 있다(S14 — 표식 hp-listening-20261115). 이 재료는 평가원 기준 보정용이고 듣기 과제는 따로(`_v/listening`) 읽으므로
// 학평 듣기 행은 쓰지 않는다. (지금은 대응표를 독해 문항 표의 id 로만 맞춰 그 행이 닿지 않지만, 맞추는 방식이 바뀌어도 섞이지 않게 여기서 거른다.)
const isHakpyeongListening = (m: MapRow) => m.section === 'listening' && m.item_id.startsWith('H')
const mapBy = new Map(map.filter((m) => !isHakpyeongListening(m)).map((m) => [m.item_id, m]))
const rateBy = new Map(rates.map((r) => [key(r.exam_id, r.no), r]))
const statBy = new Map(stats.map((s) => [key(s.exam_id, s.no), s]))
const examBy = new Map(exams.map((e) => [e.id, e]))

const keys = new Set<string>([...statBy.keys(), ...idx.map((i) => { const it = items.find((x) => x.id === i.item_id); return it ? key(it.exam_id, it.no) : i.item_id })])
const lines: string[] = []
const count = { items: 0, with_choice_dist: 0, with_official_rate: 0, with_index: 0, with_task: 0, listening: 0, answer_mismatch: 0 }
for (const k of [...keys].sort()) {
  const [examId, noStr] = k.split('#')
  const no = Number(noStr)
  const it = itemBy.get(k)
  const st = statBy.get(k)
  const rt = rateBy.get(k)
  const ix = it ? idxBy.get(it.id) : undefined
  const mp = it ? mapBy.get(it.id) : undefined
  const ex = examBy.get(examId)
  const listening = ex?.listening_end != null ? no <= ex.listening_end : no <= 17
  // 통계의 정답과 문항의 정답이 다르면 분포를 그대로 쓰면 안 된다(홀/짝형 · 오류) — 표시만 하고 고치지 않는다
  const mismatch = st?.answer != null && it?.answer != null && st.answer !== it.answer
  lines.push(JSON.stringify({
    item_id: k, exam_id: examId, no, section: listening ? 'listening' : 'reading',
    type_id: it?.type_id ?? null, answer: it?.answer ?? st?.answer ?? null, points: it?.points ?? st?.points ?? null,
    primary_task: mp?.primary_task ?? null, task_source: mp?.source ?? null,
    observed: st ? { source: st.source_id, verified: st.verified, paper_form: st.paper_form, correct_rate: st.correct_rate, choice_rates: st.choice_rates, unreported: st.unreported_choice_rate, stats_answer: st.answer, answer_mismatch: mismatch, band: st.difficulty } : null,
    official: rt ? { source: rt.source_id, metric: rt.metric, error_rate: rt.error_rate, rank: rt.rank } : null,
    index: ix ? { analysis_version: ix.analysis_version, vocab_level: ix.vocab_level, vocab_req_level: ix.vocab_req_level, vocab_req_p80: ix.vocab_req_level_p80, vocab_cov95_rank: ix.vocab_cov95_rank, sentence_level: ix.sentence_level, sent_n: ix.sent_n, sent_words_mean: ix.sent_words_mean, clause_per_sent: ix.clause_per_sent, sent_long_share: ix.sent_long_share, driver_categories: ix.driver_categories } : null,
  }))
  count.items += 1
  if (st?.choice_rates) count.with_choice_dist += 1
  if (rt) count.with_official_rate += 1
  if (ix) count.with_index += 1
  if (mp) count.with_task += 1
  if (listening) count.listening += 1
  if (mismatch) count.answer_mismatch += 1
}
fs.mkdirSync(out, { recursive: true })
fs.writeFileSync(path.join(out, 'items.jsonl'), lines.join('\n') + '\n')
const perExam = new Map<string, number>()
for (const s of stats) perExam.set(s.exam_id, (perExam.get(s.exam_id) ?? 0) + 1)
writeJson(path.join(out, 'exams.json'), exams.filter((e) => perExam.has(e.id) || items.some((i) => i.exam_id === e.id)).map((e) => ({ ...e, stats_items: perExam.get(e.id) ?? 0 })))
writeJson(path.join(out, 'summary.json'), { ...count, exams_with_stats: perExam.size, stats_rows: stats.length, official_rate_rows: rates.length })
console.log(JSON.stringify({ ...count, exams_with_stats: perExam.size }))

// apps/web/scripts/csat-listening/load-hakpyeong.mts
//
// **학력평가 듣기 문항(1~17번) 적재(S14 §0-1)** — 학평 문제지에서 뜬 발문 · 선지 · 정답 · 배점을 `csat_listening_items` 에 **새 행으로만** 넣는다.
// 대본 · 음원은 다루지 않는다(문제지에 없다) → transcript 는 빈 글 · extract_quality 'partial' · notes 에 「대본 없음」.
// 입력: `scripts/csat/data/corpus-hakpyeong.json`(ingest-hakpyeong → build-corpus --set hakpyeong 의 산출 · gitignore · 원본 PDF 는 저장소 밖).
//
//   npx tsx scripts/csat-listening/load-hakpyeong.mts --corpus <corpus-hakpyeong.json> --columns <columns2 폴더> [--out <보고 JSON>] [--commit]
// 한 줄에 여러 선지가 놓인 문항(「① 위치 ② 개관 연도 ③ 입장료」)은 corpus 의 선지가 비어 나온다 — 그때만 columns2/<회차>.txt 의 그 문항 블록에서 ①~⑤ 로 다시 가른다.
//
// 유형은 **발문으로** 정한다(번호별 유형은 회차마다 고정이 아니다 — S12 보고 5). 추출기의 유형과 이 파일의 발문 규칙이 **같을 때만** 싣는다.
// 다르거나 어느 규칙에도 맞지 않는 발문은 싣지 않고 목록으로 낸다(규칙 밖 발문).
// 재실행 안전: item_id 로 insert · 이미 있는 행은 건드리지 않는다(ignoreDuplicates). 기본은 dry-run.
// 발문 · 선지는 화면 · 로그에 출력하지 않는다(수와 문항 id 만).
// 복구: delete from public.csat_listening_items where source = 'edu-office-paper';   (데이터 삭제 — 따로 승인)
import fs from 'node:fs'
import path from 'node:path'

import { arg, flag, serviceDb } from '../csat-lecture/env.mts'

/** 표의 유형 어휘(평가원 듣기와 같은 코드 · 이름) — 과제 대응은 마이그레이션 20261115180000 의 표가 type_code 로 한다 */
const TYPE: Record<string, { code: string; name: string }> = {
  'L-RESPONSE': { code: 'L-RESPONSE', name: '응답' }, 'L-PURPOSE': { code: 'L-PURPOSE', name: '목적' }, 'L-OPINION': { code: 'L-OPINION', name: '의견' },
  'L-MAIN': { code: 'L-GIST', name: '요지' }, 'L-TOPIC': { code: 'L-TOPIC', name: '주제' }, 'L-RELATION': { code: 'L-RELATION', name: '관계' },
  'L-PICTURE': { code: 'L-PICTURE', name: '그림' }, 'L-TODO': { code: 'L-TODO', name: '할 일' }, 'L-FAVOR': { code: 'L-REQUEST', name: '부탁' },
  'L-REASON': { code: 'L-REASON', name: '이유' }, 'L-MONEY': { code: 'L-PRICE', name: '금액' }, 'L-NOTMENTION': { code: 'L-MENTION', name: '언급' },
  'L-ANNOUNCE': { code: 'L-FACT', name: '내용일치' }, 'L-TABLE': { code: 'L-CHART', name: '도표' }, 'L-SITUATION': { code: 'L-SITUATION', name: '상황' },
  'L-SET-TOPIC': { code: 'L-LONG-TOPIC', name: '긴 담화 주제' }, 'L-SET-NOT': { code: 'L-LONG-MENTION', name: '긴 담화 언급' },
}
/** 발문 규칙 — 위에서부터 처음 맞는 것. 공백을 지운 발문에 댄다. 16~17번(한 담화 두 문항)은 번호로 가른다 */
const RULES: [RegExp, string][] = [
  [/그림.*일치하지않는/, 'L-PICTURE'], [/표를보(면서|고)/, 'L-CHART'], [/지불할금액/, 'L-PRICE'], [/관계/, 'L-RELATION'],
  [/마지막말에대한.*응답/, 'L-RESPONSE'], [/상황(설명|에서).*(할말|말로)/, 'L-SITUATION'], [/부탁한일/, 'L-REQUEST'], [/할일|하기로한일|해야할일/, 'L-TODO'],
  [/이유/, 'L-REASON'], [/언급(되지|하지)않은|언급된.*아닌/, 'L-MENTION'], [/일치하지않는/, 'L-FACT'], [/목적/, 'L-PURPOSE'], [/의견|주장/, 'L-OPINION'], [/요지/, 'L-GIST'], [/주제/, 'L-TOPIC'],
]
const byStem = (stem: string, no: number): string | null => {
  const s = stem.replace(/\s+/g, '')
  const hit = RULES.find(([re]) => re.test(s))?.[1] ?? null
  if (no >= 16 && hit === 'L-TOPIC') return 'L-LONG-TOPIC'
  if (no >= 16 && hit === 'L-MENTION') return 'L-LONG-MENTION'
  return hit
}

type Item = { id: string; exam: string; no: number; type_id: string | null; stem: string; passage: string | null; choices: string[] | null; answer: number | null; points: number | null }
if (!arg('corpus')) throw new Error('--corpus 가 필요하다')
const items = (JSON.parse(fs.readFileSync(path.resolve(arg('corpus')!), 'utf8')) as { items: Item[] }).items.filter((x) => x.no >= 1 && x.no <= 17)
const clean = (s: string) => s.replace(/\[\s*3\s*점\s*\]/g, '').replace(/고\s르시오/g, '고르시오').replace(/\s+/g, ' ').trim()
const MARKS = ['①', '②', '③', '④', '⑤']
const colCache = new Map<string, string[]>()
/** 그 문항 블록(번호 줄 ~ 다음 번호 · 세트 머리글 · 듣기 끝 안내 앞)에서 ①~⑤ 로 가른 선지. 다섯이 아니면 null */
function choicesFromColumns(exam: string, no: number): string[] | null {
  if (!arg('columns')) return null
  if (!colCache.has(exam)) {
    const f = path.join(path.resolve(arg('columns')!), `${exam}.txt`)
    colCache.set(exam, fs.existsSync(f) ? fs.readFileSync(f, 'utf8').split(/\r?\n/) : [])
  }
  const ls = colCache.get(exam)!
  const head = new RegExp(String.raw`^\s*${no}\s*[.．]\s*.*[가-힣]`)
  const stop = new RegExp(String.raw`^\s*${no + 1}\s*[.．]|^\s*[\[［]\s*\d{1,2}\s*[~～∼〜–—-]|이제 듣기`)
  const i = ls.findIndex((l) => head.test(l))
  if (i < 0) return null
  let j = ls.findIndex((l, k) => k > i && stop.test(l))
  if (j < 0) j = Math.min(i + 20, ls.length)
  const body = ls.slice(i, j).join(' ')
  const at = body.search(/[①➀]/)
  if (at < 0) return null
  const parts = body.slice(at).split(/[①②③④⑤➀➁➂➃➄]/).map((x) => x.replace(/\s+/g, ' ').trim()).filter((x, k) => k > 0)
  return parts.length === 5 && parts.every((x) => x.length > 0) ? parts : null
}

const rows: Record<string, unknown>[] = []
const outside: { item_id: string; why: string }[] = []
const perExam: Record<string, number> = {}
const byType: Record<string, number> = {}
let refilled = 0
for (const it of items) {
  const item_id = `${it.exam}#${it.no}`
  const stem = clean(it.stem ?? '')
  const mine = byStem(stem, it.no)
  const theirs = it.type_id ? TYPE[it.type_id]?.code ?? null : null
  if (!stem || !mine) { outside.push({ item_id, why: '발문 규칙에 맞지 않음' }); continue }
  if (theirs && theirs !== mine) { outside.push({ item_id, why: `추출기 유형(${theirs})과 발문 규칙(${mine})이 다름` }); continue }
  if (!(it.answer != null && it.answer >= 1 && it.answer <= 5)) { outside.push({ item_id, why: '정답 없음' }); continue }
  const name = Object.values(TYPE).find((t) => t.code === mine)!.name
  const picture = mine === 'L-PICTURE'
  const table = mine === 'L-CHART'
  // 그림 문항은 선지가 그림 속 기호다 — 추출된 조각을 쓰지 않고 ①~⑤ 표시만(평가원 듣기 표와 같은 관례)
  let choices = picture ? MARKS : (it.choices ?? []).map((c) => String(c ?? '').replace(/\s+/g, ' ').trim())
  if (choices.length !== 5 || choices.some((c) => !c)) { const again = choicesFromColumns(it.exam, it.no); if (again) { choices = again; refilled += 1 } }
  if (choices.length !== 5 || choices.some((c) => !c)) { outside.push({ item_id, why: '선지 5개가 온전하지 않음' }); continue }
  rows.push({
    item_id, exam_id: it.exam, no: it.no, form: null, listening_type: name, type_code: mine, stem, choices,
    visual: picture || table, visual_note: table ? (String(it.passage ?? '').replace(/\s+/g, ' ').trim() || null) : null,
    transcript: '', transcript_words: null, speakers: null, needs_calc: mine === 'L-PRICE',
    answer: it.answer, points: it.points ?? null, extract_quality: 'partial', notes: '대본 없음 — 학력평가 문제지에서 발문 · 선지 · 정답 · 배점만(S14)', source: 'edu-office-paper',
  })
  perExam[it.exam] = (perExam[it.exam] ?? 0) + 1
  byType[mine] = (byType[mine] ?? 0) + 1
}
const short = Object.entries(perExam).filter(([, n]) => n !== 17).map(([e, n]) => `${e}:${n}`)
const report = { corpus_items: items.length, exams: Object.keys(perExam).length, rows: rows.length, choices_refilled: refilled, by_type: byType, outside: outside.length, exams_not_17: short, outside_list: outside }

const db = await serviceDb()
const count = async () => {
  const r = await db.from('csat_listening_items').select('item_id', { count: 'exact', head: true })
  if (r.error || r.count == null) throw new Error(`행 수 조회 실패: ${r.error?.message ?? 'count 없음'}`)
  return r.count
}
// 회차가 DB 에 있는 학평 회차인지 — 없는 회차의 문항은 싣지 않는다
const ex = await db.from('csat_exams').select('id').eq('kind', 'hakpyeong').limit(1000)
if (ex.error) throw new Error(`회차 조회 실패: ${ex.error.message}`)
const known = new Set((ex.data as { id: string }[]).map((x) => x.id))
const unknown = [...new Set(rows.map((r) => String(r.exam_id)))].filter((e) => !known.has(e))
if (unknown.length) throw new Error(`DB 에 없는 회차: ${unknown.join(', ')}`)
const before = await count()
if (flag('commit')) {
  for (let i = 0; i < rows.length; i += 200) {
    const { error } = await db.from('csat_listening_items').upsert(rows.slice(i, i + 200), { onConflict: 'item_id', ignoreDuplicates: true })
    if (error) throw new Error(`적재 실패(${i}~): ${error.message}`)
  }
}
const after = await count()
const out = { ...report, table_rows_before: before, table_rows_after: after, commit: flag('commit') }
if (arg('out')) fs.writeFileSync(path.resolve(arg('out')!), JSON.stringify(out, null, 1))
console.log(JSON.stringify({ ...out, outside_list: undefined, outside_sample: outside.slice(0, 12) }))

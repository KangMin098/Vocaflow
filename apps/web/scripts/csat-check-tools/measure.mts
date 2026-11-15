// apps/web/scripts/csat-check-tools/measure.mts
//
// **「짧은 확인」(학습지도 2층 근거 도구 · S9) 재료의 가능 여부 측정 — 읽기 전용(DB 에 쓰지 않는다 · 파일만 낸다).**
//
//   npx tsx scripts/csat-check-tools/measure.mts --out <폴더> [--check-passages <지문 JSON>]
//       --check-passages: [{ id, passage_en }] 를 같은 잣대(낱말 수 · 문장당 낱말 · 빈도대 덮임)로 재서 <폴더>/passage-check.json 에 낸다
//
// 내는 것(<폴더>/):
//   vocab-distribution.json  독해 지문 낱말(토큰)의 빈도대 분포 — 시험 종류별 · 칸(과제 × 난도 단계)별 누적 덮임, 95 · 98% 에 닿는 빈도대
//   vocab-bands.json         빈도대(1천 낱말군 단위)별 지문 토큰 비중(전체 · 평가원) — 「아는 비율」 추정의 가중치(재료 판본에 묶인다)
//   reading-load.json        회차별 독해 28문항의 읽을 분량(영어 낱말 수 · 장문 세트 지문 중복 제거 · 선지가 지문 조각인 문항 중복 제거)과 필요 속도
//   passage-profile.json     속도 재기용 지문을 고를 기준 — 평가원 독해 지문의 길이 · 문장 길이 · 빈도대 분포
//   sentence-cells.json      검수 3명 통과 문장 미니 문항의 칸별 수
//   vocab-families-kice.json 평가원 지문에서 낱말군이 나온 횟수(빈도대별) · 기능어 비중
//   off-list-top.json        평가원 지문에서 목록 밖으로 떨어진 낱말(많은 순 200) — 분류가 맞는지 눈으로 보는 표본
//   map-coverage.json        안내문 · 도표 문항에서 화면의 문장 지도(splitSentences)가 원문을 덮는 비율
//
// 낱말 → 빈도대: shared_dictionary 의 낱말군 목록(lemma_band 1k~25k · 낱말군마다 굴절 · 파생형 목록 inflections.forms)을 쓴다.
//   ① 형태가 낱말군의 형태 목록에 있으면 그 낱말군의 빈도대(같은 형태가 두 낱말군에 있으면 더 흔한 쪽)
//   ② 없으면 사전의 base_word 를 따라가 한 번 더 ③ 없으면 어미(s · es · ed · ing · ly · 's)를 한 번 떼어 다시
//   ④ 줄임꼴(don't · you're · I'm …)은 앞 낱말로 본다(won't → will · can't → can)
//   ⑤ 그래도 없고 대문자 시작인데 문장 첫 낱말이 아니거나 사전에 아예 없는 낱말이면 고유명사 ⑥ 나머지는 목록 밖(투명한 합성어 classroom · website, 주소 조각 www 등이 여기 든다)
// 숫자 · 기호는 낱말로 세지 않는다. 지문만 센다(발문 · 선지 · 각주 제외 — 각주는 「* 낱말: 뜻」 꼴을 잘라 낸다).
import fs from 'node:fs'
import path from 'node:path'

import { splitSentences } from '../../src/lib/csat/passage-skeleton'
import { arg, serviceDb, writeJson } from '../csat-lecture/env.mts'

const out = path.resolve(arg('out') ?? '')
if (!arg('out')) throw new Error('--out 이 필요하다')
fs.mkdirSync(out, { recursive: true })
const db = await serviceDb()

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- supabase 질의 빌더의 제네릭이 표마다 달라 좁힐 수 없다
async function all<T>(table: string, cols: string, order: string[], filter?: (q: any) => any): Promise<T[]> {
  const rows: T[] = []
  for (let from = 0; ; from += 1000) {
    let q = db.from(table).select(cols)
    if (filter) q = filter(q)
    for (const o of order) q = q.order(o)
    const { data, error } = await q.range(from, from + 999)
    if (error) throw new Error(`${table}: ${error.message}`)
    rows.push(...((data ?? []) as T[]))
    if (!data || data.length < 1000) break
  }
  return rows
}

// ── 낱말군 목록 ─────────────────────────────────────────────
type Dict = { word: string; lemma_band: string | null; base_word: string | null; inflections: { forms?: { form: string }[] } | null }
const dict = await all<Dict>('shared_dictionary', 'word,lemma_band,base_word,inflections', ['word'])
const bandOfForm = new Map<string, number>()
const headOfForm = new Map<string, string>()
const families = new Map<number, string[]>() // 빈도대 → 표제어들
const baseOf = new Map<string, string>()
for (const d of dict) {
  const w = d.word.toLowerCase().trim()
  if (d.base_word) baseOf.set(w, d.base_word.toLowerCase().trim())
  if (!d.lemma_band) continue
  const b = Number(d.lemma_band.replace('k', ''))
  if (!Number.isInteger(b)) continue
  families.set(b, [...(families.get(b) ?? []), w])
  for (const f of [w, ...(d.inflections?.forms ?? []).map((x) => String(x.form).toLowerCase().trim())]) {
    const cur = bandOfForm.get(f)
    if (cur == null || b < cur) { bandOfForm.set(f, b); headOfForm.set(f, w) }
  }
}
const dictWords = new Set(dict.map((d) => d.word.toLowerCase().trim()))
const CONTRACTION: Record<string, string> = { "won't": 'will', "can't": 'can', "shan't": 'shall', "ain't": 'be', "let's": 'let' }
const uncontract = (w: string) => CONTRACTION[w] ?? w.replace(/n't$/, '').replace(/'(re|m|ve|ll|d|s)$/, '')
const strip = (w: string) => [w.replace(/'s$/, ''), w.replace(/ies$/, 'y'), w.replace(/es$/, ''), w.replace(/s$/, ''), w.replace(/ied$/, 'y'), w.replace(/ed$/, ''), w.replace(/ed$/, 'e'), w.replace(/ing$/, ''), w.replace(/ing$/, 'e'), w.replace(/ly$/, '')]
/** 빈도대(1~25) · 'proper'(고유명사) · 'off'(목록 밖) */
function bandOf(raw: string, sentenceInitial: boolean): number | 'proper' | 'off' {
  const w = raw.toLowerCase()
  const direct = bandOfForm.get(w)
  if (direct != null) return direct
  const base = baseOf.get(w)
  if (base && bandOfForm.has(base)) return bandOfForm.get(base)!
  for (const s of strip(w)) if (s !== w && s.length >= 2 && bandOfForm.has(s)) return bandOfForm.get(s)!
  const un = uncontract(w)
  if (un !== w && bandOfForm.has(un)) return bandOfForm.get(un)!
  if (/^[A-Z]/.test(raw) && (!sentenceInitial || !dictWords.has(w))) return 'proper'
  return 'off'
}
/** 낱말 → 낱말군 표제어(빈도대가 정해진 것만) */
function headOf(raw: string): string | null {
  const w = raw.toLowerCase()
  if (headOfForm.has(w)) return headOfForm.get(w)!
  const base = baseOf.get(w)
  if (base && headOfForm.has(base)) return headOfForm.get(base)!
  for (const s of strip(w)) if (s !== w && s.length >= 2 && headOfForm.has(s)) return headOfForm.get(s)!
  const un = uncontract(w)
  return un !== w && headOfForm.has(un) ? headOfForm.get(un)! : null
}
// 기능어(닫힌 부류) — 어휘 확인에서 묻지 않고 아는 것으로 둔다
const FUNCTION = new Set('a an the and or but nor so yet for of in on at to from by with about as into onto over under after before between through during without within against among toward towards upon than then that this these those there here it its he him his she her hers they them their theirs we us our ours you your yours i me my mine who whom whose which what when where why how if because although though while whereas unless until since whether be am is are was were been being have has had having do does did doing will would shall should can could may might must not no yes also very too just only even still more most much many some any all each every both either neither other another such own same one two three first out up down off again once ever never always often not'.split(' '))
/** 지문 → 낱말들(각주 제거 · 문장 첫 낱말 표시) */
function tokens(passage: string): { w: string; initial: boolean }[] {
  const body = passage.replace(/\*+\s*[A-Za-z][A-Za-z -]*\s*[:：][^*]*/g, ' ')
  const outT: { w: string; initial: boolean }[] = []
  let initial = true
  for (const m of body.matchAll(/[A-Za-z]+(?:['’][A-Za-z]+)?|[.!?]["”’)]*\s|[①-⑳]|\([A-Ea-e]\)/g)) {
    const t = m[0]
    if (/^[A-Za-z]/.test(t)) { outT.push({ w: t.replace('’', "'"), initial }); initial = false } else initial = true
  }
  return outT
}
const BANDS = Array.from({ length: 25 }, (_, i) => i + 1)
type Hist = { n: number; band: number[]; proper: number; off: number; fn: number }
const newHist = (): Hist => ({ n: 0, band: BANDS.map(() => 0), proper: 0, off: 0, fn: 0 })
const offSeen = new Map<string, number>()
const familyCount = new Map<string, number>() // 평가원 지문에서 낱말군이 나온 횟수
let kiceFunction = 0
const formCount = new Map<string, Map<string, number>>() // 낱말군 → 지문에 나온 형태별 횟수
function add(h: Hist, passage: string, trackOff = false) {
  for (const t of tokens(passage)) {
    const b = bandOf(t.w, t.initial)
    h.n += 1
    if (b === 'proper') h.proper += 1
    else if (b === 'off') { h.off += 1; if (trackOff) offSeen.set(t.w.toLowerCase(), (offSeen.get(t.w.toLowerCase()) ?? 0) + 1) }
    else { h.band[b - 1] += 1; if (b === 1) { const hd0 = headOf(t.w); if (hd0 && FUNCTION.has(hd0)) h.fn += 1 } if (trackOff) { const hd = headOf(t.w); if (hd) { familyCount.set(hd, (familyCount.get(hd) ?? 0) + 1); const fm = formCount.get(hd) ?? new Map<string, number>(); fm.set(t.w.toLowerCase(), (fm.get(t.w.toLowerCase()) ?? 0) + 1); formCount.set(hd, fm); if (FUNCTION.has(hd)) kiceFunction += 1 } } }
  }
}
const pct = (x: number, n: number) => (n ? Number(((100 * x) / n).toFixed(2)) : null)
/** 누적 덮임(고유명사는 아는 것으로 센다 — 덮임 연구의 관례) · 95 · 98% 에 닿는 빈도대 */
function summary(h: Hist) {
  let acc = h.proper
  const cum: number[] = []
  let at95: number | null = null
  let at98: number | null = null
  for (const b of BANDS) {
    acc += h.band[b - 1]
    const c = h.n ? (100 * acc) / h.n : 0
    cum.push(Number(c.toFixed(2)))
    if (at95 == null && c >= 95) at95 = b
    if (at98 == null && c >= 98) at98 = b
  }
  return { tokens: h.n, proper_pct: pct(h.proper, h.n), off_list_pct: pct(h.off, h.n), band_pct: h.band.map((x) => pct(x, h.n)), cum_pct_with_proper: cum, band_at_95: at95, band_at_98: at98 }
}

// ── 문항 · 칸 ───────────────────────────────────────────────
type Item = { id: string; exam_id: string; no: number; type_id: string | null; stem: string | null; passage: string | null; choices: unknown[] | null }
type Exam = { id: string; kind: string; year: number; grade: number | null; label: string }
type Cell = { item_id: string; primary_task: string; level: number | null; section: string }
const items = await all<Item>('csat_items', 'id,exam_id,no,type_id,stem,passage,choices', ['id'])
const exams = new Map((await all<Exam>('csat_exams', 'id,kind,year,grade,label', ['id'])).map((e) => [e.id, e]))
const cells = new Map((await all<Cell>('csat_skeleton_item_map', 'item_id,primary_task,level,section', ['item_id'], (q) => q.eq('section', 'reading'))).map((c) => [c.item_id, c]))
const kindOf = (it: Item) => { const e = exams.get(it.exam_id); return !e ? 'unknown' : e.kind === 'hakpyeong' ? `hakpyeong_g${e.grade ?? '?'}` : e.kind }
const isKice = (it: Item) => { const k = exams.get(it.exam_id)?.kind; return k === 'suneung' || k === 'mock' }

// 장문 세트 — 같은 회차에서 지문이 글자 그대로 같은 문항들은 지문을 한 번만 센다
const norm = (s: string) => s.replace(/\s+/g, ' ').trim()
const firstOfPassage = new Map<string, string>()
const isFirst = (it: Item) => {
  const k = `${it.exam_id}|${norm(it.passage ?? '')}`
  if (!firstOfPassage.has(k)) firstOfPassage.set(k, it.id)
  return firstOfPassage.get(k) === it.id
}

const byKind = new Map<string, Hist>()
const byCell = new Map<string, { kice: Hist; hakpyeong: Hist; kiceItems: number; hpItems: number }>()
const kiceAll = newHist()
const allH = newHist()
const reading = items.filter((it) => it.no >= 18 && (it.passage ?? '').trim().length > 0).sort((a, b) => a.exam_id.localeCompare(b.exam_id) || a.no - b.no)
for (const it of reading) {
  const first = isFirst(it)
  // 분포(시험 종류별)는 지문을 한 번만 센다. 칸별은 그 칸의 문항이 읽는 지문이라 문항마다 센다
  if (first) {
    const k = kindOf(it)
    if (!byKind.has(k)) byKind.set(k, newHist())
    add(byKind.get(k)!, it.passage!)
    add(allH, it.passage!)
    if (isKice(it)) add(kiceAll, it.passage!, true)
  }
  const c = cells.get(it.id)
  if (c && c.level != null) {
    const key = `${c.primary_task === 'E3' ? 'E2' : c.primary_task}-L${c.level}`
    if (!byCell.has(key)) byCell.set(key, { kice: newHist(), hakpyeong: newHist(), kiceItems: 0, hpItems: 0 })
    const e = byCell.get(key)!
    if (isKice(it)) { add(e.kice, it.passage!); e.kiceItems += 1 } else { add(e.hakpyeong, it.passage!); e.hpItems += 1 }
  }
}
writeJson(path.join(out, 'vocab-distribution.json'), {
  method: 'lemma_band(낱말군 1천 단위 · shared_dictionary) · 지문만 · 고유명사는 아는 것으로 · 목록 밖은 모르는 것으로',
  family_list: { bands: families.size, families: [...families.values()].reduce((s, v) => s + v.length, 0), forms: bandOfForm.size },
  all: summary(allH), kice: summary(kiceAll),
  by_exam_kind: Object.fromEntries([...byKind.entries()].sort().map(([k, h]) => [k, summary(h)])),
  by_cell: Object.fromEntries([...byCell.entries()].sort().map(([k, v]) => [k, { kice_items: v.kiceItems, hakpyeong_items: v.hpItems, kice: v.kiceItems ? summary(v.kice) : null, hakpyeong: v.hpItems ? summary(v.hakpyeong) : null }])),
})
writeJson(path.join(out, 'vocab-bands.json'), {
  note: '가중치 w_b = 그 빈도대 낱말이 지문 토큰에서 차지하는 비율(고유명사 · 목록 밖은 따로). 칸별 가중치는 vocab-distribution.json 의 by_cell',
  kice: { tokens: kiceAll.n, proper: kiceAll.proper / kiceAll.n, off: kiceAll.off / kiceAll.n, w: kiceAll.band.map((x) => x / kiceAll.n) },
  all: { tokens: allH.n, proper: allH.proper / allH.n, off: allH.off / allH.n, w: allH.band.map((x) => x / allH.n) },
  families_per_band: Object.fromEntries([...families.entries()].sort((a, b) => a[0] - b[0]).map(([b, v]) => [b, v.length])),
})

writeJson(path.join(out, 'off-list-top.json'), { kice_off_tokens: kiceAll.off, distinct: offSeen.size, top: [...offSeen.entries()].sort((a, b) => b[1] - a[1]).slice(0, 200) })

{
  const byBand: Record<number, [string, number, string][]> = {}
  const topForm = (hd: string) => [...(formCount.get(hd) ?? new Map<string, number>()).entries()].sort((x, y) => y[1] - x[1] || x[0].localeCompare(y[0]))[0]?.[0] ?? hd
  for (const [hd, n] of familyCount) { const b = bandOfForm.get(hd)!; (byBand[b] ??= []).push([hd, n, topForm(hd)]) }
  for (const b of Object.keys(byBand)) byBand[Number(b)].sort((x, y) => y[1] - x[1] || x[0].localeCompare(y[0]))
  writeJson(path.join(out, 'vocab-families-kice.json'), {
    note: '평가원 독해 지문에서 낱말군(표제어)이 나온 횟수 · 가장 많이 나온 형태 — 어휘 확인 표본을 「지문에 나오는 만큼」 뽑는 데 쓴다. function_tokens = 기능어(닫힌 부류)로 본 토큰 수',
    tokens: kiceAll.n, function_tokens: kiceFunction, function_share: kiceFunction / kiceAll.n, distinct_families: familyCount.size,
    function_words: [...FUNCTION].sort(), by_band: byBand,
  })
}

// 어휘 확인의 층 가중치 — 기준(평가원 · 학평 학년)별. 층 = 1k 내용어 · 2k · 3k · 4k · 5k · 6~10k / 묻지 않는 몫 = 기능어 · 고유명사 · 1만 밖 · 목록 밖
{
  const w = (h: Hist) => { const r = (x: number) => Number((x / h.n).toFixed(4)); const sum = (a: number, b: number) => h.band.slice(a - 1, b).reduce((x, y) => x + y, 0); return { tokens: h.n, functionWords: r(h.fn), properNouns: r(h.proper), c1k: r(h.band[0] - h.fn), b2k: r(h.band[1]), b3k: r(h.band[2]), b4k: r(h.band[3]), b5k: r(h.band[4]), b6_10k: r(sum(6, 10)), beyond10k: r(sum(11, 25)), offList: r(h.off) } }
  const hp = (g: number) => byKind.get(`hakpyeong_g${g}`)
  writeJson(path.join(out, 'vocab-weights-by-basis.json'), {
    note: '기준별 층 가중치(지문 토큰에서 차지하는 비율). kice = 수능 + 모의평가',
    kice: w(kiceAll), hakpyeong_g1: hp(1) ? w(hp(1)!) : null, hakpyeong_g2: hp(2) ? w(hp(2)!) : null, hakpyeong_g3: hp(3) ? w(hp(3)!) : null,
  })
}

// ── 읽을 분량 · 필요 속도 ───────────────────────────────────
const enWords = (s: string) => (s.match(/[A-Za-z]+(?:['’][A-Za-z]+)?/g) ?? []).length
const koChars = (s: string) => (s.match(/[가-힣]/g) ?? []).length
const squash = (s: string) => s.replace(/[①-⑳]|\s+|[^A-Za-z]/g, '').toLowerCase()
const READING_MIN = 45 // 70분 − 듣기 약 25분(듣기 17문항 방송 시간) — 가정
const load: Record<string, unknown>[] = []
for (const e of [...exams.values()].sort((a, b) => a.id.localeCompare(b.id))) {
  const its = reading.filter((it) => it.exam_id === e.id)
  if (its.length !== 28) { load.push({ exam: e.id, label: e.label, skipped: `독해 지문 있는 문항 ${its.length}개(28개가 아님)` }); continue }
  let passage = 0, passageDup = 0, choiceEn = 0, choiceDup = 0, stemKo = 0, choiceKo = 0, stemEn = 0
  const seen = new Set<string>()
  for (const it of its) {
    const p = norm(it.passage ?? '')
    const w = enWords(p)
    if (seen.has(p)) passageDup += w
    else { seen.add(p); passage += w }
    const sq = squash(p)
    stemKo += koChars(it.stem ?? '')
    stemEn += enWords(it.stem ?? '')
    for (const c of (it.choices ?? []).map(String)) {
      const cs = squash(c.replace(/\*+\s*[A-Za-z][^*]*$/, ''))
      // 선지가 지문 조각(어법 · 어휘 밑줄 구간 · 순서 문단)이면 이미 지문에서 센 글이다
      if (cs.length >= 12 && sq.includes(cs)) choiceDup += enWords(c)
      else { choiceEn += enWords(c); choiceKo += koChars(c) }
    }
  }
  const en = passage + choiceEn + stemEn
  load.push({
    exam: e.id, label: e.label, kind: e.kind === 'hakpyeong' ? `hakpyeong_g${e.grade ?? '?'}` : e.kind, year: e.year,
    passage_words: passage, passage_words_removed_as_duplicate: passageDup, choice_en_words: choiceEn, choice_words_removed_as_passage_slices: choiceDup, stem_en_words: stemEn,
    korean_chars: { stem: stemKo, choices: choiceKo },
    english_words_total: en,
    wpm_read_once: Number((en / READING_MIN).toFixed(1)),
    wpm_read60_think40: Number((en / (READING_MIN * 0.6)).toFixed(1)),
    wpm_passage_only_read_once: Number((passage / READING_MIN).toFixed(1)),
  })
}
const okAll = load.filter((x) => typeof x.english_words_total === 'number') as { english_words_total: number; wpm_read_once: number; wpm_read60_think40: number; passage_words: number; kind: string }[]
// 기준값(READING_REQUIRED)은 평가원 회차만으로 낸다. 학평은 학년별로 따로(by_group)
const ok = okAll.filter((x) => x.kind === 'suneung' || x.kind === 'mock')
const range = (xs: number[]) => { const s = [...xs].sort((a, b) => a - b); return { min: s[0], median: s[Math.floor(s.length / 2)], max: s[s.length - 1], mean: Number((s.reduce((a, b) => a + b, 0) / s.length).toFixed(1)) } }
writeJson(path.join(out, 'reading-load.json'), {
  assumption: { reading_minutes: READING_MIN, note: '시험 70분에서 듣기 방송 약 25분을 뺀 값(가정). 듣기 사이에 독해를 푸는 시간은 넣지 않았다. 우리말 발문 · 선지는 낱말로 바꾸지 않고 글자 수만 따로 적는다' },
  exams_counted: ok.length,
  summary: {
    english_words_total: range(ok.map((x) => x.english_words_total)), passage_words: range(ok.map((x) => x.passage_words)),
    wpm_read_once: range(ok.map((x) => x.wpm_read_once)), wpm_read60_think40: range(ok.map((x) => x.wpm_read60_think40)),
    by_group: Object.fromEntries(['suneung', 'mock', 'hakpyeong_g1', 'hakpyeong_g2', 'hakpyeong_g3'].map((g) => { const xs = okAll.filter((x) => x.kind === g); return [g, xs.length ? { exams: xs.length, english_words_total: range(xs.map((x) => x.english_words_total)), passage_words: range(xs.map((x) => x.passage_words)), wpm_read_once: range(xs.map((x) => x.wpm_read_once)), wpm_read60_think40: range(xs.map((x) => x.wpm_read60_think40)) } : null] })),
    suneung_only: { wpm_read_once: range(ok.filter((x) => x.kind === 'suneung').map((x) => x.wpm_read_once)), wpm_read60_think40: range(ok.filter((x) => x.kind === 'suneung').map((x) => x.wpm_read60_think40)) },
  },
  by_exam: load,
})

// ── 속도 재기용 지문의 기준(평가원 독해 지문 프로필) ─────────
const prof: { words: number; sentWords: number; cum3k: number; cum5k: number; level: number | null; long: boolean; group: string }[] = []
for (const it of reading.filter((x) => isFirst(x))) {
  const p = it.passage!
  const h = newHist(); add(h, p)
  const ss = splitSentences(p).map((r) => p.slice(r.start, r.end)).filter((s) => enWords(s) >= 3)
  const s = summary(h)
  prof.push({ words: h.n, sentWords: ss.length ? h.n / ss.length : 0, cum3k: s.cum_pct_with_proper[2], cum5k: s.cum_pct_with_proper[4], level: cells.get(it.id)?.level ?? null, long: it.no >= 41, group: isKice(it) ? 'kice' : kindOf(it) })
}
const q = (xs: number[], p: number) => { const s = [...xs].sort((a, b) => a - b); return Number(s[Math.min(s.length - 1, Math.floor(p * s.length))].toFixed(1)) }
const stat = (xs: number[]) => ({ p10: q(xs, 0.1), p25: q(xs, 0.25), median: q(xs, 0.5), p75: q(xs, 0.75), p90: q(xs, 0.9) })
const single = prof.filter((x) => !x.long && x.group === 'kice')
writeJson(path.join(out, 'passage-profile.json'), {
  note: '평가원(수능 · 모의평가) 독해 지문 — 한 문항 지문(18~40번)과 장문(41~45번)을 가른다. 덮임 = 고유명사 포함 누적',
  single_passages: { n: single.length, words: stat(single.map((x) => x.words)), words_per_sentence: stat(single.map((x) => x.sentWords)), cum_cover_3k: stat(single.map((x) => x.cum3k)), cum_cover_5k: stat(single.map((x) => x.cum5k)) },
  by_level: Object.fromEntries([1, 2, 3, 4].map((l) => { const xs = single.filter((x) => x.level === l); return [`L${l}`, xs.length ? { n: xs.length, words: stat(xs.map((x) => x.words)), words_per_sentence: stat(xs.map((x) => x.sentWords)), cum_cover_3k: stat(xs.map((x) => x.cum3k)) } : null] })),
  long_passages: { n: prof.filter((x) => x.long && x.group === 'kice').length, words: stat(prof.filter((x) => x.long && x.group === 'kice').map((x) => x.words)) },
  // 학평 학년별 한 문항 지문(18~40번) — 같은 잣대
  by_group: Object.fromEntries(['kice', 'hakpyeong_g1', 'hakpyeong_g2', 'hakpyeong_g3'].map((g) => { const xs = prof.filter((x) => !x.long && x.group === g); return [g, xs.length ? { n: xs.length, words: stat(xs.map((x) => x.words)), words_per_sentence: stat(xs.map((x) => x.sentWords)), cum_cover_3k: stat(xs.map((x) => x.cum3k)), cum_cover_5k: stat(xs.map((x) => x.cum5k)) } : null] })),
})

// ── 문장 미니 문항의 칸별 수(검수 3명 통과 · 열린 것) ─────────
type Probe = { probe_id: string; item_id: string; kind: string; state: string; review: { votes?: number } }
const probes = await all<Probe>('csat_cause_probe', 'probe_id,item_id,kind,state,review', ['probe_id'], (x) => x.eq('kind', 'sentence').eq('state', 'open'))
const sc = new Map<string, { kice: string[]; hakpyeong: string[] }>()
for (const p of probes.filter((x) => x.review?.votes === 3)) {
  const c = cells.get(p.item_id)
  const key = c && c.level != null ? `${c.primary_task === 'E3' ? 'E2' : c.primary_task}-L${c.level}` : 'no-cell'
  if (!sc.has(key)) sc.set(key, { kice: [], hakpyeong: [] })
  ;(p.item_id.startsWith('H') ? sc.get(key)!.hakpyeong : sc.get(key)!.kice).push(p.probe_id)
}
const kiceCells = [...byCell.entries()].filter(([, v]) => v.kiceItems > 0).map(([k]) => k)
writeJson(path.join(out, 'sentence-cells.json'), {
  open_sentence_minis: probes.length,
  kice_cells_with_items: kiceCells.length,
  kice_cells_with_6_or_more: [...sc.entries()].filter(([, v]) => v.kice.length >= 6).map(([k]) => k).sort(),
  by_cell: Object.fromEntries(kiceCells.sort().map((k) => [k, { kice_items_in_cell: byCell.get(k)!.kiceItems, kice_minis: sc.get(k)?.kice.length ?? 0, hakpyeong_minis: sc.get(k)?.hakpyeong.length ?? 0, short_of_6: Math.max(0, 6 - (sc.get(k)?.kice.length ?? 0)) }])),
  probe_ids: Object.fromEntries([...sc.entries()].sort().map(([k, v]) => [k, v])),
})

// ── 화면의 문장 지도 — 안내문 · 도표에서 원문을 덮는 비율 ─────
const mc = reading.filter((it) => it.type_id === 'R-NOTICE' || it.type_id === 'R-CHART').map((it) => {
  const p = it.passage!
  const cover = splitSentences(p).reduce((s, r) => s + p.slice(r.start, r.end).trim().length, 0) / p.trim().length
  return { id: it.id, kice: isKice(it), cover }
})
writeJson(path.join(out, 'map-coverage.json'), {
  note: '화면의 문장 지도는 문장 단위 표가 아니라 원문을 splitSentences 로 나눠 만든다(passage-skeleton). 덮는 비율 = 나눈 조각의 글자 수 합 ÷ 원문 글자 수',
  items: mc.length, under_90: mc.filter((x) => x.cover < 0.9).length, under_99: mc.filter((x) => x.cover < 0.99).length, min: Number(Math.min(...mc.map((x) => x.cover)).toFixed(4)),
  kice: { items: mc.filter((x) => x.kice).length, under_99: mc.filter((x) => x.kice && x.cover < 0.99).length },
})
if (arg('check-passages')) {
  const ps = JSON.parse(fs.readFileSync(path.resolve(arg('check-passages')!), 'utf8')) as { id: string; passage_en: string }[]
  writeJson(path.join(out, 'passage-check.json'), ps.map((x) => {
    const h = newHist(); add(h, x.passage_en)
    const ss = splitSentences(x.passage_en).map((r) => x.passage_en.slice(r.start, r.end)).filter((t) => enWords(t) >= 3)
    const sm = summary(h)
    const sw = ss.map((t) => enWords(t))
    return { id: x.id, words: h.n, sentences: ss.length, words_per_sentence: Number((h.n / Math.max(1, ss.length)).toFixed(1)), longest_sentence: Math.max(...sw), cum_cover_3k: sm.cum_pct_with_proper[2], cum_cover_5k: sm.cum_pct_with_proper[4], beyond_3k_words: h.n - Math.round((sm.cum_pct_with_proper[2] / 100) * h.n), off_list_pct: sm.off_list_pct, proper_pct: sm.proper_pct }
  }))
}
console.log(JSON.stringify({ reading_items: reading.length, kice_tokens: kiceAll.n, all_tokens: allH.n, exams_counted: ok.length, kice_95: summary(kiceAll).band_at_95, kice_98: summary(kiceAll).band_at_98, off_pct: summary(kiceAll).off_list_pct, proper_pct: summary(kiceAll).proper_pct, wpm: range(ok.map((x) => x.wpm_read_once)) }))

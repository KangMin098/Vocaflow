// scripts/csat/corpus-sync.mjs
//
// **기출 원장(corpus.json)을 DB 로 올린다 — 유형 · 회차 · 문항.**
//
// 분석(csat_item_analyses)은 여기서 건드리지 않는다. 이 스크립트는 **원본 자료**만 다루고,
// 분석은 `analysis-drain-import.mjs` 가 따로 올린다. 둘을 섞으면 코퍼스를 다시 만들 때마다
// 분석이 날아갈 위험이 생긴다.
//
// upsert 다 — 몇 번을 돌려도 결과가 같다. **삭제는 하지 않는다**: 코퍼스에서 사라진 문항이
// 있어도 DB 에서 지우지 않는다. 지우면 그 문항에 달린 분석이 CASCADE 로 함께 사라진다.
// 사라진 문항은 화면에 보고만 하고, 지우는 것은 사람이 결정한다.
//
// 딱 하나 예외가 `--prune-listening` 이다 — **듣기 행을 지운다.** 사용자가 「듣기는 전체에서
// 제외」를 지시했고(2026-09-03), 듣기에는 분석이 한 건도 없어 CASCADE 로 잃을 것이 없다.
// 그래도 **지우기 전에 다시 센다**: 듣기 문항에 분석이 하나라도 붙어 있거나, 듣기가 아닌 문항이
// 듣기 유형을 물고 있으면 **아무것도 지우지 않고 멈춘다.** 지시가 옳아도 전제가 바뀌었을 수 있고,
// 그때 지우면 되돌릴 수 없다. 플래그를 따로 둔 이유도 같다 — 평상시 동기화에 삭제가 묻어가면 안 된다.
// (원장 `corpus.json` 에는 듣기 문항이 그대로 남는다. 되살리려면 여기서 다시 올리면 된다.)
//
// 실행:
//   node scripts/csat/corpus-sync.mjs            (미리보기 — 쓰지 않는다)
//   node scripts/csat/corpus-sync.mjs --commit
//   node scripts/csat/corpus-sync.mjs --commit --prune-listening
//   node scripts/csat/corpus-sync.mjs --commit --prune-stale        (코퍼스에서 빠진 문항 · 분석 0건일 때만)
//   node scripts/csat/corpus-sync.mjs --set hakpyeong --items H2603G1#31,... [--commit] (지정 원문만 · 유형/회차 불변)

import fs from 'node:fs'
import { isDeepStrictEqual } from 'node:util'
import path from 'node:path'
import { createClient } from '@supabase/supabase-js'
import { examMetaOf, isKiceExam, listeningEndOf, parseExamId } from './lib-exam-id.mjs'
import { sourceOverwrites } from './lib-source-repair.mjs'

const HAKPYEONG_ID_PREFIX = 'H' // apps/web/src/lib/csat/exam-id.ts 와 같다(학평 id 문법 H{YY}{MM}G{학년})

const COMMIT = process.argv.includes('--commit')
const PRUNE_LISTENING = process.argv.includes('--prune-listening')
const PRUNE_STALE = process.argv.includes('--prune-stale')
const ALLOW_SOURCE_OVERWRITE = process.argv.includes('--allow-source-overwrite')
const DIR = path.resolve('scripts/csat/data')

/**
 * **어느 집합을 올리나** — `kice`(기본, corpus.json) | `hakpyeong`(corpus-hakpyeong.json).
 * 집합이 다르면 **서로의 행을 보지 않는다**: 잔여 문항 비교·삭제는 같은 집합 안에서만 하고,
 * 유형의 현행/폐지 상태는 평가원 원장만 정한다(학평은 없는 유형만 더한다).
 * 이걸 안 가르면 학평을 올리는 순간 평가원 802문항이 «코퍼스에 없는 문항» 이 된다.
 */
const SET = process.argv.includes('--set') ? process.argv[process.argv.indexOf('--set') + 1] : 'kice'
const ONLY = process.argv.includes('--items') ? new Set((process.argv[process.argv.indexOf('--items') + 1] ?? '').split(',')) : null
if (!['kice', 'hakpyeong'].includes(SET)) throw new Error(`--set 은 kice | hakpyeong: ${SET}`)
if (ONLY && (ONLY.has('') || PRUNE_LISTENING || PRUNE_STALE)) throw new Error('--items 는 비어 있거나 삭제 옵션과 함께 쓸 수 없다')
if (ONLY && ONLY.size > 100) throw new Error('--items 원문 수리는 회당 최대 100문항이다 — 범위를 나눠 대조 후 실행한다')
const inSet = (id) => (SET === 'kice' ? isKiceExam(id) : !isKiceExam(id))
// 미리보기에서도 거부한다 — 잘못된 조합을 --commit 을 붙이는 순간에야 알게 하지 않는다
if (PRUNE_LISTENING && SET !== 'kice') {
  console.error('  ✗ --prune-listening 은 평가원 집합(--set kice, 기본)에서만 쓴다 — 아무것도 지우지 않았다')
  process.exit(1)
}

function env(name) {
  if (process.env[name]) return process.env[name]
  for (const f of ['.env.local', '.env', 'apps/web/.env.local', 'apps/web/.env']) {
    if (!fs.existsSync(f)) continue
    const m = fs.readFileSync(f, 'utf8').match(new RegExp(`^${name}\\s*=\\s*(.+)$`, 'm'))
    if (m) return m[1].trim().replace(/^["']|["']$/g, '')
  }
  return null
}

const URL = env('NEXT_PUBLIC_SUPABASE_URL') ?? env('SUPABASE_URL')
const KEY = env('SUPABASE_SERVICE_ROLE_KEY') ?? env('SUPABASE_SERVICE_KEY')
if (!URL || !KEY) throw new Error('SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY 를 못 찾았다 (.env.local 확인)')
const db = createClient(URL, KEY, { auth: { persistSession: false } })

/**
 * `csat_items` 전량을 **고유 키(pk id) 커서**로 읽는다 — `id > 마지막 id` · `order('id')` · 1,000행씩.
 * OFFSET(`range`) 페이징은 뒤 쪽일수록 앞을 다시 훑어 표가 크면 죽는다(offset-paging-budget 실측 656,988행) —
 * 커서는 산출물(id 순 전량)이 같고 깊이 비용이 없다. 한 쪽이 1,000행 미만이면 끝이다.
 */
async function readAllCsatItems(columns, failLabel) {
  const PAGE = 1000
  const rows = []
  let cursor = null
  for (;;) {
    let q = db.from('csat_items').select(columns)
    if (cursor !== null) q = q.gt('id', cursor)
    const { data, error } = await q.order('id').limit(PAGE)
    if (error) throw new Error(`${failLabel}: ${error.message}`)
    const page = data ?? []
    rows.push(...page)
    if (page.length < PAGE) break
    const last = page[page.length - 1]?.id
    if (typeof last !== 'string') throw new Error(`${failLabel}: 커서(id)가 없다 — 다음 쪽을 읽을 수 없다`)
    cursor = last
  }
  return rows
}

const corpus = JSON.parse(fs.readFileSync(path.join(DIR, SET === 'kice' ? 'corpus.json' : 'corpus-hakpyeong.json'), 'utf8'))
if (corpus.items.some((i) => !inSet(i.exam))) throw new Error(`${SET} 원장에 다른 집합의 회차가 섞였다`)
const typeTable = JSON.parse(fs.readFileSync(path.join(DIR, 'classified.json'), 'utf8')).types

// ── 유형 ──────────────────────────────────────────────────────────────
// 사정권(in_scope)은 **듣기가 아닌 것**이다. 유형표의 sec 로 정한다 — 번호가 아니라 유형이
// 판정 근거여야 2014 회차(듣기 22번까지)에서도 어긋나지 않는다.
// ⚠️ **듣기는 DB 로 올리지 않는다** (사용자 지시 2026-09-03 「듣기는 전체에서 제외」).
//    올려 두면 `csat_items` 를 세는 모든 화면·질의가 우리가 손대지도 않는 520문항을 함께 세고,
//    유형 목록에는 학습자가 영원히 못 볼 듣기 유형 18개가 남는다.
//    원장(corpus.json)에는 남겨 둔다 — 거기서는 "45문항 중 28을 떴다" 를 확인하는 자리 표시다.
const available = corpus.items.filter((i) => i.in_scope)
if (ONLY && [...ONLY].some((id) => !available.some((i) => i.id === id))) throw new Error('--items 에 현재 집합의 사정권 원장에 없는 문항이 있다')
const scopeItems = available.filter((i) => !ONLY || ONLY.has(i.id))
const usedTypes = new Set(scopeItems.map((i) => i.type_id).filter(Boolean))
const recentTypes = new Set(scopeItems.filter((i) => i.year >= 2023 && i.type_id).map((i) => i.type_id))
const types = typeTable
  .filter((t) => t.sec !== '듣기')
  .filter((t) => usedTypes.has(t.id))
  .map((t) => ({
    id: t.id,
    name: t.name,
    section: t.sec,
    in_scope: t.sec !== '듣기',
    status: recentTypes.has(t.id) ? 'active' : 'retired',
    match_pattern: t.match,
  }))

// ── 회차 ──────────────────────────────────────────────────────────────
const examMap = new Map()
for (const it of corpus.items) {
  const e = examMap.get(it.exam) ?? {
    id: it.exam,
    label: it.exam_label,
    kind: it.exam_kind,
    year: it.year,
    month: it.month,
    form: parseExamId(it.exam)?.form ?? null,
    listening_end: listeningEndOf(it.exam),
    organizer: examMetaOf(it.exam).organizer,
    grade: examMetaOf(it.exam).grade,
    exam_year: examMetaOf(it.exam).exam_year,
    item_count: 0,
    has_answer_key: false,
    source_note: null,
  }
  e.item_count += 1
  if (it.answer != null) e.has_answer_key = true
  examMap.set(it.exam, e)
}
// 정답표가 없는 회차는 그 사실을 회차 행에 적어 둔다 — 화면이 "왜 비었나" 를 설명할 수 있어야 한다
for (const e of examMap.values()) {
  if (!e.has_answer_key) e.source_note = SET === 'kice' ? '평가원 정답표 PDF 가 실제로는 듣기 대본 — 정답·배점 미상' : '정답표를 읽지 못함 — 정답·배점 미상'
}
const exams = [...examMap.values()]

// ── 문항 ──────────────────────────────────────────────────────────────
const items = scopeItems.map((it) => ({
  id: it.id,
  exam_id: it.exam,
  no: it.no,
  section: it.section,
  in_scope: it.in_scope,
  type_id: it.type_id,
  stem: it.stem,
  passage: it.passage,
  choices: it.choices,
  answer: it.answer,
  answers: it.answers,
  points: it.points,
  high_score: it.high_score,
  body_ok: Boolean(it.passage && it.choices) && !it.body_suspect,
  raw_block: null,
}))

console.log(`  유형 ${types.length} · 회차 ${exams.length} · 사정권 문항 ${items.length} (듣기 ${corpus.items.length - items.length}문항 제외)`)
console.log(`  정답 보유 ${items.filter((i) => i.answer != null).length}`)
console.log(`  현행 유형 ${types.filter((t) => t.status === 'active').length} · 폐지 ${types.filter((t) => t.status === 'retired').length}`)
if (ONLY) console.log('  지정 문항 원문만 갱신 — 유형·회차·다른 문항·기존 분석을 쓰거나 삭제하지 않는다')

if (!COMMIT) {
  console.log('\n  미리보기다 — 아무것도 쓰지 않았다. 올리려면 --commit')
  process.exit(0)
}

async function upsert(table, rows, chunk = 500) {
  for (let i = 0; i < rows.length; i += chunk) {
    const { error } = await db.from(table).upsert(rows.slice(i, i + chunk), { onConflict: 'id' })
    if (error) throw new Error(`${table}: ${error.message}`)
    process.stdout.write(`\r  ${table} ${Math.min(i + chunk, rows.length)}/${rows.length}`)
  }
  process.stdout.write('\n')
}

if (ONLY) {
  const { data: current, error: readError } = await db.from('csat_items').select('id,type_id,stem,choices,answer,answers,passage,body_ok').in('id', items.map((i) => i.id))
  if (readError) throw new Error(readError.message)
  const byId = new Map(current.map((i) => [i.id, i]))
  // A source repair must not overwrite manually restored choices, answers or
  // raw blocks with a regenerated corpus's older fields.
  for (const it of items) {
    const old = byId.get(it.id)
    if (!old || ['type_id', 'stem', 'choices', 'answer', 'answers'].some((k) => !isDeepStrictEqual(old[k], it[k]))) throw new Error(`${it.id}: 기존 문항 정보가 원장과 다르다 — 지정 원문 동기화 전에 대조 필요(쓰기 없음)`)
  }
  let changed = 0
  for (const it of items) {
    const old = byId.get(it.id)
    if (old.passage === it.passage && old.body_ok === it.body_ok) continue
    let write = db.from('csat_items').update({ passage: it.passage, body_ok: it.body_ok }).eq('id', it.id)
    write = old.passage == null ? write.is('passage', null) : write.eq('passage', old.passage)
    const { data: written, error } = await write.select('id')
    if (error || written?.length !== 1) throw new Error(`${it.id}: ${error?.message ?? '갱신 대상이 없다'} — 이미 갱신된 원문은 유지되며 같은 범위로 재실행한다`)
    changed += 1
    await new Promise((resolve) => setTimeout(resolve, 350))
  }
  console.log(`  지정 원문 ${changed}건 갱신 · ${items.length - changed}건 동일 — 정답·선지·raw_block 보존, 해시가 바뀐 분석은 DB 게이트가 자동 보류한다`)
  process.exit(0)
}
// 전체 동기화는 원장 값으로 문항을 통째로 덮는다. DB 의 지문·선지는 원장 뒤에 따로 정정된다
// (공식 문제지 대조 수리 · 띄어쓰기 정리) — 재생성 원장과 다르면 **아무것도 쓰지 않고 멈춘다.**
// 2026-10-24 평가원 표본 40 중 33 이 달랐다: 그대로 올렸다면 각주 복원 · 선지 잔여물 정정이 조용히 되돌아간다.
// 다른 문항을 의도적으로 되돌릴 때만 --allow-source-overwrite. 수리는 source-repair 로 기록해 원장에 남긴다.
{
  const current = await readAllCsatItems('id, passage, choices', '원문 대조 읽기 실패')
  const overwritten = sourceOverwrites(current, items)
  if (overwritten.length && !ALLOW_SOURCE_OVERWRITE) {
    console.error(`  ✋ DB 원문과 다른 문항 ${overwritten.length}개 — 덮어쓰지 않고 멈춘다(쓰기 없음). 예: ${overwritten.slice(0, 10).join(' ')}`)
    console.error('     원장을 DB 에 맞추려면 source-repair 로 공식 문제지 수리를 기록한 뒤 원장을 다시 만든다.')
    process.exit(1)
  }
  if (overwritten.length) console.log(`  ⚠️ --allow-source-overwrite: DB 원문 ${overwritten.length}개를 원장 값으로 덮는다`)
}
if (SET === 'kice') {
  await upsert('csat_types', types)
} else {
  // 유형 상태(현행/폐지)는 평가원 원장의 몫이다 — 학평은 **DB 에 없는 유형만** 더한다.
  // 평가원 최근 회차에 없는 유형이므로 status 는 retired(문항 FK 를 세우려고 두는 행).
  const { data: have, error } = await db.from('csat_types').select('id')
  if (error) throw new Error(error.message)
  const known = new Set((have ?? []).map((t) => t.id))
  const missing = types.filter((t) => !known.has(t.id)).map((t) => ({ ...t, status: 'retired' }))
  if (missing.length) {
    console.log(`  · 평가원 원장에 없는 유형 ${missing.length}개를 retired 로 더한다: ${missing.map((t) => t.id).join(' ')}`)
    await upsert('csat_types', missing)
  }
}
await upsert('csat_exams', exams)
await upsert('csat_items', items)

// 이번에 안 올린 DB 문항 — **지우지 않고 보고만 한다.** 갈래가 둘이고 뜻이 다르다:
//   · 듣기(`section='듣기'`) — 이제 안 올린다. 분석이 0건이라 지워도 잃을 것이 없지만,
//     **삭제는 사용자 확인이 필요한 동작**이라 여기서 하지 않는다.
//   · 그 밖 — 코퍼스에서 빠진 문항이다. 지우면 딸린 분석이 CASCADE 로 함께 사라진다.
// ⚠️ **페이지를 넘겨 가며 읽는다.** PostgREST 는 한 번에 1,000행까지만 준다 —
//    그냥 `select` 하면 1,350행 중 1,000행만 와서 "남은 문항 406개" 같은 **틀린 수**를 보고한다
//    (실측 2026-09-03. 잘린 줄 모르고 그 수를 믿을 뻔했다).
// 같은 집합 안에서만 비교한다 — 다른 집합의 행은 «빠진 문항» 이 아니다
const dbIds = (await readAllCsatItems('id, section', '잔여 문항 읽기 실패')).filter((r) => inSet(r.id))
const have = new Set(items.map((i) => i.id))
const stale = (dbIds ?? []).filter((r) => !have.has(r.id))
const listening = stale.filter((r) => r.section === '듣기')
const gone = stale.filter((r) => r.section !== '듣기')
if (listening.length) {
  console.log(`  · DB 에 남은 듣기 문항 ${listening.length}개 — 이제 올리지 않는다. 지우려면 사용자 확인 뒤 삭제할 것`)
}
// ── 코퍼스에서 빠진 문항 삭제 (--prune-stale) ────────────────────────
//
// 무효화된 회차의 잔여 행이다. 실측: `M2009` 는 문제지 PDF 가 `M2106` 것과 md5 동일이라
// 회차를 통째로 뺐는데 DB 행 28개가 남았다. **남겨 두면 DB 에 「틀린 본문」이 남는다** —
// 그 행들의 지문은 실제로 M2106 의 것이다. 무효화했다는 사실 자체는 CHANGELOG 와
// 코드 주석에 남아 있으므로, 잘못된 본문까지 보관할 이유가 없다.
//
// ⚠️ **분석이 하나라도 딸려 있으면 지우지 않는다** — CASCADE 로 함께 사라진다.
//    지시가 옳아도 전제가 바뀌었을 수 있고, 그때 지우면 되돌릴 수 없다.
if (PRUNE_STALE && gone.length) {
  const ids = gone.map((r) => r.id)
  let attached = 0
  for (let i = 0; i < ids.length; i += 200) {
    const { count, error: aErr } = await db
      .from('csat_item_analyses')
      .select('*', { count: 'exact', head: true })
      .in('item_id', ids.slice(i, i + 200))
    if (aErr) throw new Error(aErr.message)
    attached += count ?? 0
  }
  if (attached > 0) {
    console.log(`  ✗ 코퍼스에 없는 문항 ${gone.length}개에 분석 ${attached}건이 딸려 있다 — 아무것도 지우지 않았다`)
  } else {
    const d = await db.from('csat_items').delete().in('id', ids).select('id')
    if (d.error) throw new Error(`잔여 문항 삭제: ${d.error.message}`)
    console.log(`  · 코퍼스에 없는 문항 ${d.data?.length ?? 0}개 삭제 (딸린 분석 0건)`)
    gone.length = 0
  }
}

if (gone.length) {
  // **분석이 붙었는지 실제로 세어 말한다.** "분석이 CASCADE 로 사라진다" 를 무조건 적어 두면
  // 그 경고가 참인지 거짓인지 아무도 모르게 되고, 정말 위험한 날에도 똑같이 읽힌다.
  const ids = gone.map((r) => r.id)
  let withAnalyses = 0
  for (let i = 0; i < ids.length; i += 200) {
    const { count, error: aErr } = await db
      .from('csat_item_analyses')
      .select('*', { count: 'exact', head: true })
      .in('item_id', ids.slice(i, i + 200))
    if (aErr) throw new Error(aErr.message)
    withAnalyses += count ?? 0
  }
  const risk = withAnalyses > 0 ? `분석 ${withAnalyses}건이 딸려 있다 — 지우면 CASCADE 로 사라진다` : '딸린 분석 0건 — 지워도 잃을 것이 없다'
  console.log(`  ⚠ 코퍼스에 없는 DB 문항 ${gone.length}개 (${risk}): ${gone.slice(0, 5).map((r) => r.id).join(' ')}`)
}
// ── 듣기 행 삭제 (--prune-listening) ─────────────────────────────────
// 듣기 유형은 평가원 원장의 몫이고, 이 블록은 표 전체의 듣기 행을 지운다 — 학평 집합으로 돌리면
// 평가원 듣기 행까지 지운다(PR #123 리뷰). 그래서 평가원 집합에서만 받고, 문항 삭제도 평가원 id 로 좁힌다.
/** 평가원 문항만 — 학평 행은 이 삭제의 대상이 아니다 */
const kiceOnly = (q) => q.not('id', 'like', `${HAKPYEONG_ID_PREFIX}%`)
if (PRUNE_LISTENING) {
  // 전제를 **지금 다시 잰다.** 예전에 0이었다는 것은 근거가 아니다.
  const countOf = async (table, build) => {
    const { count, error } = await build(db.from(table).select('*', { count: 'exact', head: true }))
    if (error) throw new Error(`${table}: ${error.message}`)
    return count ?? 0
  }
  const listeningItems = await countOf('csat_items', (q) => kiceOnly(q.eq('section', '듣기')))
  const listeningTypes = await countOf('csat_types', (q) => q.eq('section', '듣기'))
  const stuckInScope = await countOf('csat_items', (q) => kiceOnly(q.eq('section', '듣기').eq('in_scope', true)))

  // 듣기 문항에 붙은 분석 — 하나라도 있으면 멈춘다(CASCADE 로 사라진다)
  const { data: lIds, error: lErr } = await kiceOnly(db.from('csat_items').select('id').eq('section', '듣기'))
  if (lErr) throw new Error(lErr.message)
  let attached = 0
  for (let i = 0; i < (lIds ?? []).length; i += 200) {
    attached += await countOf('csat_item_analyses', (q) =>
      q.in('item_id', lIds.slice(i, i + 200).map((r) => r.id)),
    )
  }
  // 듣기가 아닌 문항이 듣기 유형을 물고 있으면 유형 삭제가 FK 로 막힌다(NO ACTION)
  const { data: lTypeIds, error: tErr } = await db.from('csat_types').select('id').eq('section', '듣기')
  if (tErr) throw new Error(tErr.message)
  const orphanRisk = (lTypeIds ?? []).length
    ? await countOf('csat_items', (q) => q.in('type_id', lTypeIds.map((r) => r.id)).neq('section', '듣기'))
    : 0

  console.log(`
  듣기 삭제 예정 — 문항 ${listeningItems} · 유형 ${listeningTypes}`)
  const blockers = []
  if (attached > 0) blockers.push(`듣기 문항에 분석 ${attached}건이 붙어 있다 (CASCADE 로 사라진다)`)
  if (stuckInScope > 0) blockers.push(`듣기인데 in_scope=true 인 문항 ${stuckInScope}개 — 경계가 어긋나 있다`)
  if (orphanRisk > 0) blockers.push(`듣기 유형을 문 비듣기 문항 ${orphanRisk}개 — 유형 삭제가 막힌다`)
  if (blockers.length) {
    console.log('  ✗ 아무것도 지우지 않았다:')
    for (const b of blockers) console.log(`      · ${b}`)
    process.exit(1)
  }

  // 문항 → 유형 순서. 반대로 하면 `csat_items.type_id` FK(NO ACTION)에 막힌다.
  const di = await kiceOnly(db.from('csat_items').delete().eq('section', '듣기')).select('id')
  if (di.error) throw new Error(`문항 삭제: ${di.error.message}`)
  const dt = await db.from('csat_types').delete().eq('section', '듣기').select('id')
  if (dt.error) throw new Error(`유형 삭제: ${dt.error.message}`)
  console.log(`  · 삭제 완료 — 문항 ${di.data?.length ?? 0} · 유형 ${dt.data?.length ?? 0}`)
}

console.log('→ csat_types · csat_exams · csat_items 적재 완료')

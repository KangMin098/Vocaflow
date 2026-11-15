// scripts/csat/build-skeleton-data.mjs
//
// **지문 골격을 구워 낸다 — 런타임이 `passage` 를 영영 안 만지게.**
//
// ── 왜 빌드 시점인가 ──────────────────────────────────────────────────
// 학습자 경로(`lib/csat/learner.ts`)는 RLS 를 따르는 클라이언트를 **일부러** 쓴다.
// service_role 을 들이면 실수 한 번에 지문이 샌다. 그런데 `csat_items.passage` 는 RLS 가
// 걸려 있어 그 클라이언트로는 못 읽는다 — 공개 뷰(`csat_items_public`)에 컬럼 자체가 없다.
//
// 그래서 골격을 **미리 구워 커밋한다**(`lib/csat/anchor-data/` 와 같은 방식):
//   · 런타임은 `passage` 를 만질 길이 아예 없다 — 주석이 아니라 **구조**가 막는다
//   · 유출 검사가 빌드 시점에 돌고, 산출물은 사람이 열어 볼 수 있다
//   · 조회 왕복 0
//
// ── 나가는 것 ─────────────────────────────────────────────────────────
// 문장마다 **길이(문자 수)** 와, 분석이 근거로 든 **인용문**뿐이다. 인용문은 이미
// `learner.ts` 가 `evidence_quote` 로 내보내던 것이고 우리 저작물인 해설의 일부다.
//
// ⚠️ **유출이 한 건이라도 잡히면 아무것도 쓰지 않는다.** 부분 산출물을 남기면 다음 사람이
//    그걸 «정상» 으로 여긴다. 검사는 정규화해서 견준다 — 그대로 견주면 지문의 don’t 와
//    인용문의 don't 가 달라 43문항이 거짓 양성으로 잡히고, 그 속에 진짜 유출이 묻힌다.
//
// ── 앵커 ──────────────────────────────────────────────────────────────
//   · `answer_locus.quote`            — 정답 근거. body_ok=true 589/589 로 찾힌다
//   · `choice_analysis[].how_to_reject` 속 영어 조각 — 오답 **배제** 근거(`from: 'reject'`)
//   · 못 찾으면 `why_tempting` 속 영어 조각 — 그 자리는 이 선지를 지우지 않고 **끌어당긴다**
//     (`from: 'tempt'`). 화면이 다르게 말해야 하므로 출처를 함께 굽는다
//   · `sentence_index` 는 **쓰지 않는다** — 일치율 65% 라 3문항 중 1문항이 틀린 문장을
//     칠한다(`scripts/csat/anchor-inventory.mjs` 머리말 참조)
//
// 재실행 안전하다. 같은 DB 에 대해 몇 번을 돌려도 같은 파일이 나온다.
//
//   node scripts/csat/build-skeleton-data.mjs            # 예행 — 쓰지 않고 수치만
//   node scripts/csat/build-skeleton-data.mjs --write    # 실제로 쓴다
//   node scripts/csat/build-skeleton-data.mjs --set hakpyeong [--add-only] [--commit]
//       학평은 DB 표(csat_item_skeletons)에 굽는다. --add-only = **표에 없는 문항의 새 행만 넣는다**(기존 행을 덮지도 지우지도 않는다 — S16).
//       예행(--commit 없음)은 새로 넣을 수 · 원천이 바뀐 기존 행 수 · 지금은 굽히지 않는 기존 행 수를 낸다.
//       --rebake-changed = **원천(지문 · 분석 판본)이 바뀐 기존 행만 다시 굽는다**(그 행을 덮어쓴다 — 백업은 마이그레이션으로 먼저 · S17). --add-only 와 함께 쓸 수 있다.

import fs from 'node:fs'
import path from 'node:path'
import { isKiceExam } from './lib-exam-id.mjs'

for (const f of ['apps/web/.env.local', '.env.local']) {
  try {
    for (const line of fs.readFileSync(path.resolve(f), 'utf8').split('\n')) {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/)
      if (m && !process.env[m[1]]) process.env[m[1]] = m[2].trim().replace(/^["']|["']$/g, '')
    }
  } catch {
    /* 없으면 다음 후보 */
  }
}

const WRITE = process.argv.includes('--write')
// 출력은 **스크립트가 있는 저장소** 기준 — 환경 파일 때문에 다른 워크트리에서 실행해도 남의 워크트리에 쓰지 않는다
const OUT = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), '../../apps/web/src/lib/csat/skeleton-data')

const { createClient } = await import('@supabase/supabase-js')
const { findQuote, normalizeForMatch } = await import('../../apps/web/src/lib/csat/quote-match.ts')
const { buildSkeleton } = await import('../../apps/web/src/lib/csat/passage-skeleton.ts')

const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false },
})

// ⚠️ 페이징한다 — PostgREST 는 1,000행에서 조용히 끊는다(오류가 아니라 «적게 받음»).
const PAGE = 1000
async function page(table, sel, tune = (q) => q) {
  const out = []
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await tune(db.from(table).select(sel)).range(from, from + PAGE - 1)
    if (error) {
      console.error(`${table} 조회 실패:`, error.message)
      process.exit(1)
    }
    out.push(...data)
    if (data.length < PAGE) break
  }
  return out
}

const analyses = await page('csat_item_analyses', 'item_id, version, answer_locus, choice_analysis', (q) =>
  q.eq('status', 'published').order('item_id').order('version', { ascending: false }),
)
const latest = new Map()
for (const r of analyses) if (!latest.has(r.item_id)) latest.set(r.item_id, r)

// ⚠️ `type_id` 를 함께 굽는다 — 없으면 «이 유형은 근거가 지문의 어디에 있나» 같은 분석이
//    **매번 DB 를 타야** 하고, 망이 끊기면 못 한다(실측: 그 이유로 3사이클 미뤄졌다).
//    골격이 스스로를 설명하게 두면 그 분석은 영원히 오프라인이다.
// 집합: 기본 평가원. 학평은 `--set hakpyeong` (학습자에게 열린 발행분만 굽는 단계는 별도 — 학평 전면 적용 P2).
// 거르지 않으면 104개 학평 회차의 골격이 미발행분까지 저장소에 구워진다(2026-10-01 가드가 잡음).
const SET_ARG = process.argv.indexOf('--set')
const SET = SET_ARG >= 0 ? process.argv[SET_ARG + 1] : 'kice'
if (SET !== 'kice' && SET !== 'hakpyeong') throw new Error(`--set ${SET}: kice | hakpyeong`)
// 평가원 = 파일(커밋) · 학평 = DB 표 csat_item_skeletons(학평 원문 조각은 저장소에 넣지 않는다 · 학습자는 발행분만 RLS)
const items = (await page('csat_items', 'id, exam_id, no, type_id, passage, body_ok', (q) => q.order('id'))).filter((r) =>
  SET === 'kice' ? isKiceExam(r.exam_id) : !isKiceExam(r.exam_id),
)

// 영어 조각 · 오답 자리 찾기 규칙은 끌리는 구절 드레인(lure-drain-*)과 같은 모듈을 쓴다.
const { locateChoice } = await import('./lib-fragments.mjs')

// ── 노출 예산 — 임계값을 지어내지 않는다 ────────────────────────────────
//
// 규칙은 하나다: **새 화면은 어느 지문에서도 지금보다 더 드러내지 않는다.**
// 지금 배포 중인 화면(`learner.ts` 의 `evidence_quote` 단독)이 실제로 얼마나 드러내는지
// **매번 다시 재서**(1차 통과) 그 최대치를 예산으로 쓴다. 손으로 고른 수는 없다.
//
// 예산을 넘으면 **오답 조각부터 긴 것을 뺀다.** 정답 인용문은 손대지 않는다 — 그건 이미
// 배포 중인 동작이고, 줄이면 기존 화면의 퇴행이다. 오답 조각은 «어디인지» 를 가리키는
// 표지라서 짧아도 제 일을 한다.
//
// ⚠️ 예산이 없으면 평균 뒤에 최악이 숨는다. 실측: 전체 18.0% 인데 한 문항은 **59.5%** 였다
//    (내용일치 유형은 선지 다섯이 각기 다른 줄에 대응하는 것이 설계라 다섯을 합치면 지문
//     대부분이 덮인다). 평균만 보면 영영 안 보인다.
// ⚠️ **임계값을 손으로 박지 않는다 — 산출물에서 유도한다.**
//    2026-09-15 에는 `0.371` 을 박아 두었는데, 그것은 그날 잰 값의 **스냅샷**이었다.
//    기출이 늘고 지문이 복구되면서 실제 「answer 단독 최대」는 0.36786 으로 **내려갔고**,
//    박아 둔 수는 그만큼 헐거워져 한 문항이 0.36882 로 상한을 넘었다. 회귀
//    (`skeleton-data.test.ts`)는 같은 값을 **데이터에서 유도**하므로 그것이 잡아냈다 —
//    즉 검사는 옳았고 **굽는 쪽만 옛날 숫자를 들고 있었다.** 그래서 여기서도 유도한다.
const REJECT_MAX = 35

/** 낱말 경계에서 자른다 — 말 중간에서 끊으면 표지 구실을 못 한다. */
function clip(quote, max) {
  if (quote.length <= max) return quote
  const cut = quote.slice(0, max)
  const sp = cut.lastIndexOf(' ')
  return (sp > max * 0.5 ? cut.slice(0, sp) : cut).trim()
}

/**
 * 예산 안으로 앵커를 줄인다. 정답은 그대로, 오답은 `REJECT_MAX` 로 자르고,
 * 그래도 넘으면 **긴 오답부터** 뺀다. 못 지키면 정답만 남긴다(= 현행과 같아진다).
 */
function fitBudget(anchors, passageLen, ceiling) {
  const budget = Math.floor(passageLen * ceiling)
  const answer = anchors.filter((a) => a.id === 'answer')
  const rejects = anchors
    .filter((a) => a.id !== 'answer')
    .map((a) => ({ ...a, quote: clip(a.quote, REJECT_MAX) }))
    .sort((x, y) => y.quote.length - x.quote.length)

  let used = answer.reduce((n, a) => n + a.quote.length, 0)
  const kept = []
  // 짧은 것부터 담아 **개수를 최대화**한다 — 앵커 하나가 선지 하나이므로,
  // 긴 것 하나보다 짧은 것 여럿이 학습자에게 낫다.
  //
  // ⚠️ **`reject` 를 먼저 다 담고 나서 `tempt` 를 담는다.** 섞어서 길이만으로 고르면
  //    「끌리는 자리」가 「지우는 근거」를 예산에서 밀어낼 수 있고, 그건 새 기능이 기존
  //    앵커를 조용히 빼앗는 것이다 — 화면은 멀쩡해 보이고 대응만 약해진다.
  const shortestFirst = (xs) => [...xs].reverse()
  for (const r of [
    ...shortestFirst(rejects.filter((x) => x.from !== 'tempt')),
    ...shortestFirst(rejects.filter((x) => x.from === 'tempt')),
  ]) {
    if (used + r.quote.length > budget) continue
    kept.push(r)
    used += r.quote.length
  }
  return [...answer, ...kept].sort((a, b) => a.id.localeCompare(b.id))
}

function allStrings(v, out = []) {
  if (typeof v === 'string') out.push(v)
  else if (Array.isArray(v)) for (const x of v) allStrings(x, out)
  else if (v && typeof v === 'object') for (const x of Object.values(v)) allStrings(x, out)
  return out
}

// ── 1차 통과: 상한을 잰다 ────────────────────────────────────────────
//
// 배포 중인 화면(`learner.ts` 의 `evidence_quote`)이 어느 지문에서 가장 많이 드러내는가.
// **인용문 길이가 아니라 골격이 실제로 칠하는 글자 수**로 잰다 — 정규화 때문에 둘이 다르고,
// 회귀도 칠해진 글자로 재기 때문이다(다르게 재면 상한이 미묘하게 어긋난다).
let CEILING = 0
let ceilingId = ''
for (const it of items) {
  const a = latest.get(it.id)
  if (!a?.answer_locus?.quote || !it.passage || !it.body_ok) continue
  const { skeleton } = buildSkeleton(it.passage, [{ id: 'answer', quote: a.answer_locus.quote, from: 'answer' }])
  const shown = skeleton.sentences.reduce((b, sn) => b + sn.reveals.reduce((c, r) => c + r.text.length, 0), 0)
  const ratio = shown / skeleton.chars
  if (ratio > CEILING) {
    CEILING = ratio
    ceilingId = it.id
  }
}
if (!(CEILING > 0)) {
  console.error('상한을 못 쟀다 — answer 앵커가 붙는 문항이 하나도 없다. 아무것도 쓰지 않는다.')
  process.exit(1)
}

const byExam = new Map()
let built = 0
let skippedNoBody = 0
let skippedNoAnchor = 0
let leaks = []
let revealed = 0
let passageChars = 0
let anchorsTotal = 0
let droppedByBudget = 0
let worstRatio = 0
let worstId = ''

for (const it of items) {
  const a = latest.get(it.id)
  if (!a || !it.passage) continue
  if (!it.body_ok) {
    // 지문이 잘린 문항이다. 골격을 그리면 **막대 개수부터 거짓말**이 된다.
    skippedNoBody += 1
    continue
  }

  const anchors = []
  if (a.answer_locus?.quote) anchors.push({ id: 'answer', quote: a.answer_locus.quote, from: 'answer' })
  for (const ch of a.choice_analysis || []) {
    if (ch.n == null) continue
    // ① 「지우는 근거」 ② 「끌리는 이유」 ③ 드레인이 채운 「끌리는 구절」(lure_quote) 순서. ②③ 은 이 선지를 지우지 않고
    //    **끌어당기는** 자리라 `from: 'tempt'` 로 갈라 두고 화면이 다르게 말한다. 정답 선지에는 ①만(lib-fragments.mjs).
    const hit = locateChoice(ch, it.passage, findQuote)
    if (hit) anchors.push({ id: `reject:${ch.n}`, quote: hit.quote, from: hit.from, ...(hit.lure ? { lure: true } : {}) })
  }
  if (!anchors.length) {
    skippedNoAnchor += 1
    continue
  }

  const fitted = fitBudget(anchors, it.passage.length, CEILING)
  const { skeleton, placements } = buildSkeleton(it.passage, fitted)

  // 유출 검사 — 정규화해서 견준다.
  const ids = new Set(fitted.map((x) => x.id))
  const normQuotes = fitted.map((x) => normalizeForMatch(x.quote).text)
  const maxQuote = Math.max(...fitted.map((x) => x.quote.length))
  for (const str of allStrings(skeleton)) {
    if (ids.has(str)) continue
    const ns = normalizeForMatch(str).text
    if (!normQuotes.some((q) => q.includes(ns)) || str.length > maxQuote) {
      leaks.push({ id: it.id, sample: str.slice(0, 60) })
      break
    }
  }

  passageChars += it.passage.length
  let itemRevealed = 0
  for (const s of skeleton.sentences) for (const r of s.reveals) itemRevealed += r.text.length
  revealed += itemRevealed
  if (itemRevealed / it.passage.length > worstRatio) {
    worstRatio = itemRevealed / it.passage.length
    worstId = it.id
  }
  anchorsTotal += fitted.length
  droppedByBudget += anchors.length - fitted.length

  if (!byExam.has(it.exam_id)) byExam.set(it.exam_id, [])
  byExam.get(it.exam_id).push({
    id: it.id,
    no: it.no,
    type_id: it.type_id ?? null,
    chars: skeleton.chars,
    sentences: skeleton.sentences,
    anchors: placements,
  })
  built += 1
}

const pct = (x, y) => (y ? ((100 * x) / y).toFixed(1) : '—')
console.log(`\n골격 ${built}문항 · 앵커 ${anchorsTotal}개 · 회차 ${byExam.size}`)
console.log(`  지문 잘림(body_ok=false)으로 건너뜀   ${skippedNoBody}`)
console.log(`  앵커가 하나도 안 붙어 건너뜀          ${skippedNoAnchor}`)
console.log(`  드러난 글자 / 지문 글자               ${revealed} / ${passageChars} (${pct(revealed, passageChars)}%)`)
console.log(`  한 문항 최대 노출                     ${(worstRatio * 100).toFixed(1)}% (${worstId})  [상한 ${(CEILING * 100).toFixed(2)}% — answer 단독 최대, ${ceilingId}]`)
console.log(`  예산 때문에 뺀 오답 앵커              ${droppedByBudget}`)

if (leaks.length) {
  // **아무것도 쓰지 않는다.** 부분 산출물은 다음 사람에게 «정상» 으로 보인다.
  console.error(`\n❌ 원문 유출 ${leaks.length}건 — 아무것도 쓰지 않는다`)
  for (const l of leaks.slice(0, 5)) console.error(`   ${l.id}: ${JSON.stringify(l.sample)}`)
  process.exit(1)
}
console.log('  원문 유출                             0  <- 경계 지켜짐')

if (SET === 'hakpyeong') {
  // ── 학평: DB 표에 굽는다 ── 재실행 안전(같은 원천이면 같은 행 · upsert). 지금 굽히지 않는 학평 행은 지운다
  //    (분석이 바뀌어 근거를 못 찾게 된 문항의 옛 골격이 남지 않게). 쓰기는 --commit 일 때만.
  const crypto = await import('node:crypto')
  const ids = [...byExam.keys()]
  const { data: exRows, error: exErr } = ids.length ? await db.from('csat_exams').select('id, label').in('id', ids) : { data: [], error: null }
  if (exErr) throw new Error(exErr.message)
  const labelOf = new Map((exRows ?? []).map((e) => [e.id, e.label]))
  const passageOf = new Map(items.map((it) => [it.id, it.passage]))
  const rows = [...byExam].flatMap(([examId, list]) =>
    list.map((sk) => ({
      item_id: sk.id,
      exam_id: examId,
      exam_label: labelOf.get(examId) ?? examId,
      data: sk,
      source_hash: crypto.createHash('sha256').update(`${passageOf.get(sk.id) ?? ''}|${latest.get(sk.id)?.version ?? ''}`).digest('hex'),
    })),
  )
  // 지금 표에 있는 행 전부 — 1,000행에서 잘리면 지울 옛 행을 놓친다(CONVENTIONS 페이징) → item_id 커서로 끝까지
  const have = []
  for (let cursor = ''; ; ) {
    let q = db.from('csat_item_skeletons').select('item_id, source_hash').order('item_id').limit(1000)
    if (cursor) q = q.gt('item_id', cursor)
    const { data, error: hErr } = await q
    if (hErr) throw new Error(hErr.message)
    have.push(...data)
    if (data.length < 1000) break
    cursor = data[data.length - 1].item_id
  }
  const keep = new Set(rows.map((r) => r.item_id))
  const drop = have.map((r) => r.item_id).filter((id) => !keep.has(id))
  console.log(`학평 골격 DB: 쓸 행 ${rows.length} · 지울 옛 행 ${drop.length} (회차 ${ids.length})`)
  const haveHash = new Map(have.map((r) => [r.item_id, r.source_hash]))
  const fresh = rows.filter((r) => !haveHash.has(r.item_id))
  const changed = rows.filter((r) => haveHash.has(r.item_id) && haveHash.get(r.item_id) !== r.source_hash)
  console.log(`  표에 없는 새 행 ${fresh.length} · 원천(지문 · 분석 판본)이 바뀐 기존 행 ${changed.length} · 지금은 굽히지 않는 기존 행 ${drop.length}`)
  const reportArg = process.argv.indexOf('--report')
  if (reportArg >= 0) fs.writeFileSync(path.resolve(process.argv[reportArg + 1]), JSON.stringify({ rows: rows.length, fresh: fresh.map((r) => r.item_id), changed: changed.map((r) => r.item_id), not_baked_now: drop }, null, 1))
  if (process.argv.includes('--rebake-changed')) {
    // 원천이 바뀐 기존 행만 덮어쓴다 — 옛 분석의 근거 자리가 계속 그려지는 것을 없앤다. 그 밖의 기존 행은 그대로
    if (!process.argv.includes('--commit')) console.log(`예행이다(--rebake-changed). 덮어쓸 행 ${changed.length}`)
    else {
      for (let i = 0; i < changed.length; i += 200) {
        const batch = changed.slice(i, i + 200).map((r) => ({ ...r, built_at: new Date().toISOString() }))
        const { error } = await db.from('csat_item_skeletons').upsert(batch, { onConflict: 'item_id' })
        if (error) throw new Error(`골격 적재(바뀐 행): ${error.message}`)
      }
      console.log(`→ csat_item_skeletons 다시 구운 행 ${changed.length}`)
    }
    if (!process.argv.includes('--add-only')) process.exit(0)
  }
  if (process.argv.includes('--add-only')) {
    // 새 행만 — 기존 행은 덮지도 지우지도 않는다. 같은 문항을 두 번 넣지 않게 insert + ignoreDuplicates
    if (!process.argv.includes('--commit')) { console.log('예행이다(--add-only). DB 에 쓰려면 --commit'); process.exit(0) }
    for (let i = 0; i < fresh.length; i += 200) {
      const batch = fresh.slice(i, i + 200).map((r) => ({ ...r, built_at: new Date().toISOString() }))
      const { error } = await db.from('csat_item_skeletons').upsert(batch, { onConflict: 'item_id', ignoreDuplicates: true })
      if (error) throw new Error(`골격 적재(새 행): ${error.message}`)
    }
    console.log(`→ csat_item_skeletons 새 행 ${fresh.length} (기존 행 무변경 · 지움 0)`)
    process.exit(0)
  }
  if (!process.argv.includes('--commit')) {
    console.log('예행이다. DB 에 쓰려면 --commit')
    process.exit(0)
  }
  // 순서: **옛 행 지우기 → 새 행 올리기.** 행 하나는 한 문항의 완결된 골격(그 문항의 원천만으로 구움)이라
  // 중간에 실패해도 반쪽 행은 생기지 않는다. 해로운 것은 «분석이 바뀌었는데 옛 근거 자리가 계속 칠해지는» 낡은 행이므로
  // 그것부터 없앤다 — 실패하면 최악은 「골격 없음」(화면은 지도를 안 그린다)이고, 재실행이 그대로 채운다(멱등).
  // 지울 id 는 100개씩 나눠 보낸다(한 URL 에 전부 실으면 게이트웨이 URI 상한에 걸린다 — Codex 게이트 지적).
  for (let i = 0; i < drop.length; i += 100) {
    const { error } = await db.from('csat_item_skeletons').delete().in('item_id', drop.slice(i, i + 100))
    if (error) throw new Error(`옛 골격 지우기: ${error.message}`)
  }
  for (let i = 0; i < rows.length; i += 200) {
    const batch = rows.slice(i, i + 200).map((r) => ({ ...r, built_at: new Date().toISOString() }))
    const { error } = await db.from('csat_item_skeletons').upsert(batch, { onConflict: 'item_id' })
    if (error) throw new Error(`골격 적재: ${error.message}`)
  }
  console.log(`→ csat_item_skeletons ${rows.length}행 · 지움 ${drop.length}`)
  process.exit(0)
}

// ── 강의 문장 번호 보호 ─────────────────────────────────────────────
// 강의 대본은 `sentence:k`(0-기반)로 문장 지도를 가리킨다. 지문이 고쳐져 문장 수가 바뀌면 번호가 밀려
// **범위 안에서 조용히 엉뚱한 문장**을 가리킨다(2026-10-10: 맨 앞 3글자 조각이 지워져 2문항 9개 큐가 한 칸씩 밀림).
// 그래서 강의가 있는 문항의 문장 수가 바뀌면 이름을 대고 멈춘다 — 강의 참조를 고친 뒤 `--accept-shift` 로 굽는다.
const LECTURE = path.resolve(OUT, '../lecture-data')
const shifted = []
if (fs.existsSync(LECTURE)) {
  const lectured = new Set()
  for (const f of fs.readdirSync(LECTURE).filter((f) => f.endsWith('.json') && f !== 'index.json')) {
    const walk = (o) => {
      if (!o || typeof o !== 'object') return
      if (typeof o.item_id === 'string') lectured.add(o.item_id)
      for (const v of Object.values(o)) walk(v)
    }
    walk(JSON.parse(fs.readFileSync(path.join(LECTURE, f), 'utf8')))
  }
  for (const [examId, list] of byExam) {
    const prevFile = path.join(OUT, `${examId}.json`)
    if (!fs.existsSync(prevFile)) continue
    const prev = JSON.parse(fs.readFileSync(prevFile, 'utf8'))
    const prevItems = new Map((Array.isArray(prev) ? prev : (prev.items ?? [])).map((x) => [x.id, x]))
    for (const it of list) {
      const p = prevItems.get(it.id)
      if (p && lectured.has(it.id) && p.sentences.length !== it.sentences.length) shifted.push(`${it.id} 문장 ${p.sentences.length}→${it.sentences.length}`)
    }
  }
}
if (shifted.length) {
  console.log(`\n⚠️ 강의가 있는 문항의 문장 수가 바뀌었다 ${shifted.length}건 — 강의 sentence:k 참조를 고친 뒤 --accept-shift`)
  for (const s of shifted) console.log(`   ${s}`)
  if (WRITE && !process.argv.includes('--accept-shift')) process.exit(1)
}

if (!WRITE) {
  console.log('\n예행이다. 아무것도 안 썼다. 실제로 구우려면 --write 를 붙일 것.')
  await new Promise((r) => setTimeout(r, 100))
  process.exit(0)
}

fs.mkdirSync(OUT, { recursive: true })
let bytes = 0
const index = []
// 회차 이름. 한 번만 읽는다(29행).
const { data: examRows } = await db.from('csat_exams').select('id, label')
const examLabel = new Map((examRows ?? []).map((e) => [e.id, e.label]))

for (const [examId, list] of [...byExam].sort((a, b) => a[0].localeCompare(b[0]))) {
  list.sort((x, y) => x.no - y.no)
  const file = path.join(OUT, `${examId}.json`)
  // 회차 이름을 함께 굽는다 — 이것이 없으면 「다음 기출」이 이름 하나 때문에 DB 를 쳐야 하고,
  // 그 한 번이 유형 전체 분석 **432행·633 kB** 를 끌고 온다(실측 2026-09-15 · R-BLANK).
  const json = JSON.stringify({ exam_id: examId, exam_label: examLabel.get(examId) ?? examId, items: list })
  fs.writeFileSync(file, json)
  bytes += json.length
  index.push({ exam_id: examId, items: list.length })
}
fs.writeFileSync(
  path.join(OUT, 'index.json'),
  JSON.stringify({ built: new Date().toISOString(), exams: index }, null, 2),
)
console.log(`\n✅ ${byExam.size}개 파일 · ${(bytes / 1024).toFixed(0)} KB → ${path.relative(process.cwd(), OUT)}`)

await new Promise((r) => setTimeout(r, 100))
process.exit(0)

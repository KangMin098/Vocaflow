// scripts/play/guide/guide-drain-import.mjs
//
// **이끎 초안 드레인 ②/② — 에이전트가 쓴 chunk-NN.out.json 을 검사하고(기본) 넣는다(--commit).**
//
// 2판(C3): 에이전트는 고리(loop)·근거 쪽·쪽 주석 초안·채울 낱말(fill)만 쓴다. 세 순간은 여기서
// momentsFromLoop 로 그 고리의 틀에서 끌어낸다(순간별 질문 없음). 쪽 주석은 언제나 미확정으로 들어간다 —
// 확정은 사람이 어드민 주석 편집기에서 한다. 그래서 page_notes.unconfirmed 는 초안 단계에서 막지 않는다.
//
// 넣기 전에:
//   0. 섬 1~3 이면 고리 질문·세 순간 영어가 섬 낱말 + 이야기 낱말 안인지(englishOutsideIsland) — 밖이면 막는다.
//   1. applyDraftRules — 근거 쪽 없는 질문·헷갈리는 생각을 버리고, 섬 1~3 규칙을 맞춘다.
//      버린 재료 수 / 대상 재료 수 = 「초안에서 버려진 비율」 을 출력하고 runs.jsonl 에 남긴다.
//   2. guidePublishGate — 초안 단계에서 막혀도 되는 사유(검수·소리·세 판 중 소리 몫)를 뺀 나머지가
//      있으면 그 책은 넣지 않는다(금지 문구·위험 잇기·재료 빠짐).
//   3. 기존 elements 를 읽어 guide 키 하나만 더한다(다른 키를 덮지 않는다).
//
// 쓰기 경로: 기존 서버 저장 RPC `play_book_bundle_save`(revision 낙관 잠금 + 해시). --commit 없으면 쓰지 않는다.
// 재실행 안전: 이미 guide 가 있는 꾸러미는 건너뛴다. revision 이 바뀌었으면 RPC 가 거절한다.
//
// 실행:
//   pnpm dlx tsx scripts/play/guide/guide-drain-import.mjs [--dir scripts/play/guide/drain]          # 검사만
//   pnpm dlx tsx scripts/play/guide/guide-drain-import.mjs --commit --actor <제작자 auth uid>
//   --print 를 주면 합친 elements 를 <dir>/merged-<bookId>.json 으로도 적는다.

import fs from 'node:fs'
import path from 'node:path'

import { bundleSha256 } from '../../../apps/web/src/lib/play-factory/book-bundle-hash.ts'
import { DRAFT_FIXES, applyDraftRules, draftPageNotes } from '../../../apps/web/src/lib/play-factory/guide-draft-input.ts'
import { englishOutsideIsland, momentsFromLoop } from '../../../apps/web/src/lib/play-factory/guide-templates.ts'
import { guidePublishGate } from '../../../apps/web/src/lib/play-factory/guide-pack.ts'

const arg = (n) => {
  const i = process.argv.indexOf(`--${n}`)
  return i >= 0 ? process.argv[i + 1] : null
}
const COMMIT = process.argv.includes('--commit')
const PRINT = process.argv.includes('--print')
const ACTOR = arg('actor')
const DIR = path.resolve(arg('dir') ?? 'scripts/play/guide/drain')
const RUNS = path.resolve('scripts/play/guide/runs.jsonl')
if (COMMIT && !ACTOR) throw new Error('--commit 에는 --actor <제작자 uid> 가 필요합니다(제작·검수 계정 분리)')

/** 초안 단계에서는 아직 없어도 되는 사유 — 검수·소리·세 판(소리 몫)·쓰임/권리/낱말(관문 입력 미정). */
const DRAFT_OK = /^(review\.|ready\.voice\.|ready\.variant\.|ready\.page_notes\.unconfirmed$|rights$|usage$|words$)/

const TEXT_KEYS = ['parentKo', 'parentTipKo', 'en', 'pipKo']

/** 에이전트 출력 → 2판 초안. 세 순간은 틀에서 끌어내고, 에이전트가 고친 문장(answer 제외)만 얹는다. */
function buildDraft(out, item) {
  const o = out.guide
  const island = item.input.island
  const loop = o.loop ? { ...o.loop, estimate_scored: false } : undefined
  const draft = {
    version: 1, grade: o.grade ?? 'B', island, learnKo: o.learnKo,
    abilities: o.abilities, hasFacts: o.hasFacts, materialsKo: o.materialsKo, hazards: o.hazards,
    producer: ACTOR ?? undefined, reviews: [],
  }
  if (o.question) draft.question = o.question // 1판 재료 — 규칙이 검사만 한다
  if (o.misconception) draft.misconception = o.misconception
  if (!loop) return draft
  draft.loop = loop
  const pn = o.page_notes
  if (pn) draft.page_notes = draftPageNotes(loop.kind, pn.page ?? loop.evidence_page, pn.items ?? [], { count: pn.count, pairs: pn.pairs, order: pn.order })
  const fill = { thing: o.fill?.thing ?? '', thingKo: o.fill?.thingKo ?? '', topic: item.input.topic }
  const { moments, linkKind } = momentsFromLoop(loop, fill, o.linkKind)
  for (const k of ['open', 'point', 'link']) {
    const edit = o.moments?.[k]
    if (!edit) continue
    for (const t of TEXT_KEYS) if (typeof edit[t] === 'string' && edit[t].trim()) moments[k][t] = edit[t]
    if (edit.answer) moments[k].answer = edit.answer // 규칙이 자유 질문을 걷고 기록한다
  }
  draft.moments = moments
  draft.linkKind = linkKind
  return draft
}

function loadEnv() {
  const f = path.resolve('apps/web/.env.local')
  if (!fs.existsSync(f)) return
  for (const line of fs.readFileSync(f, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/)
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '')
  }
}

const outs = fs.existsSync(DIR) ? fs.readdirSync(DIR).filter((f) => /^chunk-\d+\.out\.json$/.test(f)).sort() : []
if (!outs.length) { console.log(`${DIR} 에 .out.json 이 없습니다`); process.exit(0) }

let db = null
if (COMMIT || PRINT) {
  loadEnv()
  const { createClient } = await import('@supabase/supabase-js')
  db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })
}

const stats = { books: 0, ready: 0, blocked: 0, written: 0, candidates: 0, dropped: 0, droppedKinds: {}, loopKinds: {}, loopChanged: 0 }
for (const f of outs) {
  const chunk = JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8'))
  const src = JSON.parse(fs.readFileSync(path.join(DIR, f.replace('.out.json', '.json')), 'utf8'))
  for (const out of chunk.items ?? []) {
    stats.books++
    const item = (src.items ?? []).find((x) => x.input.bookId === out.bookId)
    if (!item || !out.guide) { stats.blocked++; console.log(`  ✗ ${out.bookId}: 원 청크 항목 또는 guide 없음`); continue }
    const pageCount = item.input.pages.length
    const draft = buildDraft(out, item)
    const { guide, dropped, candidates } = applyDraftRules(draft, { pageCount })
    stats.candidates += candidates
    stats.dropped += dropped.filter((d) => !DRAFT_FIXES.has(d)).length
    if (guide.loop) stats.loopKinds[guide.loop.kind] = (stats.loopKinds[guide.loop.kind] ?? 0) + 1
    if (guide.loop && item.loopGuess && item.loopGuess.kind !== guide.loop.kind) stats.loopChanged++
    for (const d of dropped) stats.droppedKinds[d] = (stats.droppedKinds[d] ?? 0) + 1
    const gate = guidePublishGate({ guide, revision: item.revision, pageCount, rightsOk: true, usageOk: true, wordsOk: true })
    const storyWords = [...item.input.islandWords, out.guide.fill?.thing ?? '']
    const enTexts = [guide.loop?.question_en, ...['open', 'point', 'link'].map((k) => guide.moments?.[k]?.en)].filter(Boolean)
    const outside = [...new Set(enTexts.flatMap((t) => englishOutsideIsland(t, guide.island, storyWords)))]
    const blocking = gate.reasons.filter((r) => !DRAFT_OK.test(r))
    if (outside.length) blocking.push(`english_outside_island(${outside.join('|')})`)
    if (blocking.length) { stats.blocked++; console.log(`  ✗ ${out.bookId}: ${blocking.join(', ')}`); continue }
    stats.ready++
    console.log(`  ✓ ${out.bookId}${dropped.length ? ` (버림·고침 ${dropped.join(', ')})` : ''}`)
    if (!db) continue

    const { data: row, error } = await db.from('play_book_bundles').select('id,book_id,revision,elements').eq('id', item.bundleId).single()
    if (error || !row) { console.log(`    읽기 실패: ${error?.message}`); continue }
    if (row.elements?.guide) { console.log('    이미 guide 가 있어 건너뜀'); continue }
    const elements = { ...row.elements, guide }
    if (PRINT) fs.writeFileSync(path.join(DIR, `merged-${row.book_id}.json`), JSON.stringify(elements, null, 2))
    if (!COMMIT) continue
    const { error: e2 } = await db.rpc('play_book_bundle_save', {
      p_actor: ACTOR, p_book: row.book_id, p_edition: null, p_expected_revision: row.revision,
      p_elements: elements, p_hash: bundleSha256(elements), p_submit: false,
    })
    if (e2) console.log(`    저장 실패: ${e2.message}`)
    else stats.written++
  }
}

const dropRate = stats.candidates ? stats.dropped / stats.candidates : 0
console.log(`책 ${stats.books} · 넣을 수 있음 ${stats.ready} · 막힘 ${stats.blocked} · 씀 ${stats.written}${COMMIT ? '' : ' (드라이런)'}`)
console.log(`근거 재료 ${stats.candidates} 중 버림 ${stats.dropped} — 버린 비율 ${(dropRate * 100).toFixed(1)}%`)
console.log(`고리 유형 ${JSON.stringify(stats.loopKinds)} · 판정 초안과 다르게 쓴 책 ${stats.loopChanged} · 쪽 주석은 모두 미확정(사람 확정 대기)`)
fs.mkdirSync(path.dirname(RUNS), { recursive: true })
fs.appendFileSync(RUNS, JSON.stringify({ at: new Date().toISOString(), dir: path.relative(process.cwd(), DIR), commit: COMMIT, ...stats, dropRate }) + '\n')

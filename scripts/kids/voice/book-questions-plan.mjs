// scripts/kids/voice/book-questions-plan.mjs
// Play 500 「책 질문」 소리(promptAudio) 요청 계획 — 순수 계획, 호출·DB·대기열 쓰기 없음.
// stem-ten.mjs 는 책 한 권 = 요청 하나(질문 3줄)였다. 여기서는 여러 책의 질문 줄을 요청당 문장 상한
// (cfg.sentences_per_request_max)까지 이어 담는다. 대상·글 검사·해시 장부·묶기는 대기열 모듈(targets·assemble·cli)을 그대로 쓴다.
//
//   node scripts/kids/voice/book-questions-plan.mjs [--readiness <file>] [--out <file>] [--priority 0] [--no-write]
// 재실행 안전: 입력은 읽기만, --out 파일 하나만 덮어쓴다. queue.json 에 넣거나 승인하지 않는다.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { assemble, dedupe, segmentKey, totals } from './queue/assemble.mjs'
import { scopeSha } from './queue/cli.mjs'
import { ROOT, VOICE_DIR, loadConfig } from './queue/config.mjs'
import { textCheck } from './queue/targets.mjs'

const PREP = path.join(ROOT, 'scripts/play/today-prep')
export const QUESTION_SLICES = ['s1a', 's1b', 's2a', 's2b', 's3', 's4', 's5', 's6', 's7']
const SKIP_QUEUE_STATES = new Set(['blocked', 'split'])

const clean = (t) => String(t ?? '').trim()

/**
 * 책마다 최신 검수 질문 글 3줄을 고른다(순수).
 * - 일반 묶음(s1a~s7): readiness.mts 와 같은 거르기(skipped_reason·replace_candidate 없음, 질문 3개). 검수 반영본(review-fixes-*)은 이미 묶음 파일에 들어가 있다.
 * - s7 은 review-s7 의 route=s7 판정이 pass 여야 한다.
 * - s7-supplement(별도 5권 재검수)는 더 늦은 검수라 묶음보다 앞선다. independent_review.verdict=pass 이고 hold 가 없을 때만.
 * 반환 Map bookId → { source, questions[3] } 과 보류 Map bookId → 사유.
 */
export function questionSources({ slices, reviewS7 = { items: [] }, supplement = { items: [] } }) {
  const chosen = new Map(), held = new Map()
  const s7Verdict = new Map(reviewS7.items.filter((r) => r.route === 's7').map((r) => [r.bookId, r.verdict]))
  for (const [slice, file] of Object.entries(slices)) {
    for (const it of file.items ?? []) {
      const qs = (it.questions ?? []).map((q) => clean(q.text))
      if (it.skipped_reason || it.replace_candidate || qs.length !== 3) {
        if (!chosen.has(it.bookId)) held.set(it.bookId, `${slice}: ${it.replace_candidate ? 'replace_candidate' : clean(it.skipped_reason) || `questions=${qs.length}`}`.slice(0, 200))
        continue
      }
      if (slice === 's7' && s7Verdict.get(it.bookId) !== 'pass') { held.set(it.bookId, `review-s7 verdict ${s7Verdict.get(it.bookId) ?? 'missing'}`); continue }
      const prev = chosen.get(it.bookId)
      if (prev && prev.questions.join('\n') !== qs.join('\n')) { chosen.delete(it.bookId); held.set(it.bookId, `ambiguous: ${prev.source}·${slice} 질문 글이 다르다`); continue }
      chosen.set(it.bookId, { source: slice, questions: qs }); held.delete(it.bookId)
    }
  }
  for (const it of supplement.items ?? []) {
    const qs = (it.questions ?? []).map((q) => clean(q.prompt ?? q.text))
    const verdict = it.independent_review?.verdict
    if (it.hold || verdict !== 'pass' || qs.length !== 3) {
      chosen.delete(it.bookId)
      held.set(it.bookId, `s7-supplement: ${it.hold ? `hold ${it.hold}` : `review ${verdict ?? 'missing'}`}${it.independent_review?.reason_ko ? ` — ${it.independent_review.reason_ko}` : ''}`.slice(0, 200))
      continue
    }
    chosen.set(it.bookId, { source: 's7-supplement', questions: qs }); held.delete(it.bookId)
  }
  return { chosen, held }
}

/** 이미 쓰인 질문 클립 id → 열쇠 집합(장부·대기열·색인). 같은 id 에 다른 글이 있으면 -v2, -v3 … 로 피한다. */
function existingKeys({ ledger, queue, model, voice, style }) {
  const byId = new Map()
  const add = (id, key) => { if (!String(id).startsWith('book-questions/')) return; if (!byId.has(id)) byId.set(id, new Set()); byId.get(id).add(key) }
  for (const [key, c] of Object.entries(ledger?.clips ?? {})) { add(c.id, key); for (const a of c.aliases ?? []) add(a, key) }
  for (const item of queue?.items ?? []) for (const s of item.segments ?? []) { add(s.id, s.key ?? segmentKey(s)); for (const a of s.aliases ?? []) add(a, s.key ?? segmentKey(s)) }
  return { byId, keyOf: (text) => segmentKey({ text, voice, style, model }) }
}

function pickId(base, key, byId) {
  for (let v = 1; ; v++) {
    const id = v === 1 ? base : `${base}-v${v}`
    const keys = byId.get(id)
    if (!keys || keys.has(key)) return id
  }
}

/**
 * 계획(순수). 입력은 모두 읽은 JSON.
 * readiness: 같은 날 실측(items[].bookId·stage·stem·rights·motto_questions·other_work)
 * nearComplete: 먼저 할 책 목록(books[].bookId) · sentences: bookId → 낭독 문장 수(narration-plan per_book)
 * 반환 { requests, books, excluded, reused, already_queued, totals, scope_sha }
 */
export function planBookQuestions({ readiness, sources, held = new Map(), nearComplete = { books: [] }, sentences = new Map(), cast, cfg, ledger = { clips: {} }, queue = { items: [] }, priority = 0 }) {
  const role = cast.roles.model
  const model = cfg.model
  const excluded = []
  const nearRank = new Map((nearComplete.books ?? []).map((b, i) => [b.bookId, i]))
  const targets = []
  for (const b of readiness.items) {
    const audio = b.motto_questions?.prompt_audio ?? 0
    if (audio >= 3) continue
    const why =
      b.rights?.hold ? 'rights_hold' :
      b.rights && b.rights.code_rights_ok === false ? 'rights_code_block' :
      (b.other_work ?? []).length ? `other_work:${b.other_work.join('+')}` :
      audio > 0 ? `partial_prompt_audio:${audio}` :
      !sources.has(b.bookId) ? `no_question_text:${held.get(b.bookId) ?? 'no reviewed source'}` : null
    if (why) { excluded.push({ bookId: b.bookId, title: b.title, stage: b.stage, reason: why }); continue }
    targets.push(b)
  }
  const sentOf = (b) => sentences.get(b.bookId) ?? Infinity
  targets.sort((a, b) =>
    (nearRank.get(a.bookId) ?? Infinity) - (nearRank.get(b.bookId) ?? Infinity) ||
    (a.stage ?? 99) - (b.stage ?? 99) || Number(!!b.stem) - Number(!!a.stem) || sentOf(a) - sentOf(b) || a.bookId.localeCompare(b.bookId))

  const { byId, keyOf } = existingKeys({ ledger, queue, model, voice: role.voice, style: role.style })
  const queuedIds = new Set(queue.items.filter((i) => !SKIP_QUEUE_STATES.has(i.state)).flatMap((i) => i.segments.flatMap((s) => [s.id, ...(s.aliases ?? [])])))
  const segs = [], books = [], alreadyQueued = []
  let order = 0
  for (const b of targets) {
    const src = sources.get(b.bookId)
    const lines = src.questions.map((text, i) => {
      const id = pickId(`book-questions/${b.bookId}-q${i + 1}`, keyOf(text), byId)
      return { id, out: `/kids/media/${cast.revision}/${id}.wav`, group: 'guide', kind: 'guide_line', lane: 'production', priority, lang: 'en', text, voice: role.voice, style: role.style, model, order: order++ }
    })
    const bad = lines.map((s) => [s.id, textCheck(s)]).filter(([, w]) => w.length)
    if (bad.length) { excluded.push({ bookId: b.bookId, title: b.title, stage: b.stage, reason: `text_check:${bad.map(([id, w]) => `${id.slice(-2)} ${w.join(',')}`).join('; ')}` }); order -= 3; continue }
    if (new Set(lines.map((s) => s.text)).size !== 3) { excluded.push({ bookId: b.bookId, title: b.title, stage: b.stage, reason: 'duplicate_question_text_in_book' }); order -= 3; continue }
    const mine = lines.filter((s) => { if (queuedIds.has(s.id)) { alreadyQueued.push(s.id); return false } return true })
    segs.push(...mine)
    books.push({ bookId: b.bookId, title: b.title, stage: b.stage, stem: !!b.stem, sentences: sentences.get(b.bookId) ?? null, near_complete: nearRank.has(b.bookId), source: src.source, lines: lines.map((s) => ({ id: s.id, text: s.text })) })
  }

  const { fresh, reused } = dedupe(segs, ledger.clips ?? {})
  const cap = cfg.sentences_per_request_max
  const requests = assemble(fresh, { ...cfg, guide_lines_per_request: cap })
    .sort((a, b) => a.segments[0].order - b.segments[0].order)
  for (const r of requests) {
    if (r.segments.length > cap || r.voices.length !== 1 || r.styles.length !== 1) throw Error(`묶기 규칙 위반 ${r.id}`)
  }
  const where = new Map()
  requests.forEach((r, i) => r.segments.forEach((s) => { where.set(s.id, i); for (const a of s.aliases ?? []) where.set(a, i) }))
  const reusedFrom = new Map(reused.map((s) => [s.id, s.from ? 'ledger' : `alias_of:${s.alias_of}`]))
  for (const bk of books) {
    for (const l of bk.lines) {
      if (where.has(l.id)) l.request = where.get(l.id) + 1
      else l.reused = reusedFrom.get(l.id) ?? (alreadyQueued.includes(l.id) ? 'already_queued' : 'missing')
    }
    const reqs = bk.lines.map((l) => l.request).filter(Boolean)
    bk.requests = [...new Set(reqs)]
    bk.complete_after_request = reqs.length ? Math.max(...reqs) : 0
  }
  if (books.some((bk) => bk.lines.some((l) => l.reused === 'missing'))) throw Error('요청에 없는 질문 줄이 있다')
  const lines = requests.reduce((a, r) => a + r.segments.length, 0)
  return {
    requests, books, excluded, reused: reused.map((s) => ({ id: s.id, from: s.from ? 'ledger' : 'alias', alias_of: s.alias_of })), already_queued: alreadyQueued,
    totals: { books: books.length, lines, requests: requests.length, avg_lines_per_request: requests.length ? Math.round(lines / requests.length * 100) / 100 : 0, ...totals(requests, cfg) },
    scope_sha: scopeSha(requests.map((r) => r.id)),
  }
}

/** 앞 n 요청으로 끝나는 책 수(질문 3줄이 모두 그 안에 있는 책). */
export function booksCompletedBy(books, n) {
  return books.filter((b) => b.complete_after_request <= n).length
}

const readJson = (p) => JSON.parse(fs.readFileSync(p, 'utf8'))
const readOr = (p, fallback) => { try { return readJson(p) } catch { return fallback } }

/** 저장소 파일을 읽어 계획 입력을 만든다(읽기만). */
export function loadInputs({ readinessFile = path.join(PREP, '20261220/readiness.json') } = {}) {
  const { cfg, cast } = loadConfig()
  const d19 = path.join(PREP, '20261219')
  const slices = Object.fromEntries(QUESTION_SLICES.map((s) => [s, readJson(path.join(d19, `${s}.json`))]))
  const { chosen, held } = questionSources({ slices, reviewS7: readJson(path.join(d19, 'review-s7.json')), supplement: readJson(path.join(d19, 's7-supplement.json')) })
  const plan = readOr(path.join(d19, 'narration-plan.json'), { per_book: [] })
  return {
    readinessFile,
    readiness: readJson(readinessFile),
    sources: chosen, held,
    nearComplete: readOr(path.join(PREP, '20261220/near-complete.json'), { books: [] }),
    sentences: new Map(plan.per_book.map((b) => [b.id, b.sentences])),
    cast, cfg,
    ledger: readOr(path.join(VOICE_DIR, 'queue/ledger.json'), { clips: {} }),
    queue: readOr(path.join(VOICE_DIR, 'queue/queue.json'), { items: [] }),
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2)
  const val = (n) => { const i = args.indexOf(`--${n}`); return i >= 0 ? args[i + 1] : undefined }
  const inputs = loadInputs({ readinessFile: val('readiness') ? path.resolve(val('readiness')) : undefined })
  const priority = val('priority') != null ? Number(val('priority')) : 0
  const res = planBookQuestions({ ...inputs, priority })
  const out = path.resolve(val('out') ?? path.join(PREP, '20261220/question-audio-plan.json'))
  const reasons = {}
  for (const e of res.excluded) { const k = e.reason.split(':')[0]; reasons[k] = (reasons[k] ?? 0) + 1 }
  const first70 = { requests: Math.min(70, res.requests.length), books_completed: booksCompletedBy(res.books, 70), books_touched: new Set(res.books.filter((b) => b.requests.some((r) => r <= 70)).map((b) => b.bookId)).size }
  if (!args.includes('--no-write')) {
    fs.writeFileSync(out, JSON.stringify({
      generated_at: new Date().toISOString(), generator: 'scripts/kids/voice/book-questions-plan.mjs', review: 'ai_review', ai_model: 'claude-opus-5-5',
      note: '계획만 — queue.json 에 넣지 않았고 승인도 없다. 요청은 질문 줄을 책을 넘어 sentences_per_request_max 까지 담는다(목소리·말투 하나). 순서: near-complete → 단계 오름차순 → STEM 먼저 → 낭독 문장 적은 순.',
      inputs: { readiness: path.relative(ROOT, inputs.readinessFile).replaceAll('\\', '/'), readiness_generated_at: inputs.readiness.generated_at, slices: QUESTION_SLICES, supplement: 's7-supplement.json', review_s7: 'review-s7.json', priority, model: inputs.cfg.model, sentences_per_request_max: inputs.cfg.sentences_per_request_max, request_max_seconds: inputs.cfg.request_max_seconds },
      totals: res.totals, scope_sha: res.scope_sha, first_70: first70,
      requests: res.requests.map((r, i) => ({ n: i + 1, id: r.id, lines: r.segments.length, seconds: r.seconds, segments: r.segments.map((s) => s.id) })),
      books: res.books, excluded: res.excluded, excluded_by_reason: reasons, reused: res.reused, already_queued: res.already_queued,
    }, null, 1) + '\n')
  }
  console.log({ books: res.totals.books, lines: res.totals.lines, requests: res.totals.requests, avg_lines_per_request: res.totals.avg_lines_per_request, minutes: res.totals.minutes, dollars: res.totals.dollars, excluded: res.excluded.length, excluded_by_reason: reasons, reused: res.reused.length, first_70: first70, scope_sha: res.scope_sha })
}

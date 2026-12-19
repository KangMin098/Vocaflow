// scripts/play/today-prep/narration-plan.mjs
//
// **Play 500 — 남은 책 낭독(TTS) 요청·분·금액·날 재산출(읽기 전용 계획, 유료 호출 없음).**
// 입력: slate-directions.mjs --out 으로 뽑은 연출표(로컬 파일) + readiness.json(같은 날 실측) + 대기열 장부·큐(읽기만).
// 요청 묶기·금액은 대기열과 같은 함수(buildScope·totals, quota-defaults → config.mjs)를 쓴다.
//
//   node scripts/play/today-prep/narration-plan.mjs --directions <slate-directions out> [--readiness <file>] [--out <file>]
// 재실행 안전: 읽기만. --out 파일만 덮어쓴다.
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { buildScope, emptyLedger } from '../../kids/voice/queue/cli.mjs'
import { loadConfig, ROOT } from '../../kids/voice/queue/config.mjs'
import { totals } from '../../kids/voice/queue/assemble.mjs'
import { LEDGER_FILE, QUEUE_FILE, readJsonFile } from '../../kids/voice/queue/queue.mjs'

const args = process.argv.slice(2)
const arg = (n) => { const i = args.indexOf(`--${n}`); return i >= 0 ? args[i + 1] : undefined }
const DIR_FILE = arg('directions')
if (!DIR_FILE) throw Error('--directions <slate-directions out> 필요')
const READY_FILE = path.resolve(arg('readiness') ?? path.join(ROOT, 'scripts/play/today-prep/20261219/readiness.json'))
const OUT = path.resolve(arg('out') ?? path.join(ROOT, 'scripts/play/today-prep/20261219/narration-plan.json'))

const raw = fs.readFileSync(DIR_FILE)
const src = JSON.parse(raw.toString('utf8'))
const readiness = JSON.parse(fs.readFileSync(READY_FILE, 'utf8'))
const byId = new Map(readiness.items.map((x) => [x.bookId, x]))
const { cfg, cast } = loadConfig()
const ledger = readJsonFile(LEDGER_FILE, emptyLedger())
const queue = readJsonFile(QUEUE_FILE, { items: [] })
const queuedBooks = new Set(queue.items.filter((i) => i.book_id && i.state !== 'done').map((i) => i.book_id))

// 대기열과 같은 묶기. 장부(이미 만든 클립)는 다시 쓰기로 뺀다.
function plan(dirs, sets) {
  if (!dirs.length) return { books: 0, sentences: 0, ...totals([], cfg) }
  const scope = buildScope({ directions: dirs, cfg, cast, ledger, sets, include: { narration: true } })
  if (scope.rejected.length) throw Error(`글 검사 걸림 ${scope.rejected.length}`)
  return { books: dirs.length, sentences: dirs.reduce((a, d) => a + d.sentences.filter((s) => !s.refrain_of).length, 0), reused: scope.reused.length, ...totals(scope.requests, cfg) }
}
const both = (dirs) => ({ clear: plan(dirs, ['clear']), story: plan(dirs, ['story']), all: plan(dirs, ['clear', 'story']) })

const meta = (d) => byId.get(d.book_id)
const dirs = src.directions
const otherWork = (d) => (meta(d)?.other_work ?? []).length > 0 || queuedBooks.has(d.book_id)
const rightsHold = (d) => meta(d)?.rights.hold === true
const clean = dirs.filter((d) => !otherWork(d) && !rightsHold(d))

const group = (xs, f) => Object.fromEntries(Object.entries(xs.reduce((a, d) => { (a[f(d)] ??= []).push(d); return a }, {})).sort().map(([k, v]) => [k, both(v)]))
// 질문 소리: 책마다 영어 질문 3줄. stem-ten.mjs 와 같이 책 한 권 = 요청 1(guide_lines_per_request 3) 기준.
const questionRequests = (n) => ({ books: n, lines: n * 3, requests: n })

// 다음 유료 묶음 후보: 권리 깨끗·다른 작업 없음·섬 1~2(오늘의 책 관문이 또렷한 낭독 전 문장을 요구) · 또렷한 낭독만 · 하루 생산 몫 이하.
const lv12 = clean.filter((d) => (meta(d)?.level ?? 9) <= 2).sort((a, b) => (meta(a).stage - meta(b).stage) || (Number(meta(b).stem) - Number(meta(a).stem)) || a.sentences.length - b.sentences.length || a.book_id.localeCompare(b.book_id))
const pickWithin = (pool, maxRequests) => {
  const out = []
  for (const d of pool) {
    const next = plan([...out, d], ['clear'])
    if (next.requests > maxRequests) break
    out.push(d)
  }
  return out
}
const candidate = pickWithin(lv12, cfg.budget.production)
const candidateSmall = pickWithin(lv12, 46) // 2026-12-17 실측 429 직전 하루 TTS 호출 수
const scopeOf = (ds, sets) => crypto.createHash('sha256').update(buildScope({ directions: ds, cfg, cast, ledger, sets, include: { narration: true } }).requests.map((r) => r.id).sort().join('\n')).digest('hex')

const days = (requests) => ({ at_budget_production: Math.ceil(requests / cfg.budget.production), at_observed_429_cap_46: Math.ceil(requests / 46) })
const summarize = (p) => ({ ...p, days_clear: days(p.clear.requests), days_all: days(p.all.requests) })

const out = {
  generated_at: new Date().toISOString(), generator: 'scripts/play/today-prep/narration-plan.mjs', review: 'ai_review', ai_model: 'claude-opus-5-5',
  estimate: '추정 — 요청·초는 대기열 묶기(연출표 낱말 수 × PLAN_SECONDS)로 계산한 계획값이다. 실제 생성 길이·실패 재작업(12-16~17 조각 통과 324/1,141)은 넣지 않았다. 금액 = 오디오 출력 토큰만($9/1M·초당 25토큰, narration.ts NARRATION_PRICE); 입력 토큰·받아 적기(전사) 호출 비용은 빠져 있다.',
  inputs: {
    directions_file: path.basename(DIR_FILE), directions_sha256: crypto.createHash('sha256').update(raw).digest('hex'), directions_scope_sha: src.sha,
    readiness: path.relative(ROOT, READY_FILE).replace(/\\/g, '/'), readiness_generated_at: readiness.generated_at,
    config: { model: cfg.model, request_max_seconds: cfg.request_max_seconds, sentences_per_request_max: cfg.sentences_per_request_max, budget: cfg.budget, daily_limit: cfg.daily_limit, sources: cfg.sources },
    ledger_clips: Object.keys(ledger.clips ?? {}).length, queue_books_pending: queuedBooks.size,
  },
  slate_directions: {
    ready_books: dirs.length,
    holds: src.holds.reduce((a, h) => { a[h.reason] = (a[h.reason] ?? 0) + 1; return a }, {}),
    text_check_books: src.holds.filter((h) => h.reason === 'text_check').map((h) => ({ id: h.id, title: byId.get(h.id)?.title, issues: (h.issues ?? []).slice(0, 3) })),
  },
  totals: {
    all_ready: summarize(both(dirs)),
    excluding_other_work: summarize(both(dirs.filter((d) => !otherWork(d)))),
    excluding_other_work_and_rights_hold: summarize(both(clean)),
  },
  clean_by_stage: group(clean, (d) => `stage${meta(d)?.stage}`),
  clean_by_stem: group(clean, (d) => (meta(d)?.stem ? 'stem' : 'non_stem')),
  clean_by_level: group(clean, (d) => `level${meta(d)?.level}`),
  question_audio: { basis: 'stem-ten.mjs: 책마다 질문 3줄 = 요청 1(guide_lines_per_request 3). 질문 글은 아직 없다(무료 작성 뒤 제작).', clean: questionRequests(clean.length) },
  next_paid_batch: {
    rule: '권리 깨끗(rights.hold=false)·다른 작업/대기열에 없음·섬(level) 1~2·단계 오름차순·STEM 먼저·문장 적은 순 · 또렷한(clear) 낭독만 · 요청 수가 하루 몫 이하가 되도록 앞에서부터.',
    at_production_budget: { max_requests: cfg.budget.production, books: candidate.map((d) => ({ id: d.book_id, title: d.title, stage: meta(d).stage, level: meta(d).level, stem: meta(d).stem, sentences: d.sentences.length })), clear: plan(candidate, ['clear']), question_audio: questionRequests(candidate.length), scope_sha: scopeOf(candidate, ['clear']) },
    at_observed_cap_46: { max_requests: 46, books: candidateSmall.length, clear: plan(candidateSmall, ['clear']), question_audio: questionRequests(candidateSmall.length), scope_sha: scopeOf(candidateSmall, ['clear']) },
  },
  per_book: dirs.map((d) => ({ id: d.book_id, title: d.title, stage: meta(d)?.stage, level: meta(d)?.level, stem: meta(d)?.stem, sentences: d.sentences.length, other_work: otherWork(d), rights_hold: rightsHold(d) })),
}
fs.mkdirSync(path.dirname(OUT), { recursive: true })
fs.writeFileSync(OUT, JSON.stringify(out, null, 1) + '\n')
const t = out.totals
console.log(JSON.stringify({ all_ready: { clear: t.all_ready.clear, story: t.all_ready.story, days_all: t.all_ready.days_all }, excl_other: t.excluding_other_work.all, clean: { clear: t.excluding_other_work_and_rights_hold.clear, all: t.excluding_other_work_and_rights_hold.all, days_clear: t.excluding_other_work_and_rights_hold.days_clear, days_all: t.excluding_other_work_and_rights_hold.days_all }, next: { books: candidate.length, clear: out.next_paid_batch.at_production_budget.clear, sha: out.next_paid_batch.at_production_budget.scope_sha }, next46: out.next_paid_batch.at_observed_cap_46 }, null, 1))
console.log(`→ ${OUT}`)

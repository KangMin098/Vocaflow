// scripts/kids/voice/queue/cli.mjs
// 음성 대기열 명령(PLAY_TTS_QUOTA_DESIGN §2). TTS 호출은 `run` 만 한다 — 나머지는 파일만 읽고 쓴다.
//   node scripts/kids/voice/queue/cli.mjs plan [--json]            글 검사(무료) + 대기열 범위(요청·분·금액·날) 출력. 아무것도 쓰지 않는다.
//   node scripts/kids/voice/queue/cli.mjs enqueue [--inbox-only]   계획 범위(+ 어드민 「대기열에 넣기」 inbox)를 queue.json 에 넣는다(재실행 안전: 같은 요청 id 는 건너뜀).
//   node scripts/kids/voice/queue/cli.mjs enqueue-plan --file <plan.json> --confirm-sha <파일 sha256> --by <지시> [--dry]  리뷰 계획 json 의 segments 를 생산 길로(막힌 종류 거절 · 장부·대기 열쇠 뺌 · 새 요청만 승인 · 대기열 잠금).
//   node scripts/kids/voice/queue/cli.mjs approve --confirm-sha <sha>  사용자 승인 범위 기록(대기 중 생산·시험 요청 id 목록의 sha). 범위가 바뀌면 sha 가 달라 거부.
//   node scripts/kids/voice/queue/cli.mjs status                   오늘 한 줄 기록 + 하루 낭독 완성 책 수(A4).
//   run·status 는 재고 파일(--stock <json>, 기본 scripts/play/stock/band-stock.latest.json)이 있으면 그 차례(모자란 구간·일부 통과 책 먼저)로 몫을 쓴다.
//   VOICE_GEN_APPROVED=1 node scripts/kids/voice/queue/cli.mjs run  승인 항목만 그날 몫만 보낸다(한국 17시 뒤).
//   node scripts/kids/voice/queue/cli.mjs publish [--set clear] --book <id[,id…]> | --books <파일>   통과 쪽 소리 올리기·꾸러미 낭독 칸 쓰기 계획(DRY-RUN). 책 목록 없으면 거절(7차).
//     실제 쓰기는 --commit 과 VOICE_PUBLISH_APPROVED=1 둘 다 있어야 한다(publish.mjs). 연출표가 있는 책은 문장 클립·narration_v2·page_words 도.
//   VOICE_GEN_APPROVED=1 node scripts/kids/voice/queue/cli.mjs batch-submit [--max N] [--job-size N] [--dry]  목소리 하나 승인 대기 항목을 Batch API 로(절반 값 · 대화형 몫과 따로 · 18차).
//   VOICE_GEN_APPROVED=1 node scripts/kids/voice/queue/cli.mjs batch-collect   끝난 배치를 거둬 run 과 같은 검증으로 장부·파일에. batch-status 는 작업 상태만.
//     새 책·책 아닌 항목은 배치 첫 시도 통과율 90% 이상이거나 --pilot(--max 필수)일 때만 배치로. 배치 길 책의 고침은 늘 배치(한 책 한 길 · 보완 10.2).
//   node scripts/kids/voice/queue/cli.mjs batch-lanes [--baseline-days d1,d2] [--commit --confirm-sha <sha>]  책 길 판정(배치가 대화형보다 10%p 넘게 낮으면 대화형으로 · 배치 클립은 옆으로 옮김).
//   node scripts/kids/voice/queue/cli.mjs publish --index [--commit]   색인 voice-g1.json 의 sha256 맵 채우기(장부 통과 클립).
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { assemble, dedupe, segmentKey, totals } from './assemble.mjs'
import { HERE, ROOT, VOICE_DIR, loadConfig } from './config.mjs'
import { INBOX_FILE, LEDGER_FILE, QUEUE_FILE, dailyLine, emptyQueue, enqueue, quotaDay, readJsonFile, scopeOf, writeJsonFile } from './queue.mjs'
import { checkTargets, guideTargets, narrationTargets, numberTargets, textCheck } from './targets.mjs'

const DIRECTIONS_FILE = path.join(ROOT, 'apps/web/src/lib/play-content/narration-directions.json')
const INDEX_FILE = path.join(ROOT, 'apps/web/src/lib/play-content/voice-g1.json')
const GUIDE_FILE = path.join(VOICE_DIR, 'book-guide-lines.json')
const STEM_DIRECTIONS_FILE = path.join(VOICE_DIR, 'stem-ten-directions.json')
const STOCK_FILE = path.join(ROOT, 'scripts/play/stock/band-stock.latest.json')
const OPEN_HISTORY_FILE = path.join(ROOT, 'scripts/play/stock/open-history.json')

/** 책 끝내기 차례 파일(10차) — 대기열 옆 런타임 자료(queue.json 처럼 git 밖). 쓰기는 공식 계획 도구의 --commit(대기열 잠금)만. */
export const BOOK_ORDER_FILE = path.join(HERE, 'book-order.json')

/** run 차례: --stock 을 주면 재고 차례, 아니면 책 끝내기 차례 파일(있고 모양이 맞을 때), 둘 다 없으면 옛 차례. */
export async function runOrder(stockFile, read = (f) => readJsonFile(f, null)) {
  if (!stockFile) {
    const bo = read(BOOK_ORDER_FILE)
    if (bo) {
      const { bookOrderComparator, bookOrderProblem } = await import('./book-order.mjs')
      const why = bookOrderProblem(bo)
      if (why) throw new Error(`책 차례 파일이 틀렸다(${why}) — ${BOOK_ORDER_FILE}`)
      return { order: bookOrderComparator(bo), share: bo.share_lanes === true, retryMax: bo.retry_same_day ?? 0, orderLabel: `책 끝내기(${bo.rule ?? 'book-order'} · ${bo.sha?.slice(0, 12) ?? ''})` }
    }
  }
  return { order: await loadOrder(stockFile) }
}

/** 재고 차례(A4) — 파일이 없으면 null(옛 차례). */
async function loadOrder(file) {
  const stock = readJsonFile(file ?? STOCK_FILE, null)
  if (!stock?.bookBands) return null
  const { stockComparator, stockRanks } = await import('./stock-order.mjs')
  return stockComparator(stockRanks(stock))
}

/** 하루 낭독 완성 책 수 한 줄(A4) — 장부 + 연출표 둘. */
async function completion(ledger) {
  const { booksCompletedByDay, completionLine } = await import('./stock-order.mjs')
  const dirs = [...(readJsonFile(DIRECTIONS_FILE, { directions: [] }).directions ?? []), ...(readJsonFile(STEM_DIRECTIONS_FILE, { directions: [] }).directions ?? [])]
  return completionLine(booksCompletedByDay(ledger, dirs))
}

export const emptyLedger = () => ({ version: 1, clips: {}, pages: {} })

/** 대상 → 글 검사 → 장부 대조 → 요청. bookIds 를 주면 그 책 낭독만. */
export function buildScope({ cfg, cast, directions, guideLines, index, ledger, bookIds = null, sets = ['clear', 'story'], include = { narration: true, number: true, guide: true, check: true } }) {
  const dirs = bookIds ? directions.filter((d) => bookIds.includes(d.book_id)) : directions
  const model = cfg.model
  const all = [
    ...(include.narration ? narrationTargets(dirs, { model, perSegmentStyle: cfg.per_segment_style }).filter((s) => sets.includes(s.set)) : []),
    ...(include.number ? numberTargets(cast, { model }) : []),
    ...(include.guide ? guideTargets(cast, { model, lines: guideLines, index }) : []),
    ...(include.check ? checkTargets(directions, { model }) : []),
  ]
  const rejected = []
  const ok = []
  for (const s of all) { const why = textCheck(s, { sayAs: s.say_as }); if (why.length) rejected.push({ id: s.id, why }); else ok.push(s) }
  const { fresh, reused } = dedupe(ok, ledger.clips)
  const requests = assemble(fresh, cfg)
  return { all, rejected, fresh, reused, requests }
}

export function scopeSha(ids) { return crypto.createHash('sha256').update([...ids].sort().join('\n')).digest('hex') }

function summarize(scope, cfg) {
  const by = (pred) => totals(scope.requests.filter(pred), cfg)
  const prod = by((r) => r.lane === 'production'), test = by((r) => r.lane === 'test')
  const groups = {}
  for (const r of scope.requests) { const g = `${r.priority}·${r.group}${r.set ? `/${r.set}` : ''}`; const t = (groups[g] ??= { requests: 0, segments: 0, seconds: 0 }); t.requests++; t.segments += r.segments.length; t.seconds += r.seconds }
  const books = new Set(scope.requests.filter((r) => r.book_id).map((r) => r.book_id)).size
  return {
    config: { request_max_seconds: cfg.request_max_seconds, sentences_per_request_max: cfg.sentences_per_request_max, silence_seconds: cfg.silence_seconds, silence_fallback_seconds: cfg.silence_fallback_seconds, words_per_request: cfg.words_per_request, transcribe_batch: cfg.transcribe_batch, budget: cfg.budget, per_segment_style: cfg.per_segment_style, sources: cfg.sources },
    targets: scope.all.length, rejected: scope.rejected.length, reused: scope.reused.length, fresh: scope.fresh.length,
    all: totals(scope.requests, cfg), production: prod, test,
    days: { production: Math.ceil(prod.requests / cfg.budget.production), test: Math.ceil(test.requests / cfg.budget.test) },
    per_book_requests: books ? Math.round(scope.requests.filter((r) => r.book_id).length / books * 10) / 10 : 0,
    groups: Object.fromEntries(Object.entries(groups).sort().map(([k, v]) => [k, { ...v, minutes: Math.round(v.seconds / 6) / 10 }])),
    scope_sha: scopeSha(scope.requests.filter((r) => r.lane !== 'fix').map((r) => r.id)),
  }
}

/**
 * 올리기 연출표(10차 · 2026-12-23): 대기열에 넣을 때 쓴 연출표 파일 전부. 예전 올리기는 narration-directions·stem-ten 만 읽어
 * 자체 이야기(own-story)·ASB(asb-r5)·유닛 맞춤(unit-fit) 책의 문장 클립이 꾸러미 narration_v2 에 들어가지 않았다(관문 narration.clear_all).
 * 15차(2026-12-24): 섬 2·3 자체 이야기 57권(열리는 책 11·13차 계획의 연출표 모음) own-isl23-directions.json 을 더한다.
 * 17차(2026-12-24): 낭독 80권(16차 계획 · 꾸러미 page_words 임시 연출표) narration80-directions.json 을 더한다.
 * 같은 책이 둘이면 앞 파일. 대기열 넣기(buildScope)는 그대로 — 이 목록은 올리기만 쓴다.
 */
export const PUBLISH_DIRECTION_FILES = ['stem-ten-directions.json', 'own-story-directions.json', 'asb-r5-directions.json', 'unit-fit-directions.json', 'own-isl23-directions.json', 'narration80-directions.json']
export function publishDirections(directions, read = (f) => readJsonFile(path.join(VOICE_DIR, f), { directions: [] }).directions ?? []) {
  const out = [...directions]
  const known = new Set(out.map((d) => d.book_id))
  for (const f of PUBLISH_DIRECTION_FILES) for (const d of read(f)) if (!known.has(d.book_id)) { known.add(d.book_id); out.push(d) }
  return out
}

/** 연출표 → 문장 id 별 { clear, story } 열쇠(담기와 같은 계산 — 장부 열쇠로 같은 소리를 찾는다). */
export function directionKeys(cfg) {
  return (d) => {
    const m = new Map()
    for (const s of narrationTargets([d], { model: cfg.model, perSegmentStyle: cfg.per_segment_style })) {
      if (!m.has(s.sentence)) m.set(s.sentence, {})
      m.get(s.sentence)[s.set] = segmentKey(s)
    }
    return m
  }
}

// 유료 생성 계획은 유지한다. 이미 만들어진 쪽과 문장은 일괄 저장 때에도 같은 연출표로 묶는다.
export function bookDirections(directions, bookId) {
  const known = new Set(directions.map(d => d.book_id))
  if (known.has(bookId)) return directions
  const stem = readJsonFile(path.join(VOICE_DIR, 'stem-ten-directions.json')).directions
  if (!bookId) return [...directions, ...stem.filter(d => !known.has(d.book_id))]
  const direction = stem.find(d => d.book_id === bookId)
  if (!direction) throw Error('낭독 연출표가 없는 책입니다: ' + bookId)
  return [direction]
}

/**
 * 올리기 책 목록(7차): --book <id[,id…]> 와 --books <파일>(줄마다 id 또는 JSON 배열) 을 합친다. 비면 거절 — 목록 없이 장부 전체를 올리지 않는다.
 */
export function publishBookIds(book, booksFile, read = (f) => fs.readFileSync(f, 'utf8')) {
  const ids = []
  if (book) ids.push(...String(book).split(','))
  if (booksFile) {
    const raw = read(booksFile).trim()
    ids.push(...(raw.startsWith('[') ? JSON.parse(raw) : raw.split(/\r?\n/)))
  }
  const out = [...new Set(ids.map((x) => String(x).trim()).filter(Boolean))]
  if (!out.length) throw new Error('올리기 거절: 책 목록이 없다 — --book <id[,id…]> 또는 --books <파일>')
  return out
}

function load() {
  const { cast, cfg } = loadConfig()
  const directions = JSON.parse(fs.readFileSync(DIRECTIONS_FILE, 'utf8')).directions
  return { cast, cfg, directions, guideLines: readJsonFile(GUIDE_FILE, { clips: [] }), index: readJsonFile(INDEX_FILE, {}), ledger: readJsonFile(LEDGER_FILE, emptyLedger()) }
}

function printPlan(s, scope) {
  console.log(`음성 대기열 계획(실행 안 함) — 출발값: 요청 ≤${s.config.request_max_seconds}초·문장 ${s.config.sentences_per_request_max} · 무음 ${s.config.silence_seconds}초(다시 ${s.config.silence_fallback_seconds.join('/')}) · 낱말 ${s.config.words_per_request} · 받아 적기 ${s.config.transcribe_batch} · 하루 몫 생산 ${s.config.budget.production}/고침 ${s.config.budget.fix}/시험 ${s.config.budget.test}`)
  console.log(`  설정 출처: cast.quota [${s.config.sources.cast_quota.join(',') || '없음'}] · quota-defaults [${s.config.sources.quota_defaults.join(',') || '없음'}] · 나머지 설계 출발값`)
  console.log(`  대상 조각 ${s.targets} · 글 검사 걸림 ${s.rejected} · 다시 씀(장부·중복) ${s.reused} · 새로 만들 조각 ${s.fresh}`)
  for (const r of scope.rejected.slice(0, 10)) console.log(`    걸림 ${r.id}: ${r.why.join(', ')}`)
  for (const [g, v] of Object.entries(s.groups)) console.log(`  ${g}: 요청 ${v.requests} · 조각 ${v.segments} · ${v.minutes}분`)
  console.log(`  합계: 요청 ${s.all.requests}(생산 ${s.production.requests} · 시험 ${s.test.requests}) · ${s.all.minutes}분 · 오디오 토큰 ${s.all.audioTokens} · $${s.all.dollars}`)
  console.log(`  날: 생산 ${s.days.production}일 · 시험 ${s.days.test}일 · 책 한 권 요청 ${s.per_book_requests} · 고침은 하루 고침 몫(${s.config.budget.fix})으로 따로`)
  console.log(`  범위 sha ${s.scope_sha}`)
}

async function main() {
  const [cmd = 'plan', ...rest] = process.argv.slice(2)
  const flag = (n) => rest.includes(`--${n}`)
  const val = (n) => { const i = rest.indexOf(`--${n}`); return i >= 0 ? rest[i + 1] : null }
  const ctx = load()
  if (cmd === 'plan') {
    const scope = buildScope(ctx)
    const s = summarize(scope, ctx.cfg)
    if (flag('json')) console.log(JSON.stringify(s, null, 1)); else printPlan(s, scope)
    return
  }
  const q = readJsonFile(QUEUE_FILE, emptyQueue())
  const at = new Date().toISOString()
  if (cmd === 'enqueue-probe') {
    // 낱소리 시험(시험 몫만) — 대기열 잠금 안에서 읽고 넣고 쓴다. 넣은 시험 요청만 승인 표시(--by = 사용자 지시 이름).
    const file = val('file'), by = val('by')
    if (!file || !by) { console.error('enqueue-probe --file <segments.json> --by <사용자 지시> 필요'); process.exit(2) }
    const { acquireLock } = await import('./lock.mjs')
    const lock = acquireLock()
    if (!lock.ok) { console.error(`다른 run 이 돌고 있다(pid ${lock.holder?.pid ?? '?'}) — 멈춤`); process.exit(5) }
    try {
      const { enqueueProbe } = await import('./probe.mjs')
      const fresh = readJsonFile(QUEUE_FILE, emptyQueue())
      const res = enqueueProbe(fresh, readJsonFile(path.resolve(file), null), ctx.cfg, at, by)
      if (!flag('dry')) writeJsonFile(QUEUE_FILE, fresh)
      console.log(`${flag('dry') ? '(dry) ' : ''}시험 넣음 ${res.added} · 이미 있음 ${res.skipped} · 막힘 ${res.blocked} · 승인 ${res.ids.join(',') || '없음'}`)
    } finally { lock.release() }
    return
  }
  if (cmd === 'enqueue-plan') {
    // 계획 파일 넣기(27차): 파일 바이트 sha = --confirm-sha 일 때만 · 대기열 잠금 안에서 다시 읽고 넣고 쓴다 · 생산 길 · 새 요청만 승인(--by).
    const file = val('file'), sha = val('confirm-sha'), by = val('by')
    if (!file || !sha || !by) { console.error('enqueue-plan --file <plan.json> --confirm-sha <sha256> --by <지시> [--dry] 필요'); process.exit(2) }
    const bytes = fs.readFileSync(path.resolve(file))
    const got = crypto.createHash('sha256').update(bytes).digest('hex')
    if (got !== sha) { console.error(`계획 파일 sha 가 다르다 — 파일 ${got}`); process.exit(2) }
    const { acquireLock } = await import('./lock.mjs')
    const lock = acquireLock()
    if (!lock.ok) { console.error(`다른 run 이 돌고 있다(pid ${lock.holder?.pid ?? '?'}) — 멈춤`); process.exit(5) }
    try {
      const { enqueuePlan } = await import('./plan-enqueue.mjs')
      const fresh = readJsonFile(QUEUE_FILE, emptyQueue()), ledger = readJsonFile(LEDGER_FILE, ctx.ledger)
      const res = enqueuePlan(fresh, JSON.parse(bytes.toString('utf8')), ledger.clips, ctx.cfg, at, by)
      if (!flag('dry')) writeJsonFile(QUEUE_FILE, fresh)
      console.log(`${flag('dry') ? '(dry) ' : ''}계획 넣음 ${res.added} · 이미 있음 ${res.skipped} · 막힘 ${res.blocked} · 장부 재사용 조각 ${res.reused} · 승인 ${res.ids.join(',') || '없음'}${res.expected.length ? ` · 계획 요청 ${res.expected.join(',')}${res.expected.join() === res.requests.map((r) => r.id).join() ? ' (같음)' : ' (다름)'}` : ''}`)
      console.log(JSON.stringify(res.requests))
    } finally { lock.release() }
    return
  }
  if (cmd === 'enqueue') {
    const inbox = readJsonFile(INBOX_FILE, { requests: [] })
    const pending = inbox.requests.filter((r) => r.state === 'new')
    let res = { added: 0, skipped: 0, blocked: 0 }
    if (!flag('inbox-only')) res = enqueue(q, buildScope(ctx).requests, at)
    for (const p of pending) {
      if (!p.book_id) throw Error('대기열 요청에 도서 ID가 없습니다.')
      const r = enqueue(q, buildScope({ ...ctx, directions: bookDirections(ctx.directions, p.book_id), bookIds: [p.book_id], sets: p.sets, include: { narration: true } }).requests, at)
      res = { added: res.added + r.added, skipped: res.skipped + r.skipped, blocked: res.blocked + r.blocked }
      p.state = 'queued'; p.queued_at = at
    }
    writeJsonFile(QUEUE_FILE, q)
    if (pending.length) writeJsonFile(INBOX_FILE, inbox)
    console.log(`대기열에 넣음 ${res.added} · 이미 있음 ${res.skipped} · 막힘 ${res.blocked} · inbox ${pending.length}`)
    return
  }
  if (cmd === 'approve') {
    const ids = scopeOf(q)
    const sha = scopeSha(ids)
    if (val('confirm-sha') !== sha) { console.error(`범위 sha 가 다르다 — 지금 대기 범위 ${ids.length}요청 sha ${sha}`); process.exit(2) }
    for (const it of q.items) if (it.state === 'queued' && it.lane !== 'fix') it.approved = true
    q.approved = { sha, requests: ids.length, at, by: val('by') ?? 'user-chat' }
    writeJsonFile(QUEUE_FILE, q)
    console.log(`승인 기록 ${ids.length}요청 · sha ${sha}`)
    return
  }
  if (cmd === 'status') {
    const key = quotaDay(new Date(), ctx.cfg.reset_hour_kst)
    const { openBooksLine } = await import('./stock-order.mjs')
    console.log(openBooksLine(key, q.days?.[key] ?? null, readJsonFile(OPEN_HISTORY_FILE, {})))
    console.log(await completion(readJsonFile(LEDGER_FILE, ctx.ledger)))
    console.log(dailyLine(q, key, ctx.cfg))
    return
  }
  if (cmd === 'publish') {
    const { publish, indexSha256, numberIndexClips } = await import('./publish.mjs')
    if (flag('index')) {
      // 색인 채우기(파일만): 수 이어 세기 클립 항목 count/1-<n> + sha256 맵. 쓰기는 --commit + VOICE_PUBLISH_APPROVED=1, 기본은 개수만.
      const { NUMBER_WORDS } = await import('../voice-rules.mjs')
      const nums = numberIndexClips(ctx.index, ctx.ledger, q, NUMBER_WORDS)
      const { sha256, added } = indexSha256({ ...ctx.index, clips: nums.clips }, ctx.ledger, q)
      console.log(`색인(${flag('commit') ? 'COMMIT' : 'DRY-RUN'}) — 수 클립 새로 ${nums.added} · sha256 맵 모두 ${Object.keys(sha256).length} · 새로 ${added}`)
      if (flag('commit')) {
        if (process.env.VOICE_PUBLISH_APPROVED !== '1') throw new Error('색인 쓰기 잠김: --commit 에는 VOICE_PUBLISH_APPROVED=1 필요')
        if (added > 0 || nums.added > 0) writeJsonFile(INDEX_FILE, { ...readJsonFile(INDEX_FILE, {}), clips: nums.clips, sha256 })
      }
      return
    }
    const bookIds = publishBookIds(val('book'), val('books'))
    await publish({ ledger: ctx.ledger, queue: q, cfg: ctx.cfg, set: val('set') ?? 'clear', bookIds, commit: flag('commit'), directions: publishDirections(ctx.directions), keysOf: directionKeys(ctx.cfg) })
    return
  }
  if (cmd === 'run') {
    const { acquireLock } = await import('./lock.mjs')
    const lock = acquireLock()
    if (!lock.ok) { console.error(`다른 run 이 돌고 있다(pid ${lock.holder?.pid ?? '?'} · ${lock.holder?.at ?? '?'}) — 멈춤`); process.exit(5) }
    try {
      // 잠금을 잡은 뒤 대기열·장부를 다시 읽는다(앞선 run 이 쓴 것을 덮지 않게)
      const fresh = readJsonFile(QUEUE_FILE, emptyQueue()), ledger = readJsonFile(LEDGER_FILE, ctx.ledger)
      const { runDay } = await import('./run.mjs')
      await runDay(fresh, ledger, ctx.cfg, { ...(await runOrder(val('stock'))), save:() => { writeJsonFile(QUEUE_FILE, fresh); writeJsonFile(LEDGER_FILE, ledger) } })
      console.log(await completion(ledger))
    } finally { lock.release() }
    return
  }
  if (cmd === 'batch-status') {
    const { batchEstimate, batchFirstPass, pickBatch } = await import('./batch.mjs')
    const bs = q.batches ?? []
    console.log(JSON.stringify({ jobs: bs.length, pending: bs.filter((b) => b.state === 'pending').map((b) => `${b.display} ${b.ids.length}`), done: bs.filter((b) => b.state === 'done').length, lost: bs.filter((b) => b.state === 'lost').length, sent_items: q.items.filter((i) => i.state === 'sent' && i.batch).length, first_pass: batchFirstPass(q), eligible_now: batchEstimate(pickBatch(q, { order: (await runOrder(val('stock'))).order, allowNew: (batchFirstPass(q).rate ?? 0) >= 0.9 }), ctx.cfg) }))
    return
  }
  if (cmd === 'batch-lanes') {
    const { applyLanes, interactiveBaseline, laneDecisions } = await import('./batch.mjs')
    const { retryIds } = await import('./queue.mjs')
    const days = (val('baseline-days') ?? '2026-12-23,2026-12-24').split(',')
    const { acquireLock } = await import('./lock.mjs')
    const lock = acquireLock()
    if (!lock.ok) { console.error(`다른 run 이 돌고 있다(pid ${lock.holder?.pid ?? '?'}) — 멈춤`); process.exit(5) }
    try {
      const fresh = readJsonFile(QUEUE_FILE, emptyQueue()), ledger = readJsonFile(LEDGER_FILE, ctx.ledger)
      const base = interactiveBaseline(fresh, days)
      let plan = laneDecisions(fresh, ledger, { baseline: base.rate, margin: 0.1 })
      // --plan <파일>: 앞서 적은 계획을 그대로 적용(거두기가 도는 동안 sha 가 움직이므로). 파일 sha 를 다시 재고, 지금 다시 셈한 줄과 같은 줄만 쓴다.
      if (val('plan')) {
        const saved = JSON.parse(fs.readFileSync(val('plan'), 'utf8'))
        if (crypto.createHash('sha256').update(JSON.stringify(saved.plan)).digest('hex') !== saved.plan_sha) throw new Error('계획 파일 sha 가 안 맞는다')
        const nowBy = new Map(plan.map((r) => [r.book_id, JSON.stringify(r)]))
        const same = saved.plan.filter((r) => nowBy.get(r.book_id) === JSON.stringify(r))
        console.log(`계획 파일 ${saved.plan.length}줄 중 지금과 같은 줄 ${same.length}`)
        plan = same
        if (val('confirm-sha') !== saved.plan_sha) throw new Error(`계획 sha 가 다르다: ${saved.plan_sha}`)
      }
      const planSha = crypto.createHash('sha256').update(JSON.stringify(plan)).digest('hex')
      console.log(JSON.stringify({ baseline: { ...base, days }, threshold: Math.round((base.rate - 0.1) * 1000) / 1000, books: plan.length, to_interactive: plan.filter((r) => r.lane === 'interactive').map((r) => `${r.title} ${r.p}/${r.n}${r.from === 'interactive' ? ' (섞임)' : ''}`), stay_batch: plan.filter((r) => r.lane === 'batch').length, aside_clips: plan.reduce((a, r) => a + r.aside_clips.length, 0), aside_pages: plan.reduce((a, r) => a + r.aside_pages.length, 0), requeue: plan.reduce((a, r) => a + r.requeue.length, 0), plan_sha: planSha }, null, 1))
      if (val('out') && !val('plan')) fs.writeFileSync(val('out'), JSON.stringify({ baseline: base, days, plan, plan_sha: planSha }, null, 1))
      if (!flag('commit')) return
      if (!val('plan') && val('confirm-sha') !== planSha) throw new Error(`계획 sha 가 다르다: ${planSha}`)
      const at = new Date().toISOString()
      const res = applyLanes(fresh, ledger, plan, ctx.cfg, { at, assembleFn: assemble, enqueueFn: enqueue, retryFn: retryIds })
      writeJsonFile(QUEUE_FILE, fresh); writeJsonFile(LEDGER_FILE, ledger)
      console.log(JSON.stringify(res))
    } finally { lock.release() }
    return
  }
  if (cmd === 'recut') {
    // 20차: 어림 자르기로 고침이 된 요청의 보관 원본을 받아 적기로 다시 잘라 통과 문장만 되살린다(새 TTS 호출 0 · 받아 적기만).
    const { acquireLock } = await import('./lock.mjs')
    const lock = acquireLock()
    if (!lock.ok) { console.error(`다른 run 이 돌고 있다(pid ${lock.holder?.pid ?? '?'} · ${lock.holder?.at ?? '?'}) — 멈춤`); process.exit(5) }
    try {
      const fresh = readJsonFile(QUEUE_FILE, emptyQueue()), ledger = readJsonFile(LEDGER_FILE, ctx.ledger)
      const save = () => { writeJsonFile(QUEUE_FILE, fresh); writeJsonFile(LEDGER_FILE, ledger) }
      const { recutRecover } = await import('./run.mjs')
      console.log(JSON.stringify(await recutRecover(fresh, ledger, ctx.cfg, { save, maxItems: Number(val('max-items') ?? Infinity), dry: rest.includes('--dry') })))
    } finally { lock.release() }
    return
  }
  if (cmd === 'batch-submit' || cmd === 'batch-collect') {
    const { acquireLock } = await import('./lock.mjs')
    const lock = acquireLock()
    if (!lock.ok) { console.error(`다른 run 이 돌고 있다(pid ${lock.holder?.pid ?? '?'} · ${lock.holder?.at ?? '?'}) — 멈춤`); process.exit(5) }
    try {
      const fresh = readJsonFile(QUEUE_FILE, emptyQueue()), ledger = readJsonFile(LEDGER_FILE, ctx.ledger)
      const save = () => { writeJsonFile(QUEUE_FILE, fresh); writeJsonFile(LEDGER_FILE, ledger) }
      if (cmd === 'batch-collect') {
        const { batchCollect } = await import('./run.mjs')
        console.log(JSON.stringify(await batchCollect(fresh, ledger, ctx.cfg, { save, maxItems: Number(val('max-items') ?? Infinity) })))
        console.log(dailyLine(fresh, quotaDay(new Date(), ctx.cfg.reset_hour_kst), ctx.cfg))
        console.log(await completion(ledger))
        return
      }
      const { batchEstimate, batchFirstPass, pickBatch, submitBatches } = await import('./batch.mjs')
      const fp = batchFirstPass(fresh)
      if (flag('pilot') && !val('max')) throw new Error('--pilot 은 --max 와 함께')
      const allowNew = flag('pilot') || (fp.n >= 100 && fp.rate >= 0.9)
      console.log(`배치 첫 시도 통과 ${fp.p}/${fp.n} · 새 책 배치 ${allowNew ? '허용' : '안 함(90% 관문)'}${flag('pilot') ? ' · 시범' : ''}`)
      const items = pickBatch(fresh, { order: (await runOrder(val('stock'))).order, max: Number(val('max') ?? Infinity), allowNew })
      console.log(`배치 보낼 것 ${JSON.stringify(batchEstimate(items, ctx.cfg))}`)
      if (flag('dry') || !items.length) return
      if (process.env.VOICE_GEN_APPROVED !== '1') throw new Error('생성 잠김: VOICE_GEN_APPROVED=1 필요')
      const { loadKey } = await import('../gemini-tts.mjs')
      const key = loadKey()
      if (!key) throw new Error('Gemini 키 없음')
      const made = await submitBatches(fresh, ctx.cfg, { key, items, jobSize: Number(val('job-size') ?? 20), save })
      console.log(`배치 작업 ${made.length} · 요청 ${made.reduce((a, b) => a + b.ids.length, 0)}`)
    } finally { lock.release() }
    return
  }
  console.error(`모르는 명령 ${cmd}`); process.exit(1)
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main().catch((e) => { console.error(String(e.message ?? e).replace(/key=[^&\s]+/g, 'key=***')); process.exit(1) })

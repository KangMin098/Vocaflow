// scripts/play/open-books/reviews/r23/narration-progress-isl23.mjs
// 섬 2·3 유닛 맞춤 이야기 — 낭독 진행·남은 날 어림(읽기만: DB 조회 · 대기열/장부 파일 읽기. 쓰기 0 · .run.lock 안 잡음)
// 사용: node --env-file=D:/workspace/Vocaflow-main-serving/apps/web/.env.local --tls-max-v1.2 narration-progress-isl23.mjs [시작 날=2026-12-25]
import fs from 'node:fs'
import { createRequire } from 'node:module'
const MAIN = 'D:/workspace/Vocaflow-main-serving'
const Q = MAIN + '/scripts/kids/voice/queue/'
const cli = await import('file:///' + Q + 'cli.mjs')
const { loadConfig } = await import('file:///' + Q + 'config.mjs')
const { bookOrderComparator } = await import('file:///' + Q + 'book-order.mjs')
const { selectSentenceClips } = await import('file:///' + Q + 'publish.mjs')
const { bookLane } = await import('file:///' + Q + 'batch.mjs')
const { createClient } = createRequire(MAIN + '/apps/web/package.json')('@supabase/supabase-js')
const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL ?? '', process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })
const must = (r, w) => { if (r.error) throw new Error(`${w}: ${r.error.message}`); return r.data }

const { cfg } = loadConfig()
const q = JSON.parse(fs.readFileSync(Q + 'queue.json', 'utf8'))
const ledger = JSON.parse(fs.readFileSync(Q + 'ledger.json', 'utf8'))
const order = JSON.parse(fs.readFileSync(Q + 'book-order.json', 'utf8'))
const cmp = bookOrderComparator(order)
const dirs = cli.publishDirections([])
const keysOf = cli.directionKeys(cfg)
const START = process.argv[2] ?? '2026-12-25' // 첫 run = 이 날 17:00(한도 날 키 = 이 날)
const PER_DAY = 90
const addDays = (k, n) => { const d = new Date(`${k}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10) }

// 대상: 차례 2500대(섬 2) · 2600대(섬 3) + 섬 3 이야기 없는 3유닛(22차 설계 예외)
const ranked = Object.entries(order.ranks).filter(([, v]) => v >= 2500 && v < 2700).sort((a, b) => a[1] - b[1])
const HELD = [
  { unitNo: 3, unit: 'i3-l11-u3', title: 'Think, Think! The Weather Can Change' },
  { unitNo: 21, unit: 'i3-l14-u3', title: 'Go, Go to the Park' },
  { unitNo: 23, unit: 'i3-l14-u5', title: 'A Flower in the Town' },
]
const ids = ranked.map(([b]) => b)

const books = must(await db.from('library_books').select('id,title,source,status').in('id', ids), 'library_books')
const bundles = must(await db.from('play_book_bundles').select('id,book_id,edition_id,revision,status,elements').in('book_id', ids).is('edition_id', null), 'play_book_bundles')
const latestBundle = new Map()
for (const b of bundles) { const o = latestBundle.get(b.book_id); if (!o || b.revision > o.revision) latestBundle.set(b.book_id, b) }

// 대기 요청 차례(실행기와 같은 정렬 · 시험 길 뺌 · 배치 길 책 뺌)
const sentProd = q.items.filter((i) => i.lane === 'production' && ['done', 'fix', 'split'].includes(i.state)).length
const fixRatio = q.items.filter((i) => i.lane === 'fix').length / sentProd
const queued = q.items.filter((i) => i.state === 'queued' && i.lane !== 'test' && i.approved === true && !(i.book_id && bookLane(q, i.book_id) === 'batch'))
  .sort((a, b) => cmp(a, b) || a.priority - b.priority || (a.added ?? '').localeCompare(b.added ?? '') || a.id.localeCompare(b.id))
const bookOf = (it) => new Set([it.book_id, ...(it.segments ?? []).map((s) => s.book_id)].filter(Boolean))
const finishDay = (mult) => { const m = new Map(); let cum = 0; for (const it of queued) { cum += mult; m.set(it.id, addDays(START, Math.ceil(cum / PER_DAY) - 1)) } return { m, last: addDays(START, Math.ceil(cum / PER_DAY) - 1) } }
const A = finishDay(1), B = finishDay(1 + fixRatio)

const rows = []
for (const [bid, rank] of ranked) {
  const isl = rank < 2600 ? 2 : 3, unitNo = rank - (isl === 2 ? 2500 : 2600)
  const lb = books.find((x) => x.id === bid)
  const bun = latestBundle.get(bid)
  const el = bun?.elements ?? {}
  const d = dirs.find((x) => x.book_id === bid)
  let sentences = null, clear = null, story = null, both = null, missingKeys = 0, keysQueued = 0
  if (d) {
    const sel = selectSentenceClips(ledger, q, d, { keys: keysOf(d) })
    sentences = (d.sentences ?? []).length
    const vals = [...sel.clips.values()]
    clear = vals.filter((v) => v.clear).length; story = vals.filter((v) => v.story).length; both = vals.filter((v) => v.clear && v.story).length
    const qKeys = new Set(queued.flatMap((it) => (it.segments ?? []).map((s) => s.key)))
    const km = keysOf(d)
    for (const s of d.sentences.filter((s) => !s.refrain_of)) for (const set of ['clear', 'story']) {
      const got = sel.clips.get(s.id)?.[set]; if (got) continue
      missingKeys++; if (qKeys.has(km.get(s.id)?.[set])) keysQueued++
    }
  }
  const mine = queued.filter((it) => bookOf(it).has(bid))
  const lane = bookLane(q, bid)
  const batchQueued = q.items.filter((it) => it.state === 'queued' && it.lane !== 'test' && bookOf(it).has(bid) && lane === 'batch')
  const blocked = q.items.filter((it) => it.state === 'blocked' && bookOf(it).has(bid))
  const blockWhy = [...new Set(blocked.flatMap((it) => [...(it.segments ?? []).flatMap((s) => s.why ?? []), (it.history ?? []).at(-1)?.event]).filter(Boolean))]
  const nv = el.narration_v2?.sentences ?? []
  const open = el.release === 'dev'
  const estA = mine.length ? mine.map((it) => A.m.get(it.id)).sort().at(-1) : null
  const estB = mine.length ? mine.map((it) => B.m.get(it.id)).sort().at(-1) : null
  // 막힘 = 대기열 blocked 요청이 있거나, 배치 길 책이라 대화형 run(하루 90)이 그 책 요청을 건너뜀(run.mjs:69)
  const status = open ? '열림' : blocked.length ? '막힘' : batchQueued.length ? '막힘(배치 길)' : mine.length ? '낭독 중' : missingKeys ? '막힘(빠진 문장 대기열에 없음)' : '열림 대기'
  rows.push({
    island: isl, unitNo, rank, book_id: bid, title: lb?.title ?? d?.title ?? null, source: lb?.source ?? null, book_status: lb?.status ?? null,
    bundle: bun ? { revision: bun.revision, status: bun.status, release: el.release ?? null, narration_v2_sentences: nv.length, nv_clear: nv.filter((s) => s.clear).length, nv_story: nv.filter((s) => s.story).length } : null,
    direction: !!d, sentences, clip_clear: clear, clip_story: story, clip_both: both, missing_keys: missingKeys, missing_keys_in_queue: keysQueued,
    lane, batch_lane_queued_production: batchQueued.filter((i) => i.lane === 'production').length, batch_lane_queued_fix: batchQueued.filter((i) => i.lane === 'fix').length,
    batch_lane_fix_why: [...new Set(batchQueued.flatMap((it) => (it.segments ?? []).flatMap((s) => s.why ?? [])).map((w) => String(w).split(':')[0]))],
    queued_production: mine.filter((i) => i.lane === 'production').length, queued_fix: mine.filter((i) => i.lane === 'fix').length,
    queued_positions: mine.map((it) => queued.indexOf(it) + 1),
    blocked: blocked.length, blocked_why: blockWhy, est_no_fail: estA, est_with_fix_ratio: estB, status,
  })
}
for (const h of HELD) rows.push({ island: 3, unitNo: h.unitNo, rank: null, book_id: null, title: h.title, status: '이야기 없음(설계 예외)' })
rows.sort((a, b) => a.island - b.island || a.unitNo - b.unitNo)

const summary = {
  start_run: `${START} 17:00 KST`, per_day: PER_DAY, queued_total: queued.length, queued_all_states_incl_test: q.items.filter((i) => i.state === 'queued').length,
  batch_lane_queued_excluded: q.items.filter((i) => i.state === 'queued' && i.lane !== 'test' && i.book_id && bookLane(q, i.book_id) === 'batch').length,
  fix_ratio: +fixRatio.toFixed(3), last_day_no_fail: A.last, last_day_with_fix_ratio: B.last,
  files: { queue_mtime: fs.statSync(Q + 'queue.json').mtime, ledger_mtime: fs.statSync(Q + 'ledger.json').mtime, book_order_sha: order.sha ?? null },
}
const out = new URL('./narration-progress-isl23.json', import.meta.url)
fs.writeFileSync(out, JSON.stringify({ made_at: new Date().toISOString(), summary, rows }, null, 1))
console.log(JSON.stringify(summary))
for (const r of rows) console.log([`섬${r.island}-${r.unitNo}`, r.status, r.book_id?.slice(0, 8), r.sentences, r.clip_clear, r.clip_story, r.lane, r.queued_production, r.queued_fix, r.batch_lane_queued_production, r.batch_lane_queued_fix, (r.batch_lane_fix_why ?? []).join('/'), r.blocked, r.est_no_fail, r.est_with_fix_ratio, r.bundle?.release, r.bundle?.narration_v2_sentences, r.book_status, r.source, r.title].join(' | '))

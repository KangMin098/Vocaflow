// scripts/play/open-books/reviews/r27/isl3-sound-scope-sim.mjs — 인자: <clips.json> <out.json> <범위 sha>
// 읽기만: 섬 3 낱말 9 + in 조각을 만들어 장부·대기열과 대조, assemble 로 요청 수, 메모리 사본에서 차례를 본다. 파일은 출력 json 만 쓴다.
import fs from 'node:fs'
import crypto from 'node:crypto'
const D = 'D:/workspace/Vocaflow-main-serving/scripts/kids/voice/queue'
const { segmentKey, dedupe, assemble, capFor } = await import(`file:///${D}/assemble.mjs`)
const { pickToday } = await import(`file:///${D}/queue.mjs`)
const { loadConfig } = await import(`file:///${D}/config.mjs`)
const { runOrder } = await import(`file:///${D}/cli.mjs`)
const { bookLane } = await import(`file:///${D}/batch.mjs`)
const { itemRank } = await import(`file:///${D}/book-order.mjs`)
const sha = (f) => crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex')
const q = JSON.parse(fs.readFileSync(`${D}/queue.json`, 'utf8'))
const ledger = JSON.parse(fs.readFileSync(`${D}/ledger.json`, 'utf8'))
const { cfg } = loadConfig()
const clips = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'))
const STYLE = 'Say this single English word once for a child learner, clearly and naturally, General American English, no extra words.'
const model = cfg.model
const NINE = ['cash', 'climb', 'fresh', 'rich', 'ship', 'sick', 'staff', 'thank', 'track']
const base = { group: 'word', kind: 'word', lane: 'production', priority: 2, lang: 'en', voice: 'Sulafat', style: STYLE, model }
const segs = []
const check = []
for (const w of NINE) {
  const c = clips.find((x) => x.role === 'word' && x.text === w)
  check.push({ word: w, in_scope: !!c, clip_id: c?.id ?? null, path: c?.path ?? null })
  segs.push({ ...base, id: c.id, out: c.path, text: w, order: segs.length })
}
const inClip = clips.find((x) => x.text === 'in')
check.push({ word: 'in', in_scope: !!inClip, clip_id: null, path: null, note: '섬 3 범위 밖 — 게시판 9 의 voice-g1 낱말' })
segs.push({ ...base, id: 'word/in', out: '/kids/media/voice-g1/word/in.wav', text: 'in', order: segs.length })
for (const s of segs) s.key = segmentKey(s)
// 장부·대기열 대조
const ledgerKeys = ledger.clips
const ledgerById = new Map(Object.values(ledger.clips).map((c) => [c.id, c]))
const liveKeys = new Map()
for (const it of q.items) for (const s of it.segments ?? []) if (s.key) { if (!liveKeys.has(s.key)) liveKeys.set(s.key, []); liveKeys.get(s.key).push(`${it.id}:${it.state}`) }
for (const c of check) {
  const s = segs.find((x) => x.text === c.word)
  c.key = s.key
  c.ledger_key = !!ledgerKeys[s.key]
  c.ledger_id_word = ledgerById.has(`word/${c.word}`) ? ledgerById.get(`word/${c.word}`).sha256 : null
  c.queue_items = liveKeys.get(s.key) ?? []
  c.media_file = fs.existsSync(`D:/workspace/Vocaflow-main-serving/apps/web/public${s.out}`)
}
const { fresh, reused } = dedupe(segs, ledger.clips)
const requests = assemble(fresh, cfg)
// 차례 모의(메모리)
const { order, share, orderLabel } = await runOrder(null)
const now = '2026-12-25T22:00:00.000Z'
const copy = structuredClone(q)
for (const r of requests) copy.items.push({ ...r, id: `fake-${r.id}`, state: 'queued', tries: 0, added: now, history: [], approved: true })
const days = ['2026-12-26', '2026-12-27', '2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02', '2027-01-03', '2027-01-04']
let slot = null
const before = q.items.filter((i) => i.state === 'queued' && i.approved === true).length
const frontIds = new Set(order && Array.isArray(JSON.parse(fs.readFileSync(`${D}/book-order.json`, 'utf8')).front) ? JSON.parse(fs.readFileSync(`${D}/book-order.json`, 'utf8')).front : [])
const frontDays = {}
const perDay = {}
for (const key of days) {
  const picked = pickToday(copy, key, cfg, order, { share, skip: (it) => !!it.book_id && bookLane(copy, it.book_id) === 'batch' }).filter((i) => i.approved === true)
  perDay[key] = picked.length
  for (const it of picked) if ((it.segments ?? []).some((s) => frontIds.has(s.id))) frontDays[it.id] = key
  const idx = picked.findIndex((i) => i.id.startsWith('fake-'))
  if (idx >= 0 && !slot) slot = { day: key, position: idx + 1, of: picked.length, rank: itemRank(picked[idx], JSON.parse(fs.readFileSync(`${D}/book-order.json`, "utf8"))), approved_picked_by_day: perDay }
  for (const i of picked) i.state = 'sent'
  if (slot) break
}
const out = {
  made: now, kind: 'isl3-sound-scope-plan-r27', read_only: true,
  sources: { queue_json: sha(`${D}/queue.json`), ledger_json: sha(`${D}/ledger.json`), book_order_json: sha(`${D}/book-order.json`), config_mjs: sha(`${D}/config.mjs`), clips_scope_sha: process.argv[4] },
  cfg: { model, words_per_request: cfg.words_per_request, word_cap: capFor('word', cfg, 'production'), word_daily_max: cfg.word_daily_max, budget: cfg.budget, daily_limit: cfg.daily_limit },
  check, segments: fresh.map(({ key, ...s }) => ({ ...s, key })), reused: reused.map((r) => r.id),
  requests: requests.map((r) => ({ id: r.id, lane: r.lane, priority: r.priority, kind: r.kind, voices: r.voices, seconds: r.seconds, segments: r.segments.length })),
  order: { label: orderLabel, share, approved_queued_now: before, simulated_slot: slot, front_requests_picked_by_day: frontDays },
}
fs.writeFileSync(process.argv[3], JSON.stringify(out, null, 1))
console.log(JSON.stringify({ check: check.map((c) => [c.word, c.in_scope, c.ledger_key, c.ledger_id_word ? 'ledger-word' : '-', c.queue_items.length, c.media_file]), requests: out.requests, slot, frontDays, before }, null, 0))

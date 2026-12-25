// scripts/play/open-books/reviews/r27/band-da-ra-eta.mjs
// 27차-5 — 구간 다(차례 2701~2735)·라(섬 6 · 2801~2845) 읽어 줄 책 80권 낭독 차례·끝나는 날 어림. 같은 모의로 섬 2(2501~)·섬 3(2601~) 줄도 낸다.
// 읽기만: 대기열·장부·차례 파일 **사본**(--snap) 읽기 · 대기열/장부/DB 쓰기 0 · .run.lock 안 잡음 · TTS/Gemini 호출 0 · DB 조회 0.
// r25 narration-progress-isl23.mts 의 몬테카를로를 옮겨 넓힘: front(26차 applyFront) · 시도 차례별 통과율(같은 문장이 거듭 실패하는 쏠림) · 이야기 벌 가정.
// 실행(main 쪽 모듈을 읽으므로 아무 데서나):
//   node scripts/play/open-books/reviews/r27/band-da-ra-eta.mjs --snap <queue.json·ledger.json·book-order.json 사본 폴더> [--start 2026-12-26] [--trials 2000]
import fs from 'node:fs'
import path from 'node:path'
import { createHash } from 'node:crypto'
import { fileURLToPath } from 'node:url'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const QDIR = 'D:/workspace/Vocaflow-main-serving/scripts/kids/voice/queue/'
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d }
const SNAP = arg('--snap', QDIR)
const START = arg('--start', '2026-12-26') // 첫 모의 한도 날(그날 17:00 KST run)
const TRIALS = Number(arg('--trials', '2000'))
const MAXDAYS = 150

const imp = (f) => import('file:///' + QDIR + f)
const cli = await imp('cli.mjs')
const { loadConfig } = await imp('config.mjs')
const { bookOrderComparator, itemRank, applyFront } = await imp('book-order.mjs')
const { selectSentenceClips } = await imp('publish.mjs')
const { bookLane } = await imp('batch.mjs')

const readSnap = (f) => { const p = path.join(SNAP, f); const buf = fs.readFileSync(p); return { json: JSON.parse(buf.toString('utf8')), sha: createHash('sha256').update(buf).digest('hex'), mtime: fs.statSync(p).mtime.toISOString() } }
const Q = readSnap('queue.json'), L = readSnap('ledger.json'), O = readSnap('book-order.json')
const q = Q.json, ledger = L.json, order = O.json
const { cfg } = loadConfig()
const cmp = bookOrderComparator(order)
const dirs = cli.publishDirections([])
const keysOf = cli.directionKeys(cfg)
const SHARE = order.share_lanes === true
const PER_DAY = SHARE ? cfg.budget.production + cfg.budget.fix : null
if (!SHARE) throw new Error('share_lanes 가 아니다 — 이 모의는 한 줄 몫만 셈')
const RETRY = order.retry_same_day ?? 0
const CAP = cfg.sentences_per_request_max ?? 9
const addDays = (k, n) => { const d = new Date(`${k}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10) }
const lastQuotaDay = Object.keys(q.days ?? {}).sort().at(-1)

// ── 대상 무리(차례 표)
const groupOf = (r) => r >= 2500 && r < 2600 ? 'isl2' : r >= 2600 && r < 2700 ? 'isl3' : r >= 2700 && r < 2800 ? 'da' : r >= 2800 && r < 2900 ? 'ra' : null
const target = new Map() // book_id → { group, rank }
for (const [b, r] of Object.entries(order.ranks)) { const g = groupOf(r); if (g) target.set(b, { group: g, rank: r }) }
const GROUPS = ['da', 'ra', 'isl2', 'isl3']
const NAME = { da: '구간 다', ra: '구간 라(섬 6)', isl2: '섬 2 유닛 맞춤 이야기', isl3: '섬 3 유닛 맞춤 이야기' }

// ── 대화형 대기(실행기 차례 그대로: 비교기 → priority → added → id → applyFront)
const isBatchBook = (bid) => !!bid && bookLane(q, bid) === 'batch'
const sortRun = (xs) => { const s = xs.slice().sort((a, b) => cmp(a, b) || a.priority - b.priority || (a.added ?? '').localeCompare(b.added ?? '') || a.id.localeCompare(b.id)); return cmp.reorder ? cmp.reorder(s) : s }
const queuedAll = q.items.filter((i) => i.state === 'queued' && i.approved === true && i.lane !== 'test')
const queued = sortRun(queuedAll.filter((i) => !isBatchBook(i.book_id)))
const posOf = new Map(queued.map((it, i) => [it.id, i + 1]))

// ── 시도 차례별 통과율(대화형으로 보낸 낭독 · 받아 적기 판정 verdicts · 배치 빼고)
const att = [] // { sid, at, day, pass, lane, set, group }
for (const it of q.items) {
  if (it.group !== 'narration' || !Array.isArray(it.verdicts) || it.batch) continue
  const sent = (it.history ?? []).filter((h) => h.event === 'sent').at(-1)
  if (!sent) continue
  for (const v of it.verdicts) {
    const seg = (it.segments ?? []).find((s) => s.id === v.id)
    att.push({ sid: v.id, at: sent.at ?? sent.day, day: sent.day, pass: !!v.pass, lane: it.lane, set: seg?.set ?? it.set, group: groupOf(order.ranks[seg?.book_id ?? it.book_id] ?? -1) ?? 'other', segs: it.segments.length })
  }
}
att.sort((a, b) => String(a.at).localeCompare(String(b.at)))
const tries = new Map()
for (const a of att) { const n = (tries.get(a.sid) ?? 0) + 1; tries.set(a.sid, n); a.n = n }
// 배치 첫 시도 통과율(무리별) — 다·라는 대화형 시도가 아직 0이라, 배치에서 다른 책보다 얼마나 덜 통과했는지 비로 대화형 값을 낮춰 보는 경우에 쓴다.
const batchFirst = {}
{
  const seen = new Set()
  const bAt = (it) => (it.history ?? []).find((h) => h.event === 'batch_sent')?.at
  const bi = q.items.filter((it) => it.group === 'narration' && bAt(it) && Array.isArray(it.verdicts)).sort((a, b) => String(bAt(a)).localeCompare(String(bAt(b))))
  for (const it of bi) for (const v of it.verdicts) {
    if (seen.has(v.id)) continue
    seen.add(v.id)
    const seg = it.segments.find((s) => s.id === v.id)
    if ((seg?.set ?? it.set) !== 'clear') continue
    const g = groupOf(order.ranks[seg?.book_id ?? it.book_id] ?? -1)
    const k = g === 'da' || g === 'ra' ? 'dara' : 'other'
    batchFirst[k] ??= { n: 0, pass: 0 }; batchFirst[k].n++; if (v.pass) batchFirst[k].pass++
  }
  for (const v of Object.values(batchFirst)) v.p = +(v.pass / v.n).toFixed(3)
}
const DARA_RATIO = batchFirst.dara && batchFirst.other ? +(batchFirst.dara.p / batchFirst.other.p).toFixed(3) : 1
function rates(days, filter = () => true) {
  const out = {}
  for (const k of ['1', '2', '3', '4+']) out[k] = { n: 0, pass: 0 }
  for (const a of att) { if (!days.includes(a.day) || a.segs > CAP || !filter(a)) continue; const k = a.n >= 4 ? '4+' : String(a.n); out[k].n++; if (a.pass) out[k].pass++ }
  for (const v of Object.values(out)) v.p = v.n ? +(v.pass / v.n).toFixed(3) : null
  return out
}
const W5 = [-4, -3, -2, -1, 0].map((n) => addDays(lastQuotaDay, n))
const W3 = [-2, -1, 0].map((n) => addDays(lastQuotaDay, n))
const R = {
  all5: rates(W5, (a) => a.set === 'clear'), all3: rates(W3, (a) => a.set === 'clear'),
  dara5: rates(W5, (a) => a.set === 'clear' && (a.group === 'da' || a.group === 'ra')),
  story5: rates(W5, (a) => a.set === 'story'),
  byDay: Object.fromEntries(W5.map((d) => [d, rates([d], (a) => a.set === 'clear')])),
}
// 표본이 적은 칸(n<40)은 한 칸 앞 값을 쓴다(4+ ← 3 ← 2)
const curve = (r) => { const ks = ['1', '2', '3', '4+']; const p = []; ks.forEach((k, i) => { p[i] = r[k].n >= 40 ? r[k].p : (i ? p[i - 1] : 0.85) }); return p }
const stopRate = (() => { const ds = Object.values(q.days ?? {}); return ds.filter((d) => d.stopped || d.listen_stopped).length / Math.max(1, ds.length) })()

// ── 책별 현황
// 열쇠(글+목소리+말투+모델)로 센다: 담기(dedupe)가 같은 열쇠 문장을 다른 책 요청 하나에만 넣는다 — 그 클립이 서면 장부 열쇠로 이 책도 고른다(selectSentenceClips keys).
const latestQueuedByKey = new Set(queued.flatMap((it) => (it.segments ?? []).map((s) => s.key)))
const asideSeg = new Set(Object.keys(ledger.aside_batch ?? {}))
const batchQueuedSeg = new Set(queuedAll.filter((i) => isBatchBook(i.book_id)).flatMap((it) => it.segments.map((s) => s.key)))
const blockedSeg = new Set(q.items.filter((i) => i.state === 'blocked').flatMap((it) => (it.segments ?? []).map((s) => s.key)))
const rows = []
for (const [bid, t] of target) {
  const d = dirs.find((x) => x.book_id === bid)
  const row = { group: t.group, rank: t.rank, book_id: bid, title: d?.title ?? null, lane: bookLane(q, bid) ?? null }
  if (!d) { row.status = '연출표 없음'; rows.push(row); continue }
  const km = keysOf(d)
  const sel = selectSentenceClips(ledger, q, d, { keys: km })
  const own = (d.sentences ?? []).filter((s) => !s.refrain_of)
  row.sentences = (d.sentences ?? []).length; row.unique = own.length
  row.clear_ok = (d.sentences ?? []).filter((s) => sel.clips.get(s.id)?.clear).length
  row.story_ok = (d.sentences ?? []).filter((s) => sel.clips.get(s.id)?.story).length
  const missS = own.filter((s) => !sel.clips.get(s.id)?.clear)
  const miss = missS.map((s) => km.get(s.id)?.clear ?? `nokey:${bid}/${s.id}`)
  row.missing_seg_ids = missS.map((s) => `narr/${bid}/${s.id}-clear`)
  row.missing_shared_key = miss.filter((k) => latestQueuedByKey.has(k) && !queued.some((it) => it.segments.some((g) => g.key === k && g.book_id === bid))).length
  row.missing_clear = miss.length
  row.missing_in_queue = miss.filter((x) => latestQueuedByKey.has(x)).length
  row.missing_batch_only = miss.filter((x) => !latestQueuedByKey.has(x) && batchQueuedSeg.has(x)).length
  row.missing_blocked = miss.filter((x) => !latestQueuedByKey.has(x) && !batchQueuedSeg.has(x) && blockedSeg.has(x)).length
  row.missing_nowhere = miss.length - row.missing_in_queue - row.missing_batch_only - row.missing_blocked
  row.missing_nowhere_aside = miss.filter((x) => !latestQueuedByKey.has(x) && !batchQueuedSeg.has(x) && !blockedSeg.has(x) && asideSeg.has(x)).length
  row.missing_ids = miss
  row.story_queued = queued.some((it) => it.segments.some((s) => s.book_id === bid && s.set === 'story'))
  const mine = queued.filter((it) => it.segments.some((s) => s.book_id === bid && s.set === 'clear'))
  row.requests = mine.length
  row.first_pos = mine.length ? Math.min(...mine.map((it) => posOf.get(it.id))) : null
  row.last_pos = mine.length ? Math.max(...mine.map((it) => posOf.get(it.id))) : null
  row.status = !miss.length ? 'clear 다 있음' : row.missing_in_queue === miss.length ? '대화형 대기' : row.missing_batch_only ? '막힘(배치 길 · 새 제출 없음)' : row.missing_blocked ? '막힘(blocked)' : row.missing_nowhere_aside ? '막힘(배치 클립 옆칸 · 다시 넣지 않음)' : '막힘(빠진 문장 대기열에 없음)'
  rows.push(row)
}
rows.sort((a, b) => a.rank - b.rank)

// ── 모의
function rng(seed) { return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 } }
const simCmp = (a, b) => a.rank - b.rank || a.priority - b.priority || a.added.localeCompare(b.added) || a.id.localeCompare(b.id)
const initTries = (sid) => tries.get(sid) ?? 0
// 이야기 벌 가정(지금 대기열에 다·라 이야기 벌 요청 0): 첫 모의 날 아침 80권 이야기 벌을 생산 길 · priority 1 · 책 차례+story_offset 으로 넣었다고 본다(문장 9개씩 · 목소리 묶음은 무시 = 요청 수 하한).
function storyItems() {
  const out = []
  for (const r of rows) {
    if ((r.group !== 'da' && r.group !== 'ra') || !r.unique) continue
    const d = dirs.find((x) => x.book_id === r.book_id)
    const own = d.sentences.filter((s) => !s.refrain_of)
    for (let k = 0; k < own.length; k += CAP) {
      const segs = own.slice(k, k + CAP).map((s) => ({ id: `narr/${r.book_id}/${s.id}-story`, key: `story:${r.book_id}/${s.id}`, book_id: r.book_id, set: 'story', priority: 1 }))
      out.push({ id: `story~${r.book_id}~${k}`, rank: (order.story_offset ?? 2e6) + r.rank, priority: 1, added: `${START}T00`, lane: 'production', segs, orig: true })
    }
  }
  return out
}
// 채움 가정(fill): 첫 모의 날 아침, 대화형 대기에 없는 빠진 clear 문장(옆칸 · 배치 길에만 · blocked · 어디에도 없음)을 모두 생산 길 · priority 1 · 책 차례로 넣었다고 본다(9문장씩).
function fillItems() {
  const out = []
  for (const r of rows) {
    const rest = (r.missing_ids ?? []).filter((x) => !latestQueuedByKey.has(x))
    for (let k = 0; k < rest.length; k += CAP) out.push({ id: `fill~${r.book_id}~${k}`, rank: r.rank, priority: 1, added: `${START}T00`, lane: 'production', segs: rest.slice(k, k + CAP).map((key) => ({ id: `fill/${key}`, key, book_id: r.book_id, set: 'clear', priority: 1 })), orig: true })
  }
  return out
}
// 계획 가정(plan): band-da-ra-refill-plan.json 의 A(옆칸 문장 대화형 생산 길로) + B(배치 길 책은 batch-submit — 대화형 몫 안 씀 · 하루 한 번 거둠 · 배치 다·라 첫 시도 통과율) + E(keys 차례 고침).
const PLAN_FILE = path.join(HERE, 'band-da-ra-refill-plan.json')
const PLAN = fs.existsSync(PLAN_FILE) ? JSON.parse(fs.readFileSync(PLAN_FILE, 'utf8')) : null
const segByKey = new Map(); for (const it of q.items) for (const g of it.segments ?? []) if (g.key && !segByKey.has(g.key)) segByKey.set(g.key, g)
const orderE = PLAN ? { ...order, keys: { ...order.keys, ...Object.fromEntries(PLAN.summary.E_keys_fix.map((x) => [x.key, x.proposed_keys_rank])) } } : order
const planScope = PLAN ? new Set([...PLAN.plan.map((r) => r.book_id), ...PLAN.batch_books.map((b) => b.book_id), ...rows.filter((r) => (r.group === 'da' || r.group === 'ra') && !PLAN.blocked_books.some((b) => b.book_id === r.book_id) && !PLAN.unbundled_books.some((b) => b.book_id === r.book_id)).map((r) => r.book_id)].filter((b) => !PLAN.other_missing.some((o) => o.book_id === b))) : null
const batchKeysPlan = PLAN ? new Set(queuedAll.filter((i) => isBatchBook(i.book_id) && PLAN.batch_books.some((b) => b.book_id === i.book_id)).flatMap((i) => i.segments.map((g) => g.key))) : new Set()
function planItems() {
  const out = []
  for (const r of PLAN.plan) for (let k = 0; k < r.requeue.length; k += CAP) {
    const segs = r.requeue.slice(k, k + CAP).map((key) => ({ ...segByKey.get(key), lane: 'production' }))
    out.push({ id: `plan~${r.book_id}~${k}`, rank: itemRank({ segments: segs }, orderE), priority: 1, added: `${START}T00`, lane: 'production', segs, orig: true })
  }
  return out
}
function simulate(sc, seed) {
  const rnd = rng(seed)
  const ord = sc.keysFix ? orderE : order
  let pending = queued.map((it) => ({ id: it.id, rank: itemRank(it, ord), priority: it.priority, added: it.added ?? '', lane: it.lane, segs: it.segments, orig: true }))
  if (sc.plan) pending.push(...planItems())
  if (sc.fill) pending.push(...fillItems())
  if (sc.story) pending.push(...storyItems())
  const out = new Map() // book → Set(outstanding seg ids)  — clear(+story 가정이면 story)
  for (const r of rows) {
    if (!r.missing_ids) continue
    const s = new Set(r.missing_ids)
    if (sc.story && (r.group === 'da' || r.group === 'ra')) for (const it of pending) if (it.id.startsWith('story~' + r.book_id)) for (const g of it.segs) s.add(g.key)
    out.set(r.book_id, s)
  }
  const covered = new Set(latestQueuedByKey)
  if (sc.plan) { for (const it of pending) for (const g of it.segs) covered.add(g.key); for (const k of batchKeysPlan) covered.add(k) }
  const blockedBooks = new Set(sc.fill ? [] : rows.filter((r) => r.missing_ids && r.missing_ids.some((x) => !covered.has(x))).map((r) => r.book_id))
  const batchOut = sc.plan ? new Set(batchKeysPlan) : new Set()
  let tailFirst = null, tailLast = null, emptyDay = null
  const done = new Map(), firstSent = new Map(), lastOrigSent = new Map()
  for (const [b, s] of out) if (!s.size) done.set(b, -1)
  const need = new Map() // 열쇠 → 그 열쇠를 기다리는 책들
  for (const [b, s] of out) for (const k of s) { if (!need.has(k)) need.set(k, []); need.get(k).push(b) }
  const triesNow = new Map()
  const pOf = (seg, lane) => { const n = (triesNow.get(seg.id) ?? initTries(seg.id)) + 1; triesNow.set(seg.id, n); const g = target.get(seg.book_id)?.group; const c = seg.set === 'story' ? sc.storyCurve : (sc.daraCurve && (g === 'da' || g === 'ra')) ? sc.daraCurve : sc.curve; return c[Math.min(n, 4) - 1] }
  let tick = 0
  for (let day = 0; day < MAXDAYS; day++) {
    let budget = PER_DAY
    if (sc.stop && rnd() < sc.stop) budget = Math.floor(PER_DAY * rnd())
    pending.sort(simCmp)
    pending = applyFront(pending.map((p) => ({ ...p, segments: p.segs })), order)
    const todo = pending.splice(0, budget)
    const sentToday = new Map()
    let used = 0
    for (let i = 0; i < todo.length; i++) {
      const it = todo[i]
      if (used >= budget) { pending.push(it); continue }
      used++
      for (const s of it.segs) { const g = target.get(s.book_id)?.group; if (g && it.orig) { if (!firstSent.has(g)) firstSent.set(g, day); lastOrigSent.set(g, day) } }
      if (it.orig && it.rank >= 2900) { if (tailFirst == null) tailFirst = day; tailLast = day }
      const failed = []
      for (const s of it.segs) {
        sentToday.set(s.key, (sentToday.get(s.key) ?? 0) + 1)
        if (rnd() < pOf(s, it.lane)) { for (const b of need.get(s.key) ?? []) out.get(b).delete(s.key) } else failed.push(s)
      }
      for (let k = 0; k < failed.length; k += CAP) {
        const segs = failed.slice(k, k + CAP)
        const fx = { id: `${it.id}~f${tick}`, rank: itemRank({ segments: segs }, ord), priority: Math.min(...segs.map((s) => s.priority ?? it.priority)), added: `9999-${String(tick++).padStart(8, '0')}`, lane: 'fix', segs, orig: false }
        if (RETRY && segs.every((s) => (sentToday.get(s.key) ?? 0) < RETRY)) todo.splice(i + 1, 0, fx); else pending.push(fx)
      }
    }
    for (const k of [...batchOut]) if (rnd() < sc.batchP) { batchOut.delete(k); for (const b of need.get(k) ?? []) out.get(b).delete(k) }
    for (const [b, s] of out) if (!done.has(b) && !s.size && !blockedBooks.has(b)) done.set(b, day)
    if (!pending.length && emptyDay == null) emptyDay = day
    if (!pending.length && !batchOut.size) break
  }
  return { done, firstSent, lastOrigSent, tailFirst, tailLast, emptyDay }
}
const pct = (xs, f) => { const s = [...xs].sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.floor(f * (s.length - 1) + 0.5))] }
const dd = (n) => n == null ? '—' : n < 0 ? '이미' : n >= 999 ? `${MAXDAYS}일 넘음/막힘` : addDays(START, n)
const c5 = curve(R.all5), c3 = curve(R.all3), cDR = curve(R.dara5), cS = R.story5['1'].n >= 40 ? curve(R.story5) : c5
const worstCurve = c5.map((p, i) => +(p * (i ? 0.8 : 0.94)).toFixed(3))
const daraAdj = c5.map((p) => +(p * DARA_RATIO).toFixed(3))
const SC = {
  as_is_measured5: { curve: c5, storyCurve: cS, stop: 0, trials: TRIALS, note: `지금 대기열 그대로 · 최근 5 한도 날(${W5[0]}~${W5.at(-1)}) 또렷한 벌 시도 차례별 통과율 1·2·3·4+ = ${c5.join(' · ')} · 429 0` },
  as_is_keysfix: { keysFix: true, curve: c5, storyCurve: cS, stop: 0, trials: TRIALS, note: '지금 대기열 + E(keys 차례 고침)만 · 5일 통과율' },
  plan_measured5: { plan: true, keysFix: true, scope: planScope, batchP: batchFirst.dara?.p ?? 0.6, curve: c5, storyCurve: cS, stop: 0, trials: TRIALS, note: `승인 계획 A+B+E · 다·라 「모두」= 꾸러미 선 59권 − 「4.」 문장 1권(When Will Amma Be Back?) = 58권 · 5일 통과율 · 배치 길 B 는 하루 한 번 배치 통과율 ${batchFirst.dara?.p}` },
  plan_dara_adj: { plan: true, keysFix: true, scope: planScope, batchP: batchFirst.dara?.p ?? 0.6, curve: c5, daraCurve: daraAdj, storyCurve: cS, stop: 0, trials: TRIALS, note: '승인 계획 A+B+E · 다·라 통과율 낮춤' },
  fill_best: { fill: true, curve: [1, 1, 1, 1], storyCurve: [1, 1, 1, 1], stop: 0, trials: 1, note: '채움 가정 · 실패 0 · 429 0' },
  fill_measured5: { fill: true, curve: c5, storyCurve: cS, stop: 0, trials: TRIALS, note: `채움 가정 · 5일 시도 차례별 ${c5.join(' · ')}` },
  fill_measured3: { fill: true, curve: c3, storyCurve: cS, stop: 0, trials: TRIALS, note: `채움 가정 · 3일(${W3[0]}~${W3.at(-1)}) 시도 차례별 ${c3.join(' · ')}` },
  fill_dara_adj: { fill: true, curve: c5, daraCurve: daraAdj, storyCurve: cS, stop: 0, trials: TRIALS, note: `채움 가정 · 다·라 문장만 5일 값 × 배치 첫 시도 비 ${DARA_RATIO}(다·라 ${batchFirst.dara?.pass}/${batchFirst.dara?.n} ÷ 그 밖 ${batchFirst.other?.pass}/${batchFirst.other?.n}) = ${daraAdj.join(' · ')}` },
  fill_worst: { fill: true, curve: worstCurve, daraCurve: daraAdj.map((p, i) => +(p * (i ? 0.8 : 0.94)).toFixed(3)), storyCurve: worstCurve, stop: +stopRate.toFixed(3), trials: TRIALS, note: `채움 가정 · dara_adj 에서 첫 시도 ×0.94 · 다시 시도 ×0.8 · 429 멈춘 날 실측 ${stopRate.toFixed(3)}(몫 일부만 씀)` },
  fill_story5: { fill: true, story: true, curve: c5, storyCurve: cS, stop: 0, trials: TRIALS, note: `채움 + 이야기 벌 가정: ${START} 아침 다·라 80권 이야기 벌도 넣음(생산 · story_offset 차례 · 9문장씩) · 이야기 벌 통과율 ${R.story5['1'].n >= 40 ? '실측 ' : '표본 적어 또렷한 벌 값 '}${cS.join(' · ')}` },
}
const eta = {}, perBook = {}
for (const [name, sc] of Object.entries(SC)) {
  const agg = Object.fromEntries(GROUPS.map((g) => [g, { all: [], first: [], lastOrig: [] }]))
  const tail = { first: [], last: [], empty: [] }
  const per = new Map()
  for (let t = 0; t < sc.trials; t++) {
    const { done, firstSent, lastOrigSent, tailFirst, tailLast, emptyDay } = simulate(sc, 7000 + t)
    tail.first.push(tailFirst ?? 999); tail.last.push(tailLast ?? 999); tail.empty.push(emptyDay ?? 999)
    for (const g of GROUPS) {
      const ids = rows.filter((r) => r.group === g && r.missing_ids && (!sc.scope || !(g === 'da' || g === 'ra') || sc.scope.has(r.book_id))).map((r) => r.book_id)
      agg[g].all.push(ids.length ? Math.max(...ids.map((b) => done.get(b) ?? 999)) : -1)
      agg[g].first.push(firstSent.get(g) ?? (ids.some((b) => (done.get(b) ?? 0) >= 0) ? 999 : -1))
      agg[g].lastOrig.push(lastOrigSent.get(g) ?? -1)
    }
    for (const r of rows) if (r.missing_ids) { if (!per.has(r.book_id)) per.set(r.book_id, []); per.get(r.book_id).push(done.get(r.book_id) ?? 999) }
  }
  eta[name] = { note: sc.note, trials: sc.trials, tail_after_ra: { first_send: dd(pct(tail.first, 0.5)), last_send: dd(pct(tail.last, 0.5)), queue_empty_p50: dd(pct(tail.empty, 0.5)), queue_empty_p90: dd(pct(tail.empty, 0.9)) }, groups: Object.fromEntries(GROUPS.map((g) => [g, { first_request_day: dd(pct(agg[g].first, 0.5)), last_original_request_day: dd(pct(agg[g].lastOrig, 0.5)), all_done_p50: dd(pct(agg[g].all, 0.5)), all_done_p90: dd(pct(agg[g].all, 0.9)) }])) }
  for (const [b, xs] of per) { perBook[b] ??= {}; perBook[b][name] = { p50: dd(pct(xs, 0.5)), p90: dd(pct(xs, 0.9)) } }
}
for (const r of rows) if (perBook[r.book_id]) r.eta = perBook[r.book_id]

// ── 무리별 차례
const groupLine = (g) => {
  const rs = rows.filter((r) => r.group === g)
  const its = queued.filter((it) => it.segments.some((s) => target.get(s.book_id)?.group === g))
  const ps = its.map((it) => posOf.get(it.id))
  return {
    books: rs.length, sentences_unique: rs.reduce((a, r) => a + (r.unique ?? 0), 0), clear_done_books: rs.filter((r) => r.missing_clear === 0).length,
    missing_clear: rs.reduce((a, r) => a + (r.missing_clear ?? 0), 0), missing_in_queue: rs.reduce((a, r) => a + (r.missing_in_queue ?? 0), 0),
    missing_aside: rs.reduce((a, r) => a + (r.missing_nowhere_aside ?? 0), 0), missing_batch_only: rs.reduce((a, r) => a + (r.missing_batch_only ?? 0), 0), missing_blocked: rs.reduce((a, r) => a + (r.missing_blocked ?? 0), 0), missing_none: rs.reduce((a, r) => a + ((r.missing_nowhere ?? 0) - (r.missing_nowhere_aside ?? 0)), 0),
    fill_requests: rs.reduce((a, r) => a + Math.ceil(((r.missing_clear ?? 0) - (r.missing_in_queue ?? 0)) / CAP), 0),
    blocked_books: rs.filter((r) => r.status?.startsWith('막힘')).map((r) => ({ title: r.title, book_id: r.book_id, status: r.status, missing_batch_only: r.missing_batch_only, missing_blocked: r.missing_blocked, missing_nowhere: r.missing_nowhere })),
    story_ok_books: rs.filter((r) => r.unique && r.story_ok >= r.sentences).length, story_queued_books: rs.filter((r) => r.story_queued).length,
    requests: its.length, segments: its.reduce((a, it) => a + it.segments.length, 0), first_position: ps.length ? Math.min(...ps) : null, last_position: ps.length ? Math.max(...ps) : null,
    by_lane: Object.fromEntries(['production', 'fix'].map((l) => [l, its.filter((it) => it.lane === l).length])),
  }
}
const summary = {
  snapshot: { dir: SNAP, queue: { sha256: Q.sha, mtime: Q.mtime }, ledger: { sha256: L.sha, mtime: L.mtime }, book_order: { sha256_file: O.sha, sha_field: order.sha ?? null, mtime: O.mtime, front: (order.front ?? []).length }, last_quota_day: lastQuotaDay, last_log: (q.log ?? []).at(-1) ?? null },
  start_run: `${START} 17:00 KST(첫 모의 run)`, per_day: PER_DAY, share_lanes: SHARE, retry_same_day: RETRY, sentence_cap: CAP, budget: cfg.budget,
  queued_interactive: queued.length, queued_batch_lane: queuedAll.length - queued.length,
  groups: Object.fromEntries(GROUPS.map((g) => [g, groupLine(g)])),
  rates: R, stop_rate: +stopRate.toFixed(3), eta,
}
fs.writeFileSync(path.join(HERE, 'band-da-ra-eta.json'), JSON.stringify({ made_at: new Date().toISOString(), summary, rows: rows.map(({ missing_ids, ...r }) => r) }, null, 1))

// ── md
const M = []
const kst = (iso) => new Date(new Date(iso).getTime() + 9 * 3600e3).toISOString().replace('T', ' ').slice(0, 16) + ' KST'
const G = summary.groups
M.push('# 구간 다·라 낭독 — 대기 차례 · 끝나는 날 어림(27차-5)', '')
M.push(`만든 때 ${kst(new Date().toISOString())} · 읽기만(대기열·장부·차례 **사본** · 쓰기 0 · 실행 잠금 안 잡음 · TTS/Gemini/DB 0). 도구 \`band-da-ra-eta.mjs\` · 숫자 \`band-da-ra-eta.json\`.`, '')
M.push(`사진: queue.json·ledger.json ${kst(Q.mtime)} 판(대기열 \`days\` 마지막 ${lastQuotaDay} = 12-25 17:00 run 뒤) · 마지막 log 「${summary.snapshot.last_log}」 · queue sha \`${Q.sha.slice(0, 12)}…\` · ledger \`${L.sha.slice(0, 12)}…\` · book-order 필드 sha \`${(order.sha ?? '').slice(0, 12)}…\`(front ${summary.snapshot.book_order.front}조각).`, '')
M.push('## 무리 정의', '')
M.push('- book-order `groups`: 구간 다 = `da80` 2701~2735(35권) · 구간 라(섬 6) = `ra80` 2801~2845(45권) — 17차 낭독 80권(`narration80-directions.json`). 섬 2 = 2501~2530 · 섬 3 = 2601~2627.', '')
M.push('## 요약', '')
M.push('| 무리 | 책 | 문장(되풀이 뺌) | clear 다 있음 | 빠진 clear 문장 | 그 가운데 대화형 대기 · 옆칸(다시 안 넣음) · 배치 길에만 · blocked · 어디에도 없음 | 대기 요청 (생산·고침) | 첫·끝 요청 차례 (대화형 전체 ' + queued.length + ') | 막힌 책 | 채움 요청(9문장씩) | 이야기 벌 |', '|---|---|---|---|---|---|---|---|---|---|---|')
for (const g of GROUPS) { const x = G[g]; M.push(`| ${NAME[g]} | ${x.books} | ${x.sentences_unique} | ${x.clear_done_books} | ${x.missing_clear} | ${x.missing_in_queue} · ${x.missing_aside} · ${x.missing_batch_only} · ${x.missing_blocked} · ${x.missing_none} | ${x.requests} (${x.by_lane.production}·${x.by_lane.fix}) | #${x.first_position ?? '—'} ~ #${x.last_position ?? '—'} | ${x.blocked_books.length} | ${x.fill_requests} | 다 있음 ${x.story_ok_books} · 대기 ${x.story_queued_books} |`) }
M.push('')
M.push('## 끝나는 날(그 무리 모든 책의 모든 문장 clear 통과 클립이 장부에 서는 run 날)', '')
M.push('| 경우 | 가정 | ' + GROUPS.map((g) => `${NAME[g]} 첫 요청 · 모두 (중앙 / 90%)`).join(' | ') + ' | 라 뒤 차례(책 없는 조각·그 밖·이야기 벌) 첫 보냄 · 대화형 대기 빔 (중앙 / 90%) |', '|---|---|' + GROUPS.map(() => '---').join('|') + '|---|')
for (const [k, e] of Object.entries(eta)) M.push(`| ${k} | ${e.note} | ` + GROUPS.map((g) => { const x = e.groups[g]; return `${x.first_request_day} · ${x.all_done_p50} / ${x.all_done_p90}` }).join(' | ') + ` | ${e.tail_after_ra.first_send} · ${e.tail_after_ra.queue_empty_p50} / ${e.tail_after_ra.queue_empty_p90} |`)
M.push('', '- **as_is(지금 대기열 그대로)**: 대화형 대기에 없는 빠진 문장이 있는 책(위 「막힌 책」)은 아무리 돌려도 끝나지 않는다 → 그 무리 「모두」는 「막힘」. 첫 요청 날·끝 요청 날만 뜻이 있다.')
M.push('- **fill(채움 가정)**: 첫 모의 날 아침, 빠진 clear 문장 가운데 대화형 대기에 없는 것(배치 클립 옆칸 · 배치 길에만 · blocked · 어디에도 없음)을 모두 생산 길 · priority 1 · 그 책 차례로 넣고 배치 길 책도 대화형으로 돌린다고 본다(쓰기 결정 필요 · 이 도구는 넣지 않음).')
M.push('- `fill_story5` 줄만 다·라 「모두」가 clear+이야기 두 벌이다(가정). 다른 줄은 clear 만 — 지금 대기열에 다·라 이야기 벌 요청이 **0**이고, 관문(R7 `narration.clear_all`)도 clear 만 본다.')
M.push(`- 다·라 책은 대화형으로 보낸 적이 아직 없다(시도 차례별 표본 0). \`fill_dara_adj\` 는 배치 첫 시도에서 다·라가 다른 책보다 덜 통과한 비(${DARA_RATIO})로 다·라 문장 통과율만 낮춘 경우.`)
M.push(`- 날 = 그 한도 날 17:00 KST run. 끝난 뒤 publish → 판정 → 관문은 따로(다·라는 4번 지시로 섬 4~6 코스가 서기 전 개발 발행 안 함).`)
M.push(`- 차례 = 실행기 \`pickToday\` 그대로(book-order 비교기 → priority → added → id → \`applyFront\`) · 배치 길 책 뺌 · 시험 길 뺌 · 생산·고침 한 줄 몫 하루 ${PER_DAY}(share_lanes) · 같은 문장 하루 ${RETRY}번(실패 조각을 바로 뒤 고침 요청으로) · 고침 요청 ${CAP}문장 이하. 고침 요청의 차례는 조각 책 차례라 앞 무리(섬 3 등)의 고침이 날마다 다·라 앞에 끼어든다.`)
M.push(`- 통과 확률 = 대기열 verdicts(대화형으로 보낸 낭독 · ${CAP}문장 이하 요청 · 배치 뺌)를 **같은 문장의 몇 번째 시도인지**로 나눠 잼(r25 는 생산/고침 두 값). 표본 40 미만 칸은 앞 칸 값. 시행 ${TRIALS}번 · 씨앗 고정.`)
M.push('- 빠진 문장은 **열쇠(글+목소리+말투+모델)**로 센다 — 담기(dedupe)가 같은 글의 문장을 다른 책 요청 하나에만 넣으므로, 그 요청이 통과하면 장부 열쇠로 이 책도 고른다(`selectSentenceClips` keys). 「다른 책 요청에 같은 열쇠」 수는 json `missing_shared_key`.')
M.push('- 넣지 않은 것: 다른 세션이 앞 차례에 새로 넣는 요청 · run 거르는 날 · 받아 적기 429 · 배치 길 새 제출 · 이야기 벌(story5 줄 빼고). 모두 날을 늦춘다.', '')
M.push('### 통과율 실측(또렷한 벌 · 시도 차례별 pass/n)', '')
const rr = (r) => ['1', '2', '3', '4+'].map((k) => `${k}: ${r[k].pass}/${r[k].n}${r[k].p != null ? ` = ${r[k].p}` : ''}`).join(' · ')
M.push(`- 5일 모든 책: ${rr(R.all5)}`, `- 3일 모든 책: ${rr(R.all3)}`, `- 5일 다·라 책만: ${rr(R.dara5)}`, `- 5일 이야기 벌: ${rr(R.story5)}`)
for (const [d, r] of Object.entries(R.byDay)) M.push(`- ${d}: ${rr(r)}`)
M.push('')
for (const g of GROUPS) if (G[g].blocked_books.length) { M.push(`### ${NAME[g]} 막힌 책`, ''); for (const b of G[g].blocked_books) M.push(`- ${b.title} (\`${b.book_id.slice(0, 8)}\`) — ${b.status} · 배치 길에만 ${b.missing_batch_only} · blocked ${b.missing_blocked} · 어디에도 없음 ${b.missing_nowhere}`); M.push('') }
M.push('## 책별', '')
M.push('- 「clear 통과」= 실행기 `selectSentenceClips` 가 지금 고르는 클립 수 / 문장(되풀이 포함). 「차례」= 대화형 대기 전체에서 그 책 clear 요청의 첫·끝 차례.', '')
for (const g of GROUPS) {
  M.push(`### ${NAME[g]}`, '')
  M.push('| 차례 | 제목 | book_id | 길 | 문장 | clear 통과 | 빠진 clear (대기 · 옆칸 · 배치만 · blocked · 없음) | 요청 · 차례 | 상태 | 그대로 5일 중앙 / 90% | 채움 5일 중앙 / 90% | 채움 다·라 낮춤 중앙 / 90% | 채움 나쁨 중앙 / 90% |', '|---|---|---|---|---|---|---|---|---|---|---|---|---|')
  for (const r of rows.filter((x) => x.group === g)) {
    const f = (k) => { const e = r.eta?.[k]; return e ? `${e.p50} / ${e.p90}` : r.missing_clear === 0 ? '이미' : '—' }
    const mc = r.missing_clear ? `${r.missing_clear} (${r.missing_in_queue} · ${r.missing_nowhere_aside} · ${r.missing_batch_only} · ${r.missing_blocked} · ${r.missing_nowhere - r.missing_nowhere_aside})` : '0'
    M.push(`| ${r.rank} | ${r.title ?? '—'} | ${r.book_id.slice(0, 8)} | ${r.lane ?? '—'} | ${r.sentences ?? '—'} | ${r.clear_ok ?? '—'} | ${mc} | ${r.requests ? `${r.requests} · #${r.first_pos}~#${r.last_pos}` : '—'} | ${r.status} | ${f('as_is_measured5')} | ${f('fill_measured5')} | ${f('fill_dara_adj')} | ${f('fill_worst')} |`)
  }
  M.push('')
}
fs.writeFileSync(path.join(HERE, 'band-da-ra-eta.md'), M.join('\n') + '\n')
console.log(JSON.stringify({ groups: Object.fromEntries(GROUPS.map((g) => [g, { ...G[g], blocked_books: G[g].blocked_books.length }])), rates: { all5: R.all5, all3: R.all3, dara5: R.dara5, story5: R.story5 }, eta }, null, 1))

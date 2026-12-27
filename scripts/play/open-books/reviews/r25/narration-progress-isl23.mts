// scripts/play/open-books/reviews/r25/narration-progress-isl23.mts
// 25차 — 섬 2·3 유닛 맞춤 이야기 낭독 진행표 다시 내기 + 섬 2 30편 관문 통과 날 어림(r23 도구를 옮겨 넓힘).
// 읽기만: DB 조회 · 대기열/장부 파일(사본) 읽기. 대기열·장부·DB 쓰기 0 · .run.lock 안 잡음 · TTS/Gemini 호출 0.
// 실행(apps/web):
//   node --env-file=D:/workspace/Vocaflow-main-serving/apps/web/.env.local --tls-max-v1.2 ../../node_modules/tsx/dist/cli.mjs \
//     --conditions=react-server --tsconfig tsconfig.json ../../scripts/play/open-books/reviews/r25/narration-progress-isl23.mts \
//     [--snap <queue.json·ledger.json·book-order.json 사본 폴더>] [--start 2026-12-25] [--trials 2000]
// 어림 = 실행기와 같은 차례(book-order 비교기 → priority → added → id) · 배치 길 책 뺌 · 생산·고침 한 줄 몫 90 ·
//   같은 문장 하루 2번(retry_same_day) · 실패 조각은 9문장 이하 고침 요청으로 다시 · 통과 확률은 대기열 verdicts 실측.
import fs from 'node:fs'
import path from 'node:path'
import { createHash } from 'node:crypto'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import type { SupabaseClient } from '@supabase/supabase-js'
import { devGateFor } from '../../../../../apps/web/src/lib/play-factory/dev-release-server'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const ADMIN = path.resolve(HERE, '../../../../..')
const MAIN = 'D:/workspace/Vocaflow-main-serving'
const QDIR = MAIN + '/scripts/kids/voice/queue/'
const arg = (k: string, d: string) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d }
const SNAP = arg('--snap', QDIR)
const START = arg('--start', '2026-12-25')
const TRIALS = Number(arg('--trials', '2000'))

const imp = (f: string) => import('file:///' + QDIR + f)
const cli = await imp('cli.mjs')
const { loadConfig } = await imp('config.mjs')
const { bookOrderComparator, itemRank } = await imp('book-order.mjs')
const { selectSentenceClips } = await imp('publish.mjs')
const { bookLane } = await imp('batch.mjs')
const { createClient } = createRequire(path.resolve('package.json'))('@supabase/supabase-js')
const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL ?? '', process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } }) as SupabaseClient
const must = <T>(r: { data: T | null; error: { message: string } | null }, w: string): T => { if (r.error) throw new Error(`${w}: ${r.error.message}`); return r.data as T }

const readSnap = (f: string) => { const p = path.join(SNAP, f); const buf = fs.readFileSync(p); return { json: JSON.parse(buf.toString('utf8')), sha: createHash('sha256').update(buf).digest('hex'), mtime: fs.statSync(p).mtime.toISOString() } }
const Q = readSnap('queue.json'), L = readSnap('ledger.json'), O = readSnap('book-order.json')
const q = Q.json, ledger = L.json, order = O.json
const { cfg } = loadConfig()
const cmp = bookOrderComparator(order)
const dirs = cli.publishDirections([])
const keysOf = cli.directionKeys(cfg)
const PER_DAY = cfg.budget.production + cfg.budget.fix // share_lanes = 한 줄
const RETRY = order.retry_same_day ?? 0
const CAP = cfg.sentences_per_request_max ?? 9
const addDays = (k: string, n: number) => { const d = new Date(`${k}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10) }
const todayRunDone = !!q.days?.[START]

// ── 대상
const ranked = (Object.entries(order.ranks) as [string, number][]).filter(([, v]) => v >= 2500 && v < 2700).sort((a, b) => a[1] - b[1])
const HELD = [
  { unitNo: 3, title: 'Think, Think! The Weather Can Change' },
  { unitNo: 21, title: 'Go, Go to the Park' },
  { unitNo: 23, title: 'A Flower in the Town' },
]
const ids = ranked.map(([b]) => b)
const books = must(await db.from('library_books').select('id,title,source,status').in('id', ids), 'library_books') as { id: string; title: string; source: string; status: string }[]
const bundles = must(await db.from('play_book_bundles').select('id,book_id,edition_id,revision,status,elements,elements_sha256').in('book_id', ids).is('edition_id', null), 'play_book_bundles') as any[]
const latestBundle = new Map<string, any>()
for (const b of bundles) { const o = latestBundle.get(b.book_id); if (!o || b.revision > o.revision) latestBundle.set(b.book_id, b) }

// ── 대기 요청(실행기 차례)
const isClear = (s: any) => s.set === 'clear' || s.kind === 'narration_clear'
const queued = q.items.filter((i: any) => i.state === 'queued' && i.lane !== 'test' && i.approved === true && !(i.book_id && bookLane(q, i.book_id) === 'batch'))
  .sort((a: any, b: any) => cmp(a, b) || a.priority - b.priority || (a.added ?? '').localeCompare(b.added ?? '') || a.id.localeCompare(b.id))
const posOf = new Map<string, number>(queued.map((it: any, i: number) => [it.id, i + 1]))
const bookOf = (it: any) => new Set([it.book_id, ...(it.segments ?? []).map((s: any) => s.book_id)].filter(Boolean))

// ── 통과 확률 실측(대화형 보냄 · 낭독 clear · 9문장 이하 · 최근 3 한도 날)
const RATE_DAYS = [addDays(START, -3), addDays(START, -2), addDays(START, -1)]
const rate: Record<string, { req: number; seg: number; pass: number }> = { production: { req: 0, seg: 0, pass: 0 }, fix: { req: 0, seg: 0, pass: 0 } }
for (const it of q.items) {
  if (it.group !== 'narration' || it.set !== 'clear' || !Array.isArray(it.verdicts) || (it.segments ?? []).length > CAP) continue
  const sent = (it.history ?? []).find((h: any) => h.event === 'sent')
  if (!sent || !RATE_DAYS.includes(sent.day) || !rate[it.lane]) continue
  rate[it.lane].req++; rate[it.lane].seg += it.verdicts.length; rate[it.lane].pass += it.verdicts.filter((v: any) => v.pass).length
}
const pProd = rate.production.pass / rate.production.seg, pFix = rate.fix.pass / rate.fix.seg
// 관문 듣기 판정 실측: 23차 82권 중 뜻 막힘 1(Ammachi) · 24차 12/12 → 1/94
const AUDIT_FAIL = 1 / 94
// 429 로 멈춘 날 실측: 대기열 days 가운데 stopped 가 있는 날 / 전체 run 날
const runDays = Object.values(q.days ?? {}) as any[]
const stopRate = runDays.filter((d) => d.stopped).length / Math.max(1, runDays.length)

// ── 줄(책별)
const ledgerClear = (sec: string, bid: string) => new Set(Object.values((ledger[sec]?.clips ?? ledger[sec]) ?? {}).filter((c: any) => c?.book_id === bid && c?.set === 'clear').map((c: any) => c.sentence))
const rows: any[] = []
for (const [bid, rank] of ranked) {
  const isl = rank < 2600 ? 2 : 3, unitNo = rank - (isl === 2 ? 2500 : 2600)
  const lb = books.find((x) => x.id === bid)
  const bun = latestBundle.get(bid)
  const el = bun?.elements ?? {}
  const d = dirs.find((x: any) => x.book_id === bid)
  let sentences: number | null = null, passing: number | null = null, made: number | null = null, missingClear: string[] = [], missingNotQueued: string[] = []
  const qClearKeys = new Set(queued.flatMap((it: any) => (it.segments ?? []).filter(isClear).map((s: any) => s.key)))
  if (d) {
    const sel = selectSentenceClips(ledger, q, d, { keys: keysOf(d) })
    const km = keysOf(d)
    sentences = (d.sentences ?? []).length
    passing = [...sel.clips.values()].filter((v: any) => v.clear).length
    const madeSet = new Set([...ledgerClear('clips', bid), ...ledgerClear('aside_batch', bid), ...ledgerClear('aside_meaning', bid)])
    made = (d.sentences ?? []).filter((s: any) => madeSet.has(s.refrain_of ?? s.id) || sel.clips.get(s.id)?.clear).length
    for (const s of d.sentences.filter((s: any) => !s.refrain_of)) {
      if (sel.clips.get(s.id)?.clear) continue
      missingClear.push(s.id)
      if (!qClearKeys.has(km.get(s.id)?.clear)) missingNotQueued.push(s.id)
    }
  }
  const aside = {
    batch: Object.values(ledger.aside_batch ?? {}).filter((c: any) => c?.book_id === bid && c?.set === 'clear').length,
    meaning: Object.values(ledger.aside_meaning ?? {}).filter((c: any) => c?.book_id === bid && c?.set === 'clear').length,
    pages: Object.keys(ledger.aside_pages ?? {}).filter((k) => k.startsWith(bid + '/clear/')).length,
  }
  const lane = bookLane(q, bid)
  const mine = queued.filter((it: any) => (it.segments ?? []).some((s: any) => s.book_id === bid && isClear(s)))
  const batchQueued = q.items.filter((it: any) => it.state === 'queued' && it.lane !== 'test' && bookOf(it).has(bid) && lane === 'batch').length
  const blocked = q.items.filter((it: any) => it.state === 'blocked' && bookOf(it).has(bid)).length
  // 관문
  let gate: any = null, audit: any = null
  if (bun) {
    const recFile = path.join(ADMIN, 'scripts/play/open-books/audit-records', `${bun.id}.json`)
    let rec: unknown = null
    if (fs.existsSync(recFile)) { rec = JSON.parse(fs.readFileSync(recFile, 'utf8')); const r = rec as any; audit = { file: `audit-records/${bun.id}.json`, model: r.model, served_models: r.served_models ?? [], clips: r.clips, heard: r.heard, meaning_changes: (r.meaning_changes ?? []).length, at: r.at ?? r.made_at ?? null } }
    const g = await devGateFor(bun, db, { audit: rec })
    gate = { ok: g.ok, kind: g.kind, reasons: g.reasons }
  }
  const released = el.release === 'dev'
  const passed = released && gate?.ok === true
  const nv = el.narration_v2?.sentences ?? []
  const status = passed ? '통과·열림'
    : released ? '열림·관문 어긋남'
    : lane === 'batch' ? '막힘(배치 길)'
    : blocked ? '막힘(blocked 요청)'
    : missingNotQueued.length ? '막힘(빠진 문장 대기열에 없음)'
    : mine.length ? '낭독 대기'
    : gate?.ok ? '관문 통과·발행만 남음'
    : '클립 다 있음·publish/판정/발행 남음'
  rows.push({
    island: isl, unitNo, rank, book_id: bid, title: lb?.title ?? d?.title ?? null, book_status: lb?.status ?? null,
    sentences, clips_made: made, clips_passing: passing, missing_clear: missingClear.length, missing_not_queued: missingNotQueued,
    queued: mine.map((it: any) => ({ id: it.id, lane: it.lane, priority: it.priority, position: posOf.get(it.id), segs: it.segments.length, clear_segs_this_book: it.segments.filter((s: any) => s.book_id === bid && isClear(s)).length })),
    lane, batch_queued: batchQueued, blocked, aside,
    bundle: bun ? { id: bun.id, revision: bun.revision, status: bun.status, release: el.release ?? null, narration_v2_sentences: nv.length, nv_clear: nv.filter((s: any) => s.clear).length } : null,
    audit, gate, passed, status,
  })
}
for (const h of HELD) rows.push({ island: 3, unitNo: h.unitNo, book_id: null, title: h.title, status: '이야기 없음(설계 예외 · 22차)' })
rows.sort((a, b) => a.island - b.island || a.unitNo - b.unitNo)

// ── 어림(몬테카를로 · 씨앗 고정)
function rng(seed: number) { return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 } }
type SimItem = { id: string; rank: number; priority: number; added: string; lane: string; segs: any[] }
const targets = rows.filter((r) => r.book_id && !r.passed && r.status !== '막힘(배치 길)' && r.status !== '막힘(빠진 문장 대기열에 없음)' && r.status !== '막힘(blocked 요청)')
const targetSet = new Set(targets.map((r) => r.book_id))
const simCmp = (a: SimItem, b: SimItem) => a.rank - b.rank || a.priority - b.priority || a.added.localeCompare(b.added) || a.id.localeCompare(b.id)
function simulate(p: { prod: number; fix: number; audit: number; stop: number }, seed: number) {
  const R = rng(seed)
  let pending: SimItem[] = queued.map((it: any) => ({ id: it.id, rank: itemRank(it, order), priority: it.priority, added: it.added ?? '', lane: it.lane, segs: it.segments }))
  const outstanding = new Map<string, Set<string>>()
  for (const it of pending) for (const s of it.segs) if (targetSet.has(s.book_id) && isClear(s)) { if (!outstanding.has(s.book_id)) outstanding.set(s.book_id, new Set()); outstanding.get(s.book_id)!.add(s.key) }
  const done = new Map<string, number>()
  for (const b of targetSet) if (!outstanding.get(b)?.size) done.set(b, 0) // 클립 다 있음 → 오늘 저녁 판정·발행
  let tick = 0
  for (let day = 0; day < 120 && done.size < targetSet.size; day++) {
    let budget = PER_DAY
    if (p.stop && R() < p.stop) budget = Math.floor(PER_DAY * R()) // 429 로 중간에 멈춘 날
    pending.sort(simCmp)
    const todo = pending.slice(0, budget)
    pending = pending.slice(budget)
    const sentToday = new Map<string, number>()
    let used = 0
    for (let i = 0; i < todo.length; i++) {
      const it = todo[i]
      if (used >= budget) { pending.push(it); continue }
      used++
      const pp = it.lane === 'fix' ? p.fix : p.prod
      const failed: any[] = []
      for (const s of it.segs) {
        sentToday.set(s.key, (sentToday.get(s.key) ?? 0) + 1)
        if (R() < pp) { const o = outstanding.get(s.book_id); if (o && isClear(s)) o.delete(s.key) } else failed.push(s)
      }
      for (let k = 0; k < failed.length; k += CAP) {
        const segs = failed.slice(k, k + CAP)
        const fx: SimItem = { id: `${it.id}~f${tick}`, rank: itemRank({ segments: segs }, order), priority: Math.min(...segs.map((s) => s.priority ?? it.priority)), added: `9999-${String(tick++).padStart(8, '0')}`, lane: 'fix', segs }
        if (RETRY && segs.every((s) => (sentToday.get(s.key) ?? 0) < RETRY)) todo.splice(i + 1, 0, fx); else pending.push(fx)
      }
    }
    for (const b of targetSet) if (!done.has(b) && !outstanding.get(b)?.size) done.set(b, day + (R() < p.audit ? 1 : 0))
  }
  return done
}
const pct = (xs: number[], f: number) => { const s = [...xs].sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.floor(f * (s.length - 1) + 0.5))] }
const scenarios: Record<string, { prod: number; fix: number; audit: number; stop: number; trials: number; note: string }> = {
  best: { prod: 1, fix: 1, audit: 0, stop: 0, trials: 1, note: '실패 0 · 판정 막힘 0 · 429 0' },
  measured: { prod: pProd, fix: pFix, audit: AUDIT_FAIL, stop: 0, trials: TRIALS, note: `최근 3 한도 날 실측 통과율 생산 ${pProd.toFixed(3)} · 고침 ${pFix.toFixed(3)} · 판정 막힘 1/94 · 429 없음` },
  worst: { prod: 0.8, fix: 0.417, audit: AUDIT_FAIL * 2, stop: stopRate, trials: TRIALS, note: `생산 실패 20% · 고침 통과 0.417(최근 가장 나쁜 날 12-24) · 판정 막힘 2/94 · 429 멈춤 날 실측 ${stopRate.toFixed(3)}` },
}
const isl2Ids = targets.filter((r) => r.island === 2).map((r) => r.book_id)
const isl3Ids = targets.filter((r) => r.island === 3).map((r) => r.book_id)
const eta: Record<string, any> = {}
const perBook: Record<string, Record<string, { p50: string; p90: string }>> = {}
for (const [name, s] of Object.entries(scenarios)) {
  const all2: number[] = [], all3: number[] = [], per = new Map<string, number[]>()
  for (let t = 0; t < s.trials; t++) {
    const d = simulate(s, 1000 + t)
    const m = (xs: string[]) => xs.length ? Math.max(...xs.map((b) => d.get(b) ?? 999)) : -1
    all2.push(m(isl2Ids)); all3.push(m(isl3Ids))
    for (const b of targetSet) { if (!per.has(b)) per.set(b, []); per.get(b)!.push(d.get(b) ?? 999) }
  }
  const dd = (n: number) => n < 0 ? '이미' : n >= 999 ? '120일 넘음' : addDays(START, n)
  eta[name] = { ...s, isl2_all_p50: dd(pct(all2, 0.5)), isl2_all_p90: dd(pct(all2, 0.9)), isl3_all_p50: dd(pct(all3, 0.5)), isl3_all_p90: dd(pct(all3, 0.9)) }
  for (const [b, xs] of per) { perBook[b] ??= {}; perBook[b][name] = { p50: dd(pct(xs, 0.5)), p90: dd(pct(xs, 0.9)) } }
}
for (const r of rows) if (r.book_id && perBook[r.book_id]) r.eta = perBook[r.book_id]

// 섬 2·3 첫 요청보다 앞 차례 요청 수
const firstPos = Math.min(...rows.flatMap((r) => (r.queued ?? []).map((x: any) => x.position)))
const lastPos2 = Math.max(...rows.filter((r) => r.island === 2).flatMap((r) => (r.queued ?? []).map((x: any) => x.position)), 0)
const summary = {
  snapshot: { dir: SNAP, queue: { sha256: Q.sha, mtime: Q.mtime }, ledger: { sha256: L.sha, mtime: L.mtime }, book_order: { sha256_file: O.sha, sha_field: order.sha ?? null, mtime: O.mtime },
    quota_days: Object.keys(q.days ?? {}), today_run_in_snapshot: todayRunDone, last_log: (q.log ?? []).at(-1) ?? null },
  start_run: `${START} 17:00 KST${todayRunDone ? ' (이미 돈 날 — 다음 run 부터 셈해야 함)' : ''}`,
  per_day: PER_DAY, retry_same_day: RETRY, sentence_cap: CAP,
  queued_interactive: queued.length, ahead_of_first_isl23_request: firstPos - 1, last_isl2_request_position: lastPos2,
  measured: { days: RATE_DAYS, production: rate.production, fix: rate.fix, p_prod: +pProd.toFixed(3), p_fix: +pFix.toFixed(3), stop_rate: +stopRate.toFixed(3), audit_fail: '1/94 (23차 82권 1 · 24차 12/12)' },
  counts: {
    isl2: { stories: rows.filter((r) => r.island === 2).length, passed: rows.filter((r) => r.island === 2 && r.passed).length },
    isl3: { units: rows.filter((r) => r.island === 3).length, stories: rows.filter((r) => r.island === 3 && r.book_id).length, passed: rows.filter((r) => r.island === 3 && r.passed).length },
    status: Object.fromEntries([...new Set(rows.map((r) => r.status))].map((s) => [s, rows.filter((r) => r.status === s).length])),
  },
  eta,
}
fs.writeFileSync(path.join(HERE, 'narration-progress-isl23.json'), JSON.stringify({ made_at: new Date().toISOString(), summary, rows }, null, 1))

// ── md
const M: string[] = []
const kst = (iso: string) => new Date(new Date(iso).getTime() + 9 * 3600e3).toISOString().replace('T', ' ').slice(0, 16) + ' KST'
M.push('# 섬 2·3 유닛 맞춤 이야기 — 낭독 진행 · 관문 · 남은 날(25차-3)', '')
M.push(`만든 때 ${kst(new Date().toISOString())} · 읽기만(DB 조회 · 대기열/장부 **사본** 읽기 · 쓰기 0 · 실행 잠금 안 잡음 · TTS/Gemini 0). 스크립트 \`narration-progress-isl23.mts\` · 숫자 \`narration-progress-isl23.json\`. r23 표(\`reviews/r23/\`)는 그대로 둠.`, '')
M.push(`**사진 찍은 때: ${kst(Q.mtime)}에 마지막으로 쓰인 queue.json·ledger.json 사본${arg('--copied', '') ? `(${arg('--copied', '')})` : ''}** — 대기열 \`days\` 에 ${START} 키가 ${todayRunDone ? '있다(오늘 17:00 run 뒤)' : '**없다 → 오늘 17:00 KST run 전**'}. 마지막 log: 「${summary.snapshot.last_log}」. queue sha \`${Q.sha.slice(0, 12)}…\` · ledger sha \`${L.sha.slice(0, 12)}…\` · book-order sha \`${(order.sha ?? '').slice(0, 12)}…\`.`, '')
const c = summary.counts
M.push('## 합계', '')
M.push(`- **섬 2: 관문 통과·개발 열림 ${c.isl2.passed}/${c.isl2.stories}** · **섬 3: ${c.isl3.passed}/${c.isl3.stories}**(유닛 ${c.isl3.units} 가운데 3유닛은 이야기 없음 · 22차 설계 예외).`)
M.push(`- 상태별: ${Object.entries(c.status).map(([k, v]) => `${k} ${v}`).join(' · ')}.`)
M.push(`- 대화형 대기 ${summary.queued_interactive}요청 · 섬 2·3 첫 요청 앞 차례 ${summary.ahead_of_first_isl23_request}요청 · 섬 2 마지막 요청 차례 ${summary.last_isl2_request_position}.`, '')
M.push('## 섬 2 30편 모두 관문 통과하는 날(어림)', '')
M.push('| 경우 | 가정 | 섬 2 모두 (중앙 / 90%) | 섬 3 모두 (중앙 / 90%) |', '|---|---|---|---|')
for (const [k, e] of Object.entries(eta)) M.push(`| ${k === 'best' ? '가장 좋음' : k === 'measured' ? '실측' : '나쁨'} | ${e.note} | ${e.isl2_all_p50} / ${e.isl2_all_p90} | ${e.isl3_all_p50} / ${e.isl3_all_p90} |`)
M.push('', '- 날 = 그날 17:00 run 에서 마지막 clear 문장이 통과하고, 같은 날 저녁 예약(publish → 다른 모델 전수 판정 → 새 관문 개발 발행)까지 된다고 본 날. 판정에서 뜻 막힘이 나면 하루 뒤.')
M.push(`- 차례 = 실행기 \`pickToday\` 와 같다(book-order 비교기 → priority → added → id) · 배치 길 책 뺌 · 시험 길 뺌 · 생산·고침 한 줄 몫 하루 ${PER_DAY}(share_lanes) · 한도 날 17:00 KST 바뀜 · 같은 문장 하루 ${RETRY}번(실패 조각을 바로 뒤에 고침 요청으로) · 고침 요청은 ${CAP}문장 이하로 묶음. 대기열에 있는 9문장 넘는 옛 요청은 그대로 하나로 셈.`)
M.push(`- 통과율 실측 = 대기열 verdicts(대화형으로 보낸 낭독 clear · 9문장 이하 요청 · 한도 날 ${RATE_DAYS.join('·')}): 생산 ${rate.production.pass}/${rate.production.seg} = ${pProd.toFixed(3)} · 고침 ${rate.fix.pass}/${rate.fix.seg} = ${pFix.toFixed(3)}. 문장마다 따로 뽑음(같은 문장이 거듭 실패하는 쏠림은 넣지 않음 — 이름·짧은 말은 실제로 더 오래 걸릴 수 있음). 시행 ${TRIALS}번 · 씨앗 고정.`)
M.push('- 넣지 않은 것: 앞으로 다른 세션이 앞 차례에 새로 넣는 요청 · run 을 건너뛰는 날 · 예약 판정의 429(그러면 다음 날) · 판정 모델 부족. 이것들은 모두 날을 늦춘다.', '')
M.push('## 표', '')
M.push('- 「문장」= 연출표의 clear 벌 문장 수(관문이 보는 벌). 「클립 만든」= 장부에 clear 클립이 있었던 문장(옆칸 `aside_batch`·`aside_meaning` 포함 — 23차에 배치 클립을 옆칸에 두고 대화형으로 다시 넣음) · 「통과」= 실행기 `selectSentenceClips` 가 지금 고르는 클립(publish 에 들어갈 것).')
M.push('- 「차례」= 대화형 대기 전체에서 실행기 정렬 차례(#1 이 먼저) · 「이 책 문장」= 그 요청에 든 이 책 clear 조각 수. 「관문」= `devGateFor`(읽어 줄 책 관문 + R14 `narrationAuditGate`, 기록 `scripts/play/open-books/audit-records/<bundle_id>.json`) 실제 호출 · 파일 바이트 대조는 끔.', '')
M.push('| 섬·유닛 | 제목 | book_id | 문장 | 클립 만든 / 통과 | 대기 요청 (길·우선·차례·이 책 문장) | 옆칸 batch / meaning | 꾸러미 rev · 상태 · release · nv clear | 관문 · R14 판정 기록 | 남은 것 | 통과 날 실측 중앙 / 90% |', '|---|---|---|---|---|---|---|---|---|---|---|')
for (const r of rows) {
  if (!r.book_id) { M.push(`| 섬${r.island}-${r.unitNo} | ${r.title} | — | — | — | — | — | — | — | ${r.status} | — |`); continue }
  const qs = r.queued.length ? r.queued.map((x: any) => `${x.lane}·p${x.priority}·#${x.position}·${x.clear_segs_this_book}`).join('<br>') : '—'
  const b = r.bundle ? `r${r.bundle.revision} · ${r.bundle.status} · ${r.bundle.release ?? '—'} · ${r.bundle.nv_clear}` : '꾸러미 없음'
  const a = r.audit ? `기록 있음(${r.audit.model}${r.audit.served_models.length ? '→' + r.audit.served_models.join('/') : ''} · ${r.audit.heard}/${r.audit.clips} · 뜻 ${r.audit.meaning_changes})` : '기록 없음'
  const g = r.gate ? (r.gate.ok ? `통과 · ${a}` : `막힘 ${r.gate.reasons.join(', ')} · ${a}`) : '—'
  const left = r.passed ? '없음' : [r.missing_clear ? `clear ${r.missing_clear}문장` : null, r.missing_not_queued.length ? `대기열에 없음 ${r.missing_not_queued.length}` : null, r.status].filter(Boolean).join(' · ')
  const e = r.eta?.measured ? `${r.eta.measured.p50} / ${r.eta.measured.p90}` : r.passed ? '이미' : '어림 못함'
  M.push(`| 섬${r.island}-${r.unitNo} | ${r.title} | ${r.book_id.slice(0, 8)} | ${r.sentences ?? '—'} | ${r.clips_made ?? '—'} / ${r.clips_passing ?? '—'} | ${qs} | ${r.aside.batch} / ${r.aside.meaning} | ${b} | ${g} | ${left} | ${e} |`)
}
fs.writeFileSync(path.join(HERE, 'narration-progress-isl23.md'), M.join('\n') + '\n')
console.log(JSON.stringify(summary, null, 1))

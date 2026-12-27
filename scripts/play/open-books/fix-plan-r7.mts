// scripts/play/open-books/fix-plan-r7.mts
// 열리는 책 7차 §2 — 다음 날(12-23) 17시 고침 몫 20요청 계획. 구간 가 읽어 줄 책 중 또렷한 벌만 모자라 아직 못 연 책의
// 남은 문장을, 적게 남은 책부터 고침 길(fix) 요청으로 묶는다(준비만 · TTS 호출 없음 · 대기열 쓰기는 --enqueue 일 때만).
// 6차 실패 284 분석(7차 §1): 고침 요청의 자르기 어긋남은 문장이 많은 요청(최대 19)에서 났다 — 고침 요청은 문장 6 이하로 묶는다.
// 같은 조각이 대기열에 이미 대기(옛 고침 항목)면 enqueue 가 새 요청을 건너뛴다 → 넣을 때 그 옛 항목을 blocked(superseded)로 돌린다.
// 계획 sha = 넣을 요청 id 목록 + 막을 옛 항목 id 목록의 sha256(scopeSha 와 같은 방식).
// 실행(apps/web):
//   node --env-file=<.env.local> --tls-max-v1.2 <tsx> --conditions=react-server --tsconfig tsconfig.json ../../scripts/play/open-books/fix-plan-r7.mts [--runner <main>] [--out <파일>]
//   … --enqueue --confirm-sha <sha> --by <누가>   sha 가 같을 때만 실행자 대기열 잠금을 잡고 옛 항목을 막고 새 요청을 넣고 approved
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
import type { SupabaseClient } from '@supabase/supabase-js'
import { loadConfig } from '../../kids/voice/queue/config.mjs'
import { buildScope, scopeSha } from '../../kids/voice/queue/cli.mjs'
import { assemble } from '../../kids/voice/queue/assemble.mjs'
import { enqueue, readJsonFile, writeJsonFile } from '../../kids/voice/queue/queue.mjs'
import { acquireLock } from '../../kids/voice/queue/lock.mjs'
import { loadStockBooks } from '../../../apps/web/src/lib/play-factory/band-stock-server'
import { groupsOf } from '../../../apps/web/src/lib/play-factory/band-stock'
import { devGateFor } from '../../../apps/web/src/lib/play-factory/dev-release-server'

const { createClient } = createRequire(path.resolve('package.json'))('@supabase/supabase-js')
const args = process.argv.slice(2)
const val = (n: string) => { const i = args.indexOf(`--${n}`); return i >= 0 ? args[i + 1] : null }
const RUNNER = val('runner') ?? 'D:/workspace/Vocaflow-main-serving'
const QDIR = path.join(RUNNER, 'scripts/kids/voice/queue')
const ROUND = 'play-open-books-r7'
const MAX_REQUESTS = 20 // 하루 고침 몫(cfg.budget.fix)
const SEG_CAP = 6
const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? ''
if (!url.includes('jajenrevcbmrpaliomxv')) throw new Error('개발 DB 가 아니다')
const db = createClient(url, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } }) as SupabaseClient

const { cfg, cast } = loadConfig()
if (MAX_REQUESTS !== cfg.budget.fix) throw new Error(`고침 몫이 ${cfg.budget.fix} 이다`)
const ledger = readJsonFile(path.join(QDIR, 'ledger.json'), { clips: {} })
const runnerQ = readJsonFile(path.join(QDIR, 'queue.json'), { items: [] }) as { items: Item[] }
type Seg = { id: string; key?: string; book_id?: string; set?: string; sentence?: string; lane?: string; priority?: number }
type Item = { id: string; state: string; lane: string; book_id?: string; segments: Seg[]; priority: number }

// ① 구간 가 · 읽어 줄 책 · 아직 발행 표시 없음 · 관문 걸림이 또렷한 벌(narration.clear_all)뿐인 책
const stock = (await loadStockBooks(db)).filter((b) => groupsOf(b).includes('가'))
type Row = { id: string; book_id: string; revision: number; status: string; elements: Record<string, unknown>; elements_sha256: string }
const targets: { row: Row; title: string; direction: Record<string, unknown> }[] = []
const skipped: string[] = []
for (const b of stock) {
  const { data, error } = await db.from('play_book_bundles').select('id,book_id,revision,status,elements,elements_sha256').eq('book_id', b.bookId).is('edition_id', null).order('revision', { ascending: false }).limit(1)
  if (error) throw new Error(error.message)
  const row = data?.[0] as Row | undefined
  if (!row || !row.elements.read_aloud || row.elements.release !== undefined || !['draft', 'in_review'].includes(row.status)) continue
  const g = await devGateFor(row as never, db, { verifyFiles: false })
  if (g.ok) { skipped.push(`${b.title}: 관문 통과(발행만 남음)`); continue }
  const other = g.reasons.filter((r) => !r.startsWith('narration.clear_all'))
  if (other.length) { skipped.push(`${b.title}: ${other.slice(0, 3).join(', ')}`); continue }
  const d = (row.elements as { narration_v2?: { direction?: Record<string, unknown> } }).narration_v2?.direction
  if (!d || d.schema !== 'vocaflow/play-narration@2' || !Array.isArray(d.sentences)) { skipped.push(`${b.title}: 연출표 없음`); continue }
  targets.push({ row, title: b.title, direction: { ...d, book_id: b.bookId, title: b.title } })
}

// ② 책마다 남은 또렷한 벌 문장(장부에 통과 클립이 있는 것은 dedupe 로 빠진다)
const plan: { title: string; book_id: string; left: number; requests: { id: string; segments: Seg[] }[] }[] = []
for (const t of targets) {
  const scope = buildScope({ cfg, cast, ledger, guideLines: { clips: [] }, index: {}, directions: [t.direction], sets: ['clear'], include: { narration: true, number: false, guide: false, check: false } })
  if (scope.rejected.length) { skipped.push(`${t.title}: 글 검사 걸림 ${scope.rejected.length}`); continue }
  const segs = (scope.fresh as Seg[]).map((s) => ({ ...s, lane: 'fix', priority: 0 }))
  if (!segs.length) { skipped.push(`${t.title}: 남은 문장이 장부에 이미 통과(올리기만 남음)`); continue }
  const reqs = assemble(segs, { ...cfg, sentences_per_request_max: SEG_CAP }).map((r: { id: string; segments: Seg[] }) => ({ ...r, priority: 0, round: ROUND }))
  plan.push({ title: t.title, book_id: t.row.book_id, left: segs.length, requests: reqs })
}
plan.sort((a, b) => a.left - b.left || a.title.localeCompare(b.title))
const requests: { id: string; segments: Seg[] }[] = []
const books: string[] = []
for (const p of plan) {
  if (requests.length + p.requests.length > MAX_REQUESTS) continue // 책 하나를 반만 넣지 않는다
  requests.push(...p.requests)
  books.push(`${p.title} · 남은 ${p.left}문장 · 요청 ${p.requests.length}`)
}

// ③ 같은 조각이 대기 중인 옛 항목 — 넣을 때 막는다(아니면 enqueue 가 새 요청을 건너뛴다)
// 조각 id(책·벌·문장)로 고른다 — 열쇠(글·목소리·말투·모델)는 다른 책의 같은 문장(「I see a cat.」)과 같을 수 있다.
const segIds = new Set(requests.flatMap((r) => r.segments.map((s) => s.id)))
const supersede = runnerQ.items.filter((i) => i.state === 'queued' && i.segments.some((s) => segIds.has(s.id)))
const partial = supersede.filter((i) => i.segments.some((s) => !segIds.has(s.id)))
// 막은 뒤에도 같은 열쇠가 다른 책 대기 항목에 살아 있으면 enqueue 가 그 조각을 뺀다(그 항목이 통과하면 장부 열쇠로 함께 채워진다) — 알린다.
const blockIds = new Set(supersede.map((i) => i.id))
const liveKeys = new Map(runnerQ.items.filter((i) => i.state === 'queued' && !blockIds.has(i.id)).flatMap((i) => i.segments.map((s) => [s.key, i.id] as const)))
const sharedKey = requests.flatMap((r) => r.segments.filter((s) => s.key && liveKeys.has(s.key)).map((s) => `${s.id} ← ${liveKeys.get(s.key)}`))
// 그 열쇠를 가진 다른 책 대기 항목에서는 그 열쇠 조각만 뺀다(새 요청이 먼저 만들고, 장부 열쇠로 그 책도 함께 채워진다).
const trimKeys = new Set(requests.flatMap((r) => r.segments.map((s) => s.key)).filter((k): k is string => !!k && liveKeys.has(k)))
const trims = runnerQ.items.filter((i) => i.state === 'queued' && !blockIds.has(i.id) && i.segments.some((s) => s.key && trimKeys.has(s.key)))
  .map((i) => ({ id: i.id, drop: i.segments.filter((s) => s.key && trimKeys.has(s.key)).map((s) => s.id) }))
const ids = requests.map((r) => r.id)
const sha = scopeSha([...ids.map((x) => `new:${x}`), ...supersede.map((i) => `block:${i.id}`), ...trims.flatMap((t) => t.drop.map((d) => `trim:${t.id}:${d}`))])
const summary = {
  band: '가', candidates: targets.length, planned_books: books.length, requests: requests.length, segments: requests.reduce((a, r) => a + r.segments.length, 0),
  max_segments_per_request: Math.max(0, ...requests.map((r) => r.segments.length)), books, not_planned: plan.filter((p) => !books.some((b) => b.startsWith(`${p.title} ·`))).map((p) => `${p.title} · 남은 ${p.left}`),
  skipped, supersede: supersede.map((i) => `${i.id}(${i.lane}/${i.segments.length}조각)`), supersede_partial: partial.map((i) => i.id), shared_key_elsewhere: sharedKey, trim: trims.map((t) => `${t.id}: ${t.drop.length}조각 뺌`), plan_sha: sha,
}
console.log(JSON.stringify(summary, null, 1))
if (val('out')) fs.writeFileSync(val('out')!, JSON.stringify({ ...summary, request_ids: ids, request_segments: requests.map((r) => ({ id: r.id, segments: r.segments.map((s) => s.id) })) }, null, 1) + '\n')

if (args.includes('--enqueue')) {
  if (val('confirm-sha') !== sha) { console.error(`계획 sha 가 다르다: 지금 ${sha}`); process.exit(2) }
  if (partial.length) { console.error(`일부만 겹치는 옛 항목이 있어 넣지 않는다: ${partial.map((i) => i.id).join(',')}`); process.exit(2) }
  const lock = acquireLock({ file: path.join(QDIR, '.run.lock') })
  if (!lock.ok) { console.error(`대기열 잠금 중(실행자 실행 중일 수 있음): ${JSON.stringify(lock.holder)}`); process.exit(3) }
  try {
    const qf = path.join(QDIR, 'queue.json')
    const q = readJsonFile(qf, null)
    if (!q?.items) throw new Error('대기열 파일 없음')
    const at = new Date().toISOString()
    const block = new Set(supersede.map((i) => i.id))
    let blocked = 0
    for (const it of q.items) if (block.has(it.id) && it.state === 'queued') { it.state = 'blocked'; it.blocked = `superseded:${ROUND}`; it.history = [...(it.history ?? []), { at, event: 'superseded', by: ROUND }]; blocked++ }
    let trimmed = 0
    for (const t of trims) {
      const it = q.items.find((x: Item) => x.id === t.id)
      if (!it || it.state !== 'queued') continue
      const keep = it.segments.filter((s: Seg) => !t.drop.includes(s.id))
      it.seconds = Math.round(it.seconds * keep.length / it.segments.length * 10) / 10
      it.segments = keep.map((s: Seg, j: number) => ({ ...s, n: j + 1 }))
      it.history = [...(it.history ?? []), { at, event: 'trimmed', by: ROUND, drop: t.drop }]
      if (!keep.length) { it.state = 'blocked'; it.blocked = `superseded:${ROUND}` }
      trimmed += t.drop.length
    }
    const res = enqueue(q, requests, at)
    const mine = new Set(ids)
    let approved = 0
    for (const it of q.items) if (mine.has(it.id) && it.state === 'queued' && it.approved !== true) { it.approved = true; approved++ }
    q.approvals = [...(q.approvals ?? []), { sha, requests: ids.length, at, by: val('by') ?? 'user-chat', scope: '구간 가 또렷한 벌 고침 몫 20 (열리는 책 7차)' }]
    writeJsonFile(qf, q)
    console.log(JSON.stringify({ ...res, blocked, trimmed, approved }))
  } finally { lock.release() }
}

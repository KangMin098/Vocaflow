// scripts/play/open-books/voice-scope-r6.mts
// 열리는 책 6차 §4 — 섬 1 다음 음성 범위를 한 건으로 고정한다(준비만 · TTS 호출 없음 · 대기열 쓰기는 --enqueue 일 때만).
//   ① 이끎 책 영어 클립(book-guide-lines.json 영어 model 줄 중 실행자 색인·파일에 없는 것)
//   ② 영어 한마디 cue/<id>(guide-cues.json — 앱 GUIDE_CUES · 앱의 무음 시작을 메움)
//   ③ 구간 나 또렷한 벌 일부만 찬 책의 남은 문장(꾸러미 narration_v2.direction 을 연출표로 내보냄 → na-partial-directions.json)
// 실행자 대기열에 이미 대기·완료인 조각과 실행자 장부(통과 클립)는 빼고 센다 — 같은 조각을 두 번 보내지 않는다.
// 승인 요청은 섬 1 낭독이 끝난 날에(6차 지시). 실행(apps/web):
//   node --env-file=<.env.local> --tls-max-v1.2 <tsx> --conditions=react-server --tsconfig tsconfig.json ../../scripts/play/open-books/voice-scope-r6.mts [--runner D:/workspace/Vocaflow-main-serving]
//   … --enqueue --confirm-sha <sha> --by <누가>   sha 가 같을 때만 실행자 대기열 잠금을 잡고 넣고 그 항목만 approved
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
import { loadConfig } from '../../kids/voice/queue/config.mjs'
import { buildScope, scopeSha } from '../../kids/voice/queue/cli.mjs'
import { assemble, dedupe, totals } from '../../kids/voice/queue/assemble.mjs'
import { guideTargets, textCheck } from '../../kids/voice/queue/targets.mjs'
import { enqueue, readJsonFile, writeJsonFile } from '../../kids/voice/queue/queue.mjs'
import { acquireLock } from '../../kids/voice/queue/lock.mjs'
import { loadStockBooks } from '../../../apps/web/src/lib/play-factory/band-stock-server'
import { groupsOf } from '../../../apps/web/src/lib/play-factory/band-stock'

const { createClient } = createRequire(path.resolve('package.json'))('@supabase/supabase-js')
const args = process.argv.slice(2)
const val = (n: string) => { const i = args.indexOf(`--${n}`); return i >= 0 ? args[i + 1] : null }
const RUNNER = val('runner') ?? 'D:/workspace/Vocaflow-main-serving'
const QDIR = path.join(RUNNER, 'scripts/kids/voice/queue')
const ROOT = path.resolve('../..')
const ROUND = 'play-open-books-r6'
const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? ''
if (!url.includes('jajenrevcbmrpaliomxv')) throw new Error('개발 DB 가 아니다')
const db = createClient(url, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })

const { cfg, cast } = loadConfig()
const ledger = readJsonFile(path.join(QDIR, 'ledger.json'), { clips: {} })
const index = readJsonFile(path.join(RUNNER, 'apps/web/src/lib/play-content/voice-g1.json'), {})
const runnerQ = readJsonFile(path.join(QDIR, 'queue.json'), { items: [] }) as { items: { state: string; segments?: { id: string }[] }[] }
// 실행자 대기열에서 이미 대기·완료·쪼갬인 조각(실패 기록 'fix' 상태는 다시 보낼 대상이라 빼지 않는다)
const inQueue = new Set(runnerQ.items.filter((i) => ['queued', 'done', 'split'].includes(i.state)).flatMap((i) => (i.segments ?? []).map((s) => s.id)))
const exists = (p: string) => fs.existsSync(path.join(RUNNER, 'apps/web/public', p))

// ③ 구간 나 일부 찬 책 — 꾸러미 연출표를 그대로 연출표 파일로
const stock = (await loadStockBooks(db)).filter((b) => groupsOf(b).includes('나') && b.narration && b.narration.clearDone > 0 && b.narration.clearDone < b.narration.sentences)
const dirs: Record<string, unknown>[] = []
for (const b of stock) {
  const { data, error } = await db.from('play_book_bundles').select('elements').eq('book_id', b.bookId).is('edition_id', null).order('revision', { ascending: false }).limit(1)
  if (error || !data?.length) throw new Error(`꾸러미 없음 ${b.title}`)
  const d = (data[0].elements as { narration_v2?: { direction?: Record<string, unknown> } }).narration_v2?.direction
  if (!d || d.schema !== 'vocaflow/play-narration@2' || !Array.isArray(d.sentences)) throw new Error(`연출표 모양이 아님 ${b.title}`)
  dirs.push({ ...d, book_id: b.bookId, title: b.title })
}
writeJsonFile(path.join(ROOT, 'scripts/kids/voice/na-partial-directions.json'), { source: 'play_book_bundles narration_v2.direction · 구간 나 또렷한 벌 일부만 찬 책(열리는 책 6차 §4)', directions: dirs })
const base = { cfg, cast, ledger, guideLines: { clips: [] }, index, sets: ['clear'] }
const narr = buildScope({ ...base, directions: dirs, include: { narration: true, number: false, guide: false, check: false } })

// ① 이끎 영어 · ② 영어 한마디
const lines = readJsonFile(path.join(ROOT, 'scripts/kids/voice/book-guide-lines.json'), { clips: [] })
const guideSegs = guideTargets(cast, { model: cfg.model, lines, index, exists })
const cues = (readJsonFile(path.join(ROOT, 'scripts/kids/voice/guide-cues.json'), { cues: [] }) as { cues: { id: string; en: string }[] }).cues
const role = cast.roles.model
const cueSegs = cues.filter((c) => { const u = (index.guide ?? {})[`cue/${c.id}`]; return !u || !exists(u) })
  .map((c, i) => ({ id: `cue/${c.id}`, out: `/kids/media/${cast.revision}/cue/${c.id}.wav`, group: 'guide', kind: 'guide_cue', lane: 'production', priority: 1, lang: 'en', text: c.en, voice: role.voice, style: role.style, model: cfg.model, order: i }))

const rejected = [...narr.rejected]
const ok = []
for (const s of [...guideSegs, ...cueSegs]) { const why = textCheck(s, { sayAs: [] }); if (why.length) rejected.push({ id: s.id, why }); else ok.push(s) }
const { fresh, reused } = dedupe(ok, ledger.clips)
const narrFresh = narr.fresh.filter((s: { id: string }) => !inQueue.has(s.id))
const extraFresh = fresh.filter((s: { id: string }) => !inQueue.has(s.id))
const requests = [...assemble(narrFresh, cfg), ...assemble(extraFresh, cfg)].map((r) => ({ ...r, priority: 0, round: ROUND }))
const ids = requests.map((r) => r.id)
const sha = scopeSha(ids)
const part = (pred: (r: { group?: string; book_id?: string; segments: { id: string }[] }) => boolean) => totals(requests.filter(pred), cfg)
const segIn = (r: { segments: { id: string }[] }, p: string) => r.segments.some((s) => s.id.startsWith(p))
console.log(JSON.stringify({
  na_books: dirs.length, na_sentences_left: narr.fresh.length, na_in_runner_queue: narr.fresh.length - narrFresh.length,
  narration_na: part((r) => !!r.book_id), guide_en: part((r) => segIn(r, 'guide/')), cues: part((r) => segIn(r, 'cue/')),
  guide_clips: { all: guideSegs.length, in_runner_queue: guideSegs.filter((s: { id: string }) => inQueue.has(s.id)).length },
  cue_clips: { all: cues.length, missing: cueSegs.length, in_runner_queue: cueSegs.filter((s) => inQueue.has(s.id)).length },
  all: totals(requests, cfg), reused_from_ledger: narr.reused.length + reused.length, rejected: rejected.map((x) => `${x.id}: ${x.why.join(',')}`), scope_sha: sha,
}, null, 1))

if (args.includes('--enqueue')) {
  if (val('confirm-sha') !== sha) { console.error(`범위 sha 가 다르다: 지금 ${sha}`); process.exit(2) }
  if (rejected.length) { console.error('글 검사 걸림이 있어 넣지 않는다'); process.exit(2) }
  const lock = acquireLock({ file: path.join(QDIR, '.run.lock') })
  if (!lock.ok) { console.error(`대기열 잠금 중(실행자 실행 중일 수 있음): ${JSON.stringify(lock.holder)}`); process.exit(3) }
  try {
    const qf = path.join(QDIR, 'queue.json')
    const q = readJsonFile(qf, null)
    if (!q?.items) throw new Error('대기열 파일 없음')
    const at = new Date().toISOString()
    const res = enqueue(q, requests, at)
    const mine = new Set(ids)
    let approved = 0
    for (const it of q.items) if (mine.has(it.id) && it.state === 'queued' && it.approved !== true) { it.approved = true; approved++ }
    q.approvals = [...(q.approvals ?? []), { sha, requests: ids.length, at, by: val('by') ?? 'user-chat', scope: '이끎 영어 + 영어 한마디 + 구간 나 일부 찬 책 또렷한 벌 (열리는 책 6차)' }]
    writeJsonFile(qf, q)
    console.log(JSON.stringify({ ...res, approved }))
  } finally { lock.release() }
}

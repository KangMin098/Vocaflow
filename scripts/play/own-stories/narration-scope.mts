// scripts/play/own-stories/narration-scope.mts
// 승인 다(2026-12-22 사용자 승인) — 섬 1 세 권의 남은 문장 + 자체 이야기 30편의 「또렷한 벌(clear)」 낭독 범위를 고정하고,
// 사용자가 건 실행자의 대기열(queue.json)에 맨 앞(priority 0)으로 넣는다. TTS 호출 없음 — 보내기는 그 실행자(run)만 한다.
//   범위 sha = cli.mjs plan 과 같은 scopeSha(요청 id 목록). Can We Count Our Cats? 는 요청 하나에 문장 하나(3차 다).
//   자체 이야기 연출표는 draftDirection(섬 1)로 만들어 scripts/kids/voice/own-story-directions.json 에 쓴다(입력이 같으면 같은 출력).
// 실행(apps/web):
//   node <tsx> --tsconfig tsconfig.json ../../scripts/play/own-stories/narration-scope.mts --queue-dir <실행자 queue 폴더>            계획·sha 만(쓰기는 연출표 파일뿐)
//   … --enqueue --confirm-sha <sha> --by <누가>   sha 가 같을 때만 대기열 잠금(.run.lock)을 잡고 넣고 그 항목만 approved=true · q.approvals 에 한 줄
// 재실행 안전: 같은 요청 id·같은 열쇠는 enqueue 가 건너뛴다.
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
import { draftDirection } from '../../../apps/web/src/lib/play-content/narration'
import { loadConfig } from '../../kids/voice/queue/config.mjs'
import { buildScope, scopeSha } from '../../kids/voice/queue/cli.mjs'
import { totals } from '../../kids/voice/queue/assemble.mjs'
import { enqueue, readJsonFile, writeJsonFile } from '../../kids/voice/queue/queue.mjs'
import { acquireLock } from '../../kids/voice/queue/lock.mjs'

const { createClient } = createRequire(path.resolve('package.json'))('@supabase/supabase-js')
const args = process.argv.slice(2)
const val = (n: string) => { const i = args.indexOf(`--${n}`); return i >= 0 ? args[i + 1] : null }
const queueDir = val('queue-dir')
if (!queueDir) throw new Error('--queue-dir <실행자 queue 폴더> 필요')
const ROOT = path.resolve('../..')
const ISLAND1_BOOKS = { legs: 'd2955483-4c51-4176-89bd-f1f1feaae2d8', howMany: '5a487be3-9e43-4535-9898-d63e8ad68a01', cats: '9cd66f38-bb3b-4020-b298-19995ceffb0d' }
const OWN_FILE = path.join(ROOT, 'scripts/kids/voice/own-story-directions.json')

const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })
const { data, error } = await db.from('library_books').select('id,title,illustrations').eq('source', 'manual').like('source_id', 'own-island1-%').order('source_id')
if (error || !data) throw new Error(`자체 이야기 조회 실패: ${error?.message}`)
if (data.length !== 30) throw new Error(`자체 이야기 행이 30 이 아니다: ${data.length}`)
type Ill = { idx: number; alt?: string }
const own = data.map((b: { id: string; title: string; illustrations: Ill[] }) => {
  const pages = [...b.illustrations].sort((a, c) => a.idx - c.idx).map((i) => (i.alt ?? '').trim()).filter(Boolean)
  return { ...draftDirection({ id: b.id, title: b.title, pages, island: 1 }), island: 1, own_story: true }
})
writeJsonFile(OWN_FILE, { source: 'library_books manual own-island1-* (열리는 책 3·4차)', directions: own })

const { cfg, cast } = loadConfig()
const ledger = readJsonFile(path.join(queueDir, 'ledger.json'), { clips: {} })
const pilot = JSON.parse(fs.readFileSync(path.join(ROOT, 'apps/web/src/lib/play-content/narration-directions.json'), 'utf8')).directions
const base = { cast, ledger, guideLines: { clips: [] }, index: {}, sets: ['clear'], include: { narration: true, number: false, guide: false, check: false } }
const parts = [
  buildScope({ ...base, cfg, directions: pilot, bookIds: [ISLAND1_BOOKS.legs, ISLAND1_BOOKS.howMany] }),
  buildScope({ ...base, cfg: { ...cfg, sentences_per_request_max: 1 }, directions: pilot, bookIds: [ISLAND1_BOOKS.cats] }),
  buildScope({ ...base, cfg, directions: own }),
]
const rejected = parts.flatMap((p) => p.rejected)
const requests = parts.flatMap((p) => p.requests).map((r) => ({ ...r, priority: 0, round: 'play-open-books-r4' }))
const ids = requests.map((r) => r.id)
const sha = scopeSha(ids)
const per = (pred: (r: { book_id?: string }) => boolean) => totals(requests.filter(pred), cfg)
console.log(JSON.stringify({
  island1_three: per((r) => Object.values(ISLAND1_BOOKS).includes(r.book_id ?? '')),
  own_stories: per((r) => !Object.values(ISLAND1_BOOKS).includes(r.book_id ?? '')),
  all: totals(requests, cfg), reused_from_ledger: parts.reduce((a, p) => a + p.reused.length, 0),
  rejected: rejected.map((x) => `${x.id}: ${x.why.join(',')}`), scope_sha: sha,
}, null, 1))

if (args.includes('--enqueue')) {
  if (val('confirm-sha') !== sha) { console.error(`범위 sha 가 다르다: 지금 ${sha}`); process.exit(2) }
  if (rejected.length) { console.error('글 검사 걸림이 있어 넣지 않는다'); process.exit(2) }
  const lock = acquireLock({ file: path.join(queueDir, '.run.lock') })
  if (!lock.ok) { console.error(`대기열 잠금 중(실행자 실행 중일 수 있음): ${JSON.stringify(lock.holder)}`); process.exit(3) }
  try {
    const qf = path.join(queueDir, 'queue.json')
    const q = readJsonFile(qf, null)
    if (!q?.items) throw new Error('대기열 파일 없음')
    const at = new Date().toISOString()
    const res = enqueue(q, requests, at)
    const mine = new Set(ids)
    let approved = 0
    for (const it of q.items) if (mine.has(it.id) && it.state === 'queued' && it.approved !== true) { it.approved = true; approved++ }
    q.approvals = [...(q.approvals ?? []), { sha, requests: ids.length, at, by: val('by') ?? 'user-chat', scope: '섬 1 세 권 남은 문장 + 자체 이야기 30편 clear (승인 다 · 열리는 책 4차)' }]
    writeJsonFile(qf, q)
    console.log(JSON.stringify({ ...res, approved }))
  } finally { lock.release() }
}

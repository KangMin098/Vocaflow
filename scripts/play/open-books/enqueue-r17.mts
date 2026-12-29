// scripts/play/open-books/enqueue-r17.mts
// 열리는 책 17차 — 16차 계획 「낭독 더 만들 80권」(사용자 승인 · 책 목록 sha b2956cc1… · 범위 sha d5826681…)을 실행자 대기열에 넣는다.
//   ① 연출표: 80권 모두 연출표 파일이 없어 16차 계획과 같은 임시 연출표(꾸러미 최신 개정 page_words → draftDirection)를 만들고,
//      범위 sha(또렷한 벌 대상 `bookId\t문장id\t글` 정렬 · \n · sha256)가 승인 sha 와 같아야 다음으로 간다.
//      연출표 파일 = main scripts/kids/voice/narration80-directions.json(올리기 publishDirections 가 읽는다 — cli.mjs 목록에 더함).
//   ② 요청: buildScope(또렷한 벌만 · 장부 dedupe) → enqueue → 이번 요청 id 만 approved(승인 기록 approvals 에 범위 sha).
//   ③ 차례: book-order.json ranks 에 80권 — 섬 2·3 자체 이야기 57편(2501~2630) 바로 뒤 · 책 없는 조각(3000) 앞.
//      구간 다 35권 = 2701~2735(16차 고른 차례) → 라 섬6 45권 = 2801~2845. 다른 책 차례·열쇠는 그대로.
// 기본은 계획만(쓰기 0). 쓰기: --commit --backup-dir <폴더> — 대기열 잠금 안에서 queue.json·book-order.json·연출표 파일을 쓴다(앞 모습 백업).
// 실행(apps/web): node --env-file=<.env.local> --tls-max-v1.2 <tsx> --tsconfig tsconfig.json ../../scripts/play/open-books/enqueue-r17.mts [--commit --backup-dir <dir>] [--now <ISO>]
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { draftDirection } from '../../../../Vocaflow-main-serving/apps/web/src/lib/play-content/narration'
import { buildScope } from '../../../../Vocaflow-main-serving/scripts/kids/voice/queue/cli.mjs'
import { loadConfig } from '../../../../Vocaflow-main-serving/scripts/kids/voice/queue/config.mjs'
import { narrationTargets } from '../../../../Vocaflow-main-serving/scripts/kids/voice/queue/targets.mjs'

const APPROVED_BOOKS_SHA = 'b2956cc182dc9ccc3126e4709c97d5373b8ca01a056d91ec201f8c77202d1517'
const APPROVED_RANGE_SHA = 'd5826681066fa6d76e1dc71488055f6bea67e03cb3ed0ad1109da1ae5592b63f'
const RANK_BASE: Record<string, number> = { da: 2700, ra_island: 2800 }

const args = process.argv.slice(2)
const val = (n: string) => { const i = args.indexOf(`--${n}`); return i >= 0 ? args[i + 1] : null }
const HERE = path.dirname(fileURLToPath(import.meta.url))
const QDIR = path.resolve(HERE, '../../../../Vocaflow-main-serving/scripts/kids/voice/queue')
const VOICE_DIR = path.resolve(QDIR, '..')
const DIR_FILE = path.join(VOICE_DIR, 'narration80-directions.json')
const sha = (s: string | Buffer) => crypto.createHash('sha256').update(s).digest('hex')
const readJ = (f: string) => JSON.parse(fs.readFileSync(f, 'utf8'))

const booksRaw = fs.readFileSync(path.join(HERE, 'reviews/r16/narration-80-books.txt'))
if (sha(booksRaw) !== APPROVED_BOOKS_SHA) throw new Error(`책 목록 sha 가 승인과 다르다: ${sha(booksRaw)}`)
const bookIds = booksRaw.toString('utf8').split('\n').filter(Boolean)
const plan16 = readJ(path.join(HERE, 'reviews/r16/narration-80.json')) as { rows: { order: number; band: string; bookId: string; title: string }[] }
const rowOf = new Map(plan16.rows.map((r) => [r.bookId, r]))
if (bookIds.length !== 80 || bookIds.some((id) => !rowOf.has(id))) throw new Error('책 목록과 16차 계획 행이 맞지 않는다')

const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? ''
if (!url.includes('jajenrevcbmrpaliomxv')) throw new Error('개발 DB 가 아니다')
const { createClient } = createRequire(path.resolve('package.json'))('@supabase/supabase-js')
const db = createClient(url, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })

// ① 연출표 — 16차와 같은 입력(꾸러미 최신 개정 page_words · 판 없는 꾸러미 · 제목 ★ 표시 없음)
const { data: rows, error } = await db.from('play_book_bundles').select('book_id,revision,elements').is('edition_id', null).in('book_id', bookIds).order('book_id').order('revision', { ascending: false })
if (error) throw new Error(error.message)
const latest = new Map<string, { elements: Record<string, unknown> }>()
for (const r of rows ?? []) if (!latest.has(r.book_id)) latest.set(r.book_id, r)
const { data: metas, error: e2 } = await db.from('library_books').select('id,title').in('id', bookIds)
if (e2) throw new Error(e2.message)
const titleOf = new Map((metas ?? []).map((m: { id: string; title: string }) => [m.id, m.title]))
const directions = bookIds.map((id) => {
  const e = latest.get(id)?.elements
  if (!e) throw new Error(`꾸러미 없음 ${id}`)
  const pw = ((e.page_words as { page: number; text: string }[] | undefined) ?? []).filter((p) => p.text?.trim()).sort((x, y) => x.page - y.page)
  if (!pw.length) throw new Error(`쪽 글 없음 ${id}`)
  return draftDirection({ id, title: titleOf.get(id) ?? id, pages: pw.map((p) => p.text), island: null }) as unknown as { book_id: string; sentences: { id: string }[] }
})
const { cast, cfg } = loadConfig()
const clearLines = (narrationTargets(directions, { model: cfg.model, perSegmentStyle: cfg.per_segment_style }) as { set: string; book_id: string; sentence: string; text: string }[])
  .filter((s) => s.set === 'clear').map((s) => `${s.book_id}\t${s.sentence}\t${s.text}`).sort()
const rangeSha = sha(clearLines.join('\n'))
if (rangeSha !== APPROVED_RANGE_SHA) throw new Error(`범위 sha 가 승인과 다르다(꾸러미 쪽 글이 바뀌었을 수 있음): ${rangeSha}`)

// ② 요청
const ledger = readJ(path.join(QDIR, 'ledger.json'))
const scope = buildScope({ cfg, cast, directions, guideLines: { clips: [] }, index: {}, ledger, bookIds, sets: ['clear'], include: { narration: true } }) as { rejected: unknown[]; requests: { id: string; seconds: number }[] }
if (scope.rejected.length) throw new Error(`글 검사 걸림 ${scope.rejected.length}`)
const reqIds = scope.requests.map((r) => r.id).sort()
const scopeIdsSha = sha(reqIds.join('\n'))

// ③ 차례
const orderFile = path.join(QDIR, 'book-order.json')
const orderRaw = fs.readFileSync(orderFile, 'utf8')
const order = JSON.parse(orderRaw)
const { sha: curSha, ...curBody } = order
if (sha(JSON.stringify(curBody)) !== curSha) throw new Error('지금 차례 파일 sha 가 본문과 다르다')
const ranks = { ...curBody.ranks } as Record<string, number>
const isl23 = Object.values(ranks).filter((r) => r > 2500 && r < 2700)
const n: Record<string, number> = { da: 0, ra_island: 0 }
const ordered = [...plan16.rows].sort((a, b) => a.order - b.order)
for (const band of ['da', 'ra_island']) for (const r of ordered.filter((x) => x.band === band)) {
  if (ranks[r.bookId] != null) throw new Error(`이미 차례가 있다: ${r.title}`)
  ranks[r.bookId] = RANK_BASE[band] + ++n[band]
}
if (Math.max(...isl23) >= 2701) throw new Error('섬 2·3 차례가 2700 을 넘는다')
const body = { ...curBody, rule: `${curBody.rule}+narration80-r17`, ranks, groups: { ...(curBody.groups ?? {}), da80: RANK_BASE.da, ra80: RANK_BASE.ra_island } }
const newOrderSha = sha(JSON.stringify(body))

const summary = {
  books: bookIds.length, books_sha: APPROVED_BOOKS_SHA, range_sha: rangeSha, range_lines: clearLines.length,
  requests: reqIds.length, seconds: Math.round(scope.requests.reduce((a, r) => a + r.seconds, 0)), request_ids_sha: scopeIdsSha,
  order: { from_sha: curSha, to_sha: newOrderSha, da: `${RANK_BASE.da + 1}~${RANK_BASE.da + n.da}`, ra_island: `${RANK_BASE.ra_island + 1}~${RANK_BASE.ra_island + n.ra_island}`, isl23_max: Math.max(...isl23), nonbook_rank: body.nonbook_rank },
}
console.log(JSON.stringify(summary, null, 1))

if (args.includes('--commit')) {
  const backupDir = val('backup-dir')
  if (!backupDir) throw new Error('--backup-dir 필요')
  const at = val('now') ?? new Date().toISOString()
  const { acquireLock } = await import(pathToFileURL(path.join(QDIR, 'lock.mjs')).href)
  const { enqueue, readJsonFile, writeJsonFile } = await import(pathToFileURL(path.join(QDIR, 'queue.mjs')).href)
  const lock = acquireLock({ file: path.join(QDIR, '.run.lock') })
  if (!lock.ok) { console.error(`대기열 잠금 사용 중: ${JSON.stringify(lock.holder)}`); process.exit(3) }
  try {
    if (fs.readFileSync(orderFile, 'utf8') !== orderRaw) throw new Error('차례 파일이 계획 뒤 바뀌었다 — 다시 계획')
    fs.mkdirSync(backupDir, { recursive: true })
    const qf = path.join(QDIR, 'queue.json')
    fs.copyFileSync(qf, path.join(backupDir, 'queue.json'))
    fs.writeFileSync(path.join(backupDir, 'book-order.json'), orderRaw)
    if (fs.existsSync(DIR_FILE)) fs.copyFileSync(DIR_FILE, path.join(backupDir, 'narration80-directions.json'))
    const q = readJsonFile(qf, null)
    if (!q?.items) throw new Error('대기열 파일 없음')
    const res = enqueue(q, scope.requests, at)
    const mine = new Set(reqIds)
    let approved = 0
    for (const it of q.items) if (mine.has(it.id) && it.state === 'queued' && it.approved !== true) { it.approved = true; approved++ }
    q.approvals = [...(q.approvals ?? []), { sha: rangeSha, books_sha: APPROVED_BOOKS_SHA, request_ids_sha: scopeIdsSha, requests: reqIds.length, at, by: 'user-chat', scope: '열리는 책 17차 — 16차 낭독 80권(구간 다 35 · 라 섬6 45) 또렷한 벌' }]
    writeJsonFile(DIR_FILE, { source: '열리는 책 16차 낭독 80권 임시 연출표(꾸러미 page_words → draftDirection · 범위 sha ' + rangeSha + ')', directions })
    writeJsonFile(qf, q)
    writeJsonFile(orderFile, { ...body, sha: newOrderSha })
    console.log(JSON.stringify({ written: true, ...res, approved, backupDir }))
  } finally { lock.release() }
}

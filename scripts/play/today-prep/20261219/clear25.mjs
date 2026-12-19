// scripts/play/today-prep/20261219/clear25.mjs
//
// **2026-12-20 사용자 승인 묶음 — narration-plan.json next_paid_batch.at_observed_cap_46 의 또렷한(clear) 낭독.**
// 범위: at_production_budget.books 앞 26권(scope sha 1380cb69…) 중 지금 활성 선정표(play_slate_p500, excluded 없음)·
// 최신 원서 꾸러미 draft·연출표가 지금 쪽 글과 같은 책만. 질문 소리·story 낭독·다른 대기 요청은 넣지 않는다.
//   node scripts/play/today-prep/20261219/clear25.mjs prepare --directions <slate-directions-20261219c.json>   DB 읽기만 → clear25-directions.json
//   node scripts/play/today-prep/20261219/clear25.mjs enqueue      이 범위 clear 요청만 queue.json 에 넣고 그 항목만 approved(재실행 안전)
//   node scripts/play/today-prep/20261219/clear25.mjs isolate [--backup-dir <dir>]  저장소 밖 백업 뒤 이 범위 밖 queued 승인 항목을 잠시 approved=false
//   node scripts/play/today-prep/20261219/clear25.mjs restore      isolate 로 내린 항목만 approved=true 로 되돌림
//   node scripts/play/today-prep/20261219/clear25.mjs publish [--commit]   통과 낭독만 draft 꾸러미에 연결(쓰기는 --commit + VOICE_PUBLISH_APPROVED=1)
// TTS 호출은 하지 않는다(실제 생성은 queue/cli.mjs run 만).
import crypto from 'node:crypto'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { isDeepStrictEqual } from 'node:util'
import { createClient } from '@supabase/supabase-js'
import { buildScope, scopeSha, emptyLedger } from '../../../kids/voice/queue/cli.mjs'
import { loadConfig, ROOT } from '../../../kids/voice/queue/config.mjs'
import { totals } from '../../../kids/voice/queue/assemble.mjs'
import { LEDGER_FILE, QUEUE_FILE, emptyQueue, enqueue, readJsonFile, writeJsonFile } from '../../../kids/voice/queue/queue.mjs'
import { publish } from '../../../kids/voice/queue/publish.mjs'
import { draftDirection } from '../../../../apps/web/src/lib/play-content/narration.ts'
import { playLicenseOk } from '../../../../apps/web/src/lib/play-factory/play-license.ts'

const HERE = path.join(ROOT, 'scripts/play/today-prep/20261219')
const PLAN_FILE = path.join(HERE, 'narration-plan.json')
const DIR_OUT = path.join(HERE, 'clear25-directions.json')
const RUN_OUT = path.join(HERE, 'clear25-run.json')
const APPROVED_SCOPE_SHA = '1380cb6992a663a0a466fb6977d8ee566476c0b611f284feefb85423aa5d21e7'
const SETS = ['clear']

const args = process.argv.slice(2)
const cmd = args[0]
const arg = (n) => { const i = args.indexOf(`--${n}`); return i >= 0 ? args[i + 1] : undefined }
const sha256 = (b) => crypto.createHash('sha256').update(b).digest('hex')

function planScope() {
  const plan = JSON.parse(fs.readFileSync(PLAN_FILE, 'utf8'))
  const cap = plan.next_paid_batch.at_observed_cap_46
  if (cap.scope_sha !== APPROVED_SCOPE_SHA) throw Error(`승인 scope sha 와 파일 값이 다르다: ${cap.scope_sha}`)
  const ids = plan.next_paid_batch.at_production_budget.books.slice(0, cap.books).map((b) => b.id)
  if (ids.length !== 26) throw Error(`범위 책 수 ${ids.length} ≠ 26`)
  return { plan, cap, ids }
}

function db() {
  process.loadEnvFile(path.join(ROOT, 'apps/web/.env.local'))
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })
}

async function prepare() {
  const { plan, cap, ids } = planScope()
  const file = arg('directions')
  if (!file) throw Error('--directions 필요')
  const raw = fs.readFileSync(file)
  if (sha256(raw) !== plan.inputs.directions_sha256) throw Error('연출표 파일 sha 가 계획 입력과 다르다')
  const src = JSON.parse(raw.toString('utf8'))
  const dirs = ids.map((id) => src.directions.find((d) => d.book_id === id))
  if (dirs.some((d) => !d)) throw Error('연출표에 없는 범위 책')
  const { cfg, cast } = loadConfig()
  // 계획 당시와 같은 26권 범위인지 — 장부 없이 묶은 요청 id 의 sha 는 장부 변화와 무관하게 다시 셀 수 있다.
  const full = buildScope({ directions: dirs, cfg, cast, ledger: emptyLedger(), sets: SETS, include: { narration: true } })
  const { data, error } = await db().from('library_books')
    .select('id,title,illustrations,license,age_band,slate:curation_metadata->play_slate_p500,bundles:play_book_bundles(id,edition_id,revision,status,elements)')
    .in('id', ids)
  if (error || data.length !== ids.length) throw Error('선정표 조회 실패')
  const eligible = [], holds = []
  for (const d of dirs) {
    const b = data.find((x) => x.id === d.book_id)
    const row = b.bundles.filter((r) => !r.edition_id).sort((x, y) => y.revision - x.revision)[0]
    const pages = [...(b.illustrations ?? [])].sort((x, y) => x.idx - y.idx).map((p) => p.alt?.trim()).filter(Boolean)
    const { island, bundle_revision, ...source } = d
    const why = !b.slate ? 'no_slate' : 'excluded' in b.slate ? 'slate_excluded'
      : !row || row.status !== 'draft' ? `latest_bundle_${row?.status ?? 'none'}`
      : row.revision !== bundle_revision ? `bundle_revision_${bundle_revision}_to_${row.revision}`
      : row.elements.story?.source !== 'original' ? 'story_source'
      : b.age_band !== 'kids' || !playLicenseOk(b.license) ? 'rights_gate'
      : row.elements.level !== island ? 'island_changed'
      : row.elements.narration_v2 || row.elements.narration?.length ? 'existing_audio'
      : !isDeepStrictEqual(source, draftDirection({ id: b.id, title: b.title, pages, island })) ? 'direction_changed' : null
    if (why) holds.push({ id: d.book_id, title: d.title, why })
    else eligible.push(d)
  }
  const scope = buildScope({ directions: eligible, cfg, cast, ledger: emptyLedger(), sets: SETS, include: { narration: true } })
  if (scope.rejected.length) throw Error(`글 검사 걸림 ${scope.rejected.length}`)
  const out = {
    generated_at: new Date().toISOString(), generator: 'scripts/play/today-prep/20261219/clear25.mjs prepare',
    approval: { by: 'user-chat-20261220', plan_scope_sha: cap.scope_sha, plan_books: ids.length, sets: SETS, note: '12-19 한도 날 생산 몫 잔여 50 안 · 질문 소리·story 제외' },
    source: { file: path.basename(file), sha256: sha256(raw), full26_request_sha_no_ledger: scopeSha(full.requests.map((r) => r.id)) },
    holds, sha: scopeSha(scope.requests.map((r) => r.id)), directions: eligible,
  }
  writeJsonFile(DIR_OUT, out)
  console.log(JSON.stringify({ eligible: eligible.length, holds, requests_no_ledger: scope.requests.length }, null, 1))
}

function loadDirs() {
  const j = JSON.parse(fs.readFileSync(DIR_OUT, 'utf8'))
  if (j.approval.plan_scope_sha !== APPROVED_SCOPE_SHA) throw Error('연출표 묶음의 승인 sha 불일치')
  return j
}

function doEnqueue() {
  const { directions } = loadDirs()
  const { cfg, cast } = loadConfig()
  const ledger = readJsonFile(LEDGER_FILE, emptyLedger())
  const scope = buildScope({ directions, cfg, cast, ledger, sets: SETS, include: { narration: true } })
  if (scope.rejected.length) throw Error('글 검사 걸림')
  if (scope.requests.some((r) => r.lane !== 'production' || r.group !== 'narration' || r.set !== 'clear')) throw Error('범위 밖 요청')
  const q = readJsonFile(QUEUE_FILE, emptyQueue())
  const at = new Date().toISOString()
  const before = new Set(q.items.map((i) => i.id))
  const res = enqueue(q, scope.requests, at)
  const books = new Set(directions.map((d) => d.book_id))
  const mine = q.items.filter((i) => !before.has(i.id) || (scope.requests.some((r) => r.id === i.id)))
    .filter((i) => i.state === 'queued' && books.has(i.book_id) && i.set === 'clear' && i.lane === 'production')
  for (const it of mine) it.approved = true
  writeJsonFile(QUEUE_FILE, q)
  const t = totals(scope.requests, cfg)
  const run = readJsonFile(RUN_OUT, {})
  writeJsonFile(RUN_OUT, { ...run, enqueued_at: at, reused_segments: scope.reused.length, plan: t, request_ids: mine.map((i) => i.id).sort(), request_sha: scopeSha(mine.map((i) => i.id)) })
  console.log(`대기열 넣음 ${res.added} · 이미 있음 ${res.skipped} · 막힘 ${res.blocked} · 승인 표시 ${mine.length} · 다시 씀 조각 ${scope.reused.length} · 요청 ${t.requests} · ${t.minutes}분`)
}

function isolate() {
  const run = readJsonFile(RUN_OUT, null)
  if (!run?.request_ids?.length) throw Error('enqueue 먼저')
  const raw = fs.readFileSync(QUEUE_FILE)
  const backup = path.join(arg('backup-dir') ?? os.tmpdir(), `queue.backup-clear25-${Date.now()}.json`) // 저장소 밖
  fs.writeFileSync(backup, raw)
  const q = JSON.parse(raw.toString('utf8'))
  const mine = new Set(run.request_ids)
  const lowered = []
  for (const it of q.items) if (it.state === 'queued' && it.approved === true && !mine.has(it.id)) { it.approved = false; lowered.push(it.id) }
  writeJsonFile(QUEUE_FILE, q)
  writeJsonFile(RUN_OUT, { ...run, isolate: { backup: path.basename(backup), backup_sha256: sha256(raw), lowered } })
  console.log(`백업 ${path.basename(backup)} · 범위 밖 승인 항목 잠시 내림 ${lowered.length}`)
}

function restore() {
  const run = readJsonFile(RUN_OUT, null)
  const lowered = new Set(run?.isolate?.lowered ?? [])
  const q = readJsonFile(QUEUE_FILE, emptyQueue())
  let back = 0
  for (const it of q.items) if (lowered.has(it.id) && it.approved === false) { it.approved = true; back++ }
  writeJsonFile(QUEUE_FILE, q)
  writeJsonFile(RUN_OUT, { ...run, isolate: { ...run.isolate, restored: back, restored_at: new Date().toISOString() } })
  console.log(`원복 ${back}/${lowered.size}`)
}

async function doPublish() {
  const { directions } = loadDirs()
  process.loadEnvFile(path.join(ROOT, 'apps/web/.env.local'))
  const ledger = readJsonFile(LEDGER_FILE), queue = readJsonFile(QUEUE_FILE)
  const ids = directions.map((d) => d.book_id)
  const args0 = { ledger, queue, cfg: loadConfig().cfg, set: 'clear', directions, bookIds: ids }
  const quiet = { log: () => {} }
  const dry = await publish(args0, quiet)
  const changed = dry.plans.filter((p) => !p.skip && !p.unchanged)
  const rows = []
  for (const p of dry.plans) {
    if (p.skip) { console.log('건너뜀', p.book_id, p.skip); continue }
    const dir = directions.find((d) => d.book_id === p.book_id)
    if (p.revision !== dir.bundle_revision) throw Error(`꾸러미 개정 충돌 ${p.book_id}`)
    const pages = new Set(dir.sentences.map((s) => s.page)).size
    rows.push({ book_id: p.book_id, title: dir.title, bundle_id: p.bundle_id, revision: p.revision, pages_total: pages, pages_linked: p.diff.pages.length, clear_clips: p.diff.v2_after, sentences: dir.sentences.length, sha: p.sha, unchanged: p.unchanged })
    console.log(`${dir.title} r${p.revision}: 쪽 ${p.diff.pages.length}/${pages} · 문장 클립 ${p.diff.v2_before}→${p.diff.v2_after}/${dir.sentences.length}${p.unchanged ? ' (변화 없음)' : ''}`)
  }
  console.log(`빠진 쪽 ${dry.skipped.length} · 바뀔 꾸러미 ${changed.length}`)
  const run = readJsonFile(RUN_OUT, {})
  if (!args.includes('--commit') || !changed.length) { writeJsonFile(RUN_OUT, { ...run, publish_dry: { at: new Date().toISOString(), rows, skipped_pages: dry.skipped.length } }); return }
  const result = await publish({ ...args0, bookIds: changed.map((p) => p.book_id), commit: true }, quiet)
  if (result.written !== changed.length) throw Error(`저장 수 불일치 ${result.written}/${changed.length}`)
  const check = await createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })
    .from('play_book_bundles').select('id,status,elements_sha256').in('id', changed.map((p) => p.bundle_id))
  if (check.error || !changed.every((p) => check.data.some((b) => b.id === p.bundle_id && b.status === 'draft' && b.elements_sha256 === p.sha))) throw Error('저장 결과 불일치')
  writeJsonFile(RUN_OUT, { ...run, publish: { at: new Date().toISOString(), written: result.written, rows } })
  console.log('verified', result.written)
}

const run = { prepare, enqueue: doEnqueue, isolate, restore, publish: doPublish }[cmd]
if (!run) { console.error('prepare | enqueue | isolate | restore | publish'); process.exit(1) }
await run()

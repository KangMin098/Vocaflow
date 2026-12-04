// scripts/lcp/sourcing/request.mjs
//
// LCP 소싱 요청 CLI — 말로 주문한 요청(SourcingRequest)을 후보 → 선정 → LCP 대기열로.
// 런북: scripts/lcp/sourcing/RUNBOOK.md · 설계: docs/proposals/lcp-sourcing-request.md
//
// 실행(tsx — apps/web 의 TS fetcher 를 그대로 import):
//   pnpm dlx tsx scripts/lcp/sourcing/request.mjs plan --request <file|-> [--out <dir>] [--refresh]
//       S1–S4. DB 는 SELECT 만(기존 보유 대조), 외부는 GET 만. 작업 폴더에 request.json·candidates.json.
//       재실행 안전 — candidates.json 이 있으면 건너뛴다(--refresh 로 다시 수집).
//   pnpm dlx tsx scripts/lcp/sourcing/request.mjs commit --dir <dir> [--commit]
//       S6. selection.json 검증 → library_seed_catalog upsert → library_books queued 적재.
//       기본 dry-run. --commit 일 때만 쓴다. 같은 선정 재실행은 신규 0(멱등).
//   pnpm dlx tsx scripts/lcp/sourcing/request.mjs process --dir <dir>
//       queued 책을 로컬 dev 서버 /api/lcp/dev-process 로 처리(X-LCP-Token). 서버·토큰 없으면 안내만.
//   pnpm dlx tsx scripts/lcp/sourcing/request.mjs status --dir <dir>
//       넣은 책의 LCP 상태(published/ready/failed + 사유).
//
// 적재는 개발 DB 에서만 — admin_enqueue_book 은 auth.uid() 기반이라 service-role 로는 거부되므로
// /api/lcp/dev-enqueue-book 과 같은 service-role INSERT(멱등 dedup) 경로를 쓴다.

import fs from 'node:fs'
import path from 'node:path'

const envPath = path.resolve('apps/web/.env.local')
if (fs.existsSync(envPath)) {
  for (const line of fs.readFileSync(envPath, 'utf8').split('\n')) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/)
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '')
  }
}

const { createClient } = await import('@supabase/supabase-js')
const { FETCHERS } = await import('../../../apps/web/src/lib/library/seed-fetchers/index.ts')
const { upsertSeedRows } = await import('../../../apps/web/src/lib/library/seed-fetchers/upsert.ts')
const { normalizeSourcingRequest } = await import('../../../apps/web/src/lib/library/sourcing/request.ts')
const { runPlan } = await import('../../../apps/web/src/lib/library/sourcing/plan.ts')
const { workKey } = await import('../../../apps/web/src/lib/library/sourcing/work-key.ts')
const { validateSelection } = await import('../../../apps/web/src/lib/library/sourcing/selection.ts')

const DEV_PROJECT_REF = 'jajenrevcbmrpaliomxv'
const SOURCING_ROOT = path.resolve('scripts/lcp/sourcing/runs')

function arg(name) {
  const i = process.argv.indexOf(name)
  return i > 0 ? process.argv[i + 1] : undefined
}
const flag = (name) => process.argv.includes(name)
const readJson = (p) => JSON.parse(fs.readFileSync(p, 'utf8'))
const writeJson = (p, v) => fs.writeFileSync(p, JSON.stringify(v, null, 2) + '\n')

function db() {
  const url = process.env['NEXT_PUBLIC_SUPABASE_URL']
  const key = process.env['SUPABASE_SERVICE_ROLE_KEY']
  if (!url || !key) {
    console.error('NEXT_PUBLIC_SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY 가 apps/web/.env.local 에 없음')
    process.exit(1)
  }
  return { client: createClient(url, key, { auth: { persistSession: false } }), url }
}

function slugify(s) {
  return (
    s
      .normalize('NFKD')
      .replace(/[^\w가-힣 ]+/g, '')
      .trim()
      .replace(/\s+/g, '-')
      .slice(0, 24) || 'request'
  )
}

function stamp(d) {
  const p = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}`
}

/** 기존 보유 작품 키 — library_books 전 상태(archived 포함) + seed catalog 의 적재된 행 */
async function loadOwned(client) {
  const owned = new Map()
  for (let from = 0; ; from += 1000) {
    const { data, error } = await client
      .from('library_books')
      .select('title, author, status')
      .range(from, from + 999)
    if (error) throw new Error(`library_books 조회 실패: ${error.message}`)
    for (const b of data) owned.set(workKey(b.title, b.author), `library_books:${b.status}`)
    if (data.length < 1000) break
  }
  for (let from = 0; ; from += 1000) {
    const { data, error } = await client
      .from('library_seed_catalog')
      .select('title, author, source')
      .eq('imported_to_books', true)
      .range(from, from + 999)
    if (error) throw new Error(`library_seed_catalog 조회 실패: ${error.message}`)
    for (const b of data) {
      const k = workKey(b.title, b.author)
      if (!owned.has(k)) owned.set(k, `seed_catalog:${b.source}:imported`)
    }
    if (data.length < 1000) break
  }
  return owned
}

function short(w) {
  const r = w.rights
  return `${w.score.toFixed(3)}  pop=${w.pop == null ? '—' : w.pop.toFixed(2)} fit=${w.fit.toFixed(2)}  ${w.title} — ${w.author ?? '?'} (d.${w.author_death_year ?? '?'})  [${w.text_edition.source}/${w.text_edition.source_id}${w.audio_pair ? ' +audio' : ''}] KR:${r.kr} US:${r.us}${r.reasons.length ? ' · ' + r.reasons.join('; ') : ''}`
}

async function cmdPlan() {
  const reqArg = arg('--request')
  if (!reqArg) throw new Error('--request <file|-> 필요')
  const raw = reqArg === '-' ? fs.readFileSync(0, 'utf8') : fs.readFileSync(reqArg, 'utf8')
  const norm = normalizeSourcingRequest(JSON.parse(raw), Object.keys(FETCHERS))
  if (!norm.ok) {
    console.error('요청 명세 오류:\n  ' + norm.errors.join('\n  '))
    process.exit(2)
  }
  const req = norm.request
  const now = new Date()
  const dir = path.resolve(arg('--out') ?? path.join(SOURCING_ROOT, `${stamp(now)}-${slugify(req.genres.join('-') + '-' + req.audience)}`))
  fs.mkdirSync(dir, { recursive: true })

  console.log('── S0 요청 명세(해석 결과) ──')
  console.log(JSON.stringify(req, null, 2))

  const candPath = path.join(dir, 'candidates.json')
  if (fs.existsSync(candPath) && !flag('--refresh')) {
    console.log(`\n[skip] ${candPath} 이미 있음 — 재수집은 --refresh`)
    printPlan(readJson(candPath), dir)
    return
  }
  writeJson(path.join(dir, 'request.json'), req)

  const { client } = db()
  const owned = await loadOwned(client)
  console.log(`\n기존 보유 작품 키 ${owned.size}개 대조`)
  const result = await runPlan(req, { fetchers: FETCHERS, owned, now })
  writeJson(candPath, result)
  printPlan(result, dir)
}

function printPlan(result, dir) {
  console.log('\n── S1 소스 ──')
  for (const s of result.sources) console.log(`  ${s.status.padEnd(7)} ${s.source.padEnd(17)} ${s.fetched}건${s.reason ? ' · ' + s.reason : ''}`)
  console.log(`\n── S2 권리 탈락 ${result.rejected.total}건 ──`)
  for (const [k, n] of Object.entries(result.rejected.by_reason).sort((a, b) => b[1] - a[1])) console.log(`  ${n}  ${k}`)
  console.log(`\n── S3 이미 보유 ${result.already_owned.length}작품 · 보류(hold) ${result.held.length}작품 · 통과 ${result.ranked.length}작품`)
  const n = result.request.count * 3
  console.log(`\n── S4 상위 ${n} (S5 에이전트 선정 대상) ──`)
  result.ranked.slice(0, n).forEach((w, i) => console.log(`  ${String(i + 1).padStart(2)}. ${short(w)}`))
  if (result.held.length) {
    // 통과가 모자라면 보류 후보까지 합쳐 상위 n 을 채운다 — 사망연도 확인(S5) 뒤에만 선정 가능
    const m = Math.max(5, n - Math.min(n, result.ranked.length))
    console.log(`\n── 보류 상위 ${m} (사망연도·번역자 확인 후 선정 가능) ──`)
    result.held.slice(0, m).forEach((w) => console.log(`   · ${short(w)}  key=${w.key}`))
  }
  console.log(`\n작업 폴더: ${dir}\n다음: selection.json 작성(RUNBOOK §S5) → commit --dir "${dir}"`)
}

async function cmdCommit() {
  const dir = path.resolve(arg('--dir') ?? '')
  const doCommit = flag('--commit')
  const cand = readJson(path.join(dir, 'candidates.json'))
  const sel = readJson(path.join(dir, 'selection.json'))
  const v = validateSelection(sel, cand, new Date())
  if (!v.ok) {
    console.error('selection.json 검증 실패:\n  ' + v.errors.join('\n  '))
    process.exit(2)
  }
  if (cand.request.after === 'candidates_only') {
    console.log('after=candidates_only — 적재하지 않음')
    return
  }
  const { client, url } = db()
  if (!url.includes(DEV_PROJECT_REF)) {
    console.error(`개발 DB(${DEV_PROJECT_REF})가 아니면 적재하지 않는다 — 운영은 관리자 화면의 admin_enqueue_book 경로`)
    process.exit(3)
  }
  console.log(doCommit ? '[COMMIT]' : '[DRY-RUN] --commit 을 줘야 쓴다')

  const out = { committed_at: doCommit ? new Date().toISOString() : null, seed: [], books: [] }
  // S6a — seed catalog
  const bySource = new Map()
  for (const p of v.picks) bySource.set(p.work.text_edition.source, [...(bySource.get(p.work.text_edition.source) ?? []), p.work.seed_row])
  for (const [source, rows] of bySource) {
    const r = await upsertSeedRows(client, source, rows, { dryRun: !doCommit })
    out.seed.push({ source, ...r })
    console.log(`  seed ${source}: 신규 ${r.inserted} · 기존 ${r.skipped}`)
  }
  if (cand.request.after === 'seed') {
    if (doCommit) writeJson(path.join(dir, 'commit.json'), out)
    return
  }

  // S6b — library_books queued (admin_enqueue_book 과 같은 멱등 dedup)
  let created = 0
  for (const p of v.picks) {
    const e = p.work.text_edition
    const { data: existing, error: exErr } = await client
      .from('library_books')
      .select('id, status')
      .eq('source', e.source)
      .eq('source_id', e.source_id)
      .maybeSingle()
    if (exErr) throw new Error(exErr.message)
    let bookId = existing?.id ?? null
    let state = existing ? `기존(${existing.status})` : '신규'
    if (!existing && doCommit) {
      const { data, error } = await client
        .from('library_books')
        .insert({
          source: e.source,
          source_id: e.source_id,
          title: e.title,
          author: e.author,
          author_birth_year: p.work.author_birth_year,
          author_death_year: p.selection.rights_basis.author_death_year,
          license: p.work.license,
          status: 'queued',
        })
        .select('id')
        .single()
      if (error) throw new Error(`library_books insert 실패(${e.title}): ${error.message}`)
      bookId = data.id
      created += 1
      const { error: linkErr } = await client
        .from('library_seed_catalog')
        .update({ imported_to_books: true, imported_book_id: bookId })
        .eq('source', e.source)
        .eq('source_id', e.source_id)
      if (linkErr) console.warn(`  seed 연결 실패(${e.title}): ${linkErr.message}`)
    } else if (!existing) created += 1
    out.books.push({ key: p.work.key, title: e.title, source: e.source, source_id: e.source_id, book_id: bookId, state })
    console.log(`  book ${state.padEnd(10)} ${e.source}/${e.source_id}  ${e.title}${bookId ? ' → ' + bookId : ''}`)
  }
  console.log(`\n신규 적재 ${created}권${doCommit ? '' : ' (dry-run 예정)'}`)
  if (doCommit) writeJson(path.join(dir, 'commit.json'), out)
}

async function cmdProcess() {
  const dir = path.resolve(arg('--dir') ?? '')
  const commit = readJson(path.join(dir, 'commit.json'))
  const base = process.env['LCP_DEV_BASE_URL'] ?? 'http://localhost:3000'
  const token = process.env['LCP_INTERNAL_TOKEN']
  if (!token) {
    console.log('LCP_INTERNAL_TOKEN 없음 — 관리자 /admin/curation 「Dev 일괄 처리」로 처리한다.')
    return
  }
  const { client } = db()
  for (const b of commit.books) {
    const { data } = await client.from('library_books').select('status').eq('id', b.book_id).single()
    if (data?.status !== 'queued') {
      console.log(`  skip ${b.title} — status=${data?.status}`)
      continue
    }
    console.log(`  process ${b.title} …`)
    const res = await fetch(`${base}/api/lcp/dev-process`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'X-LCP-Token': token },
      body: JSON.stringify({ book_id: b.book_id }),
      signal: AbortSignal.timeout(330_000),
    })
    const text = await res.text()
    console.log(`    HTTP ${res.status} ${text.slice(0, 300)}`)
  }
}

async function cmdStatus() {
  const dir = path.resolve(arg('--dir') ?? '')
  const commit = readJson(path.join(dir, 'commit.json'))
  const { client } = db()
  const ids = commit.books.map((b) => b.book_id).filter(Boolean)
  const { data, error } = await client
    .from('library_books')
    .select('id, title, status, status_message, copyright_safe_in_kr, chapter_count, word_count, cefr_level, cefr_confidence, book_v_level, published_at')
    .in('id', ids)
  if (error) throw new Error(error.message)
  const rows = ids.map((id) => data.find((d) => d.id === id))
  for (const r of rows) {
    if (!r) continue
    console.log(
      `  ${r.status.padEnd(10)} ${r.title}  ch=${r.chapter_count ?? '—'} words=${r.word_count ?? '—'} CEFR=${r.cefr_level ?? '—'}(${r.cefr_confidence ?? '—'}) V=${r.book_v_level ?? '—'} KR-safe=${r.copyright_safe_in_kr}${r.status_message ? ' · ' + r.status_message : ''}`,
    )
  }
  writeJson(path.join(dir, 'status.json'), { checked_at: new Date().toISOString(), books: rows })
}

const cmd = process.argv[2]
const run = { plan: cmdPlan, commit: cmdCommit, process: cmdProcess, status: cmdStatus }[cmd]
if (!run) {
  console.error('usage: request.mjs plan|commit|process|status …  (파일 머리 주석 참조)')
  process.exit(1)
}
await run().catch((e) => {
  console.error(e instanceof Error ? e.message : e)
  process.exit(1)
})

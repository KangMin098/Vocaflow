// scripts/lcp/sourcing/request.mjs
//
// LCP 소싱 요청 CLI — 말로 주문한 요청(SourcingRequest)을 후보 → 선정 → LCP 대기열로.
// 런북: scripts/lcp/sourcing/RUNBOOK.md · 설계: docs/proposals/lcp-sourcing-request.md
//
// 실행(tsx — apps/web 의 TS fetcher 를 그대로 import):
//   pnpm dlx tsx scripts/lcp/sourcing/request.mjs plan --request <file|-> [--out <dir>] [--refresh] [--live]
//       S1–S4. 기본 = 카탈로그 질의(library_seed_catalog SELECT 만 · 외부 호출 0 — catalog-plan.ts).
//       --live = 옛 실시간 수집 경로(소스 GET + Open Library) — 주문에 「없으면 찾아와」가 있을 때만.
//       작업 폴더에 request.json·candidates.json. 재실행 안전 — candidates.json 이 있으면 건너뛴다(--refresh).
//   pnpm dlx tsx scripts/lcp/sourcing/request.mjs commit --dir <dir> [--commit]
//       S6. selection.json 검증 → library_seed_catalog upsert → library_books queued 적재.
//       kind=article 은 library_articles queued 삽입(출처 attribution · 기존 행 불변) — cmdCommitArticle.
//       기본 dry-run. --commit 일 때만 쓴다. 같은 선정 재실행은 신규 0(멱등).
//   pnpm dlx tsx scripts/lcp/sourcing/request.mjs process --dir <dir>
//       queued 책을 로컬 dev 서버 /api/lcp/dev-process 로 처리(X-LCP-Token). 서버·토큰 없으면 안내만.
//   pnpm dlx tsx scripts/lcp/sourcing/request.mjs publish --dir <dir> [--commit]
//       S7(dev). ready → published(관리자 발행과 같은 게이트) · SE 표지 · 챕터 단어장·학습자 노출 확인. 재실행 안전.
//   pnpm dlx tsx scripts/lcp/sourcing/request.mjs takedown --book <id> --reason <사유> [--commit]
//       삭제 요청 대응 — 발행본 내림(admin_revert_published_book 과 같은 효과). 기본 dry-run. RUNBOOK 「삭제 요청」.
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
const { krFreeByDeath } = await import('../../../apps/web/src/lib/library/sourcing/rights.ts')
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

function olNote(w) {
  const o = w.open_library
  if (o === undefined) return ''
  if (o === null) return '  OL:—'
  if (o.error) return '  OL:오류'
  return `  OL:★${o.ratings_count ?? 0} want${o.want_to_read ?? 0}${o.author_death_year ? ` d.${o.author_death_year}` : ''}`
}

function short(w) {
  const r = w.rights
  return `${w.score.toFixed(3)}  pop=${w.pop == null ? '—' : w.pop.toFixed(2)} fit=${w.fit.toFixed(2)}  ${w.title} — ${w.author ?? '?'} (d.${w.author_death_year ?? '?'})  [${w.text_edition.source}/${w.text_edition.source_id}${w.audio_pair ? ' +audio' : ''}] KR:${r.kr} US:${r.us}${olNote(w)}${r.reasons.length ? ' · ' + r.reasons.join('; ') : ''}`
}

async function cmdPlan() {
  const reqArg = arg('--request')
  if (!reqArg) throw new Error('--request <file|-> 필요')
  const raw = reqArg === '-' ? fs.readFileSync(0, 'utf8') : fs.readFileSync(reqArg, 'utf8')
  // plan 은 신규 소스(GDL·Book Dash·Bloom)까지 탐색 — 적재 가능 여부는 commit 이 committableSources 로 가른다
  const { PLAN_ONLY_FETCHERS } = await import('../../../apps/web/src/lib/library/seed-fetchers/index.ts')
  const { lookupOpenLibrary } = await import('../../../apps/web/src/lib/library/sourcing/open-library.ts')
  const planFetchers = { ...FETCHERS, ...PLAN_ONLY_FETCHERS }
  const { SEED_CATALOG_SOURCES } = await import('../../../apps/web/src/lib/library/sourcing/committable.ts')
  const norm = normalizeSourcingRequest(JSON.parse(raw), flag('--live') ? Object.keys(planFetchers) : SEED_CATALOG_SOURCES)
  if (!norm.ok) {
    console.error('요청 명세 오류:\n  ' + norm.errors.join('\n  '))
    process.exit(2)
  }
  const req = norm.request
  if (flag('--live') && req.publication) throw new Error('publication 필터는 카탈로그 plan 전용 — --live 사용 불가')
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
  if (!flag('--live')) {
    const result = await planCatalog(client, req, owned, now)
    writeJson(candPath, result)
    printPlan(result, dir)
    return
  }
  console.log('[--live] 실시간 수집 경로(외부 GET)')
  const result = await runPlan(req, {
    fetchers: planFetchers,
    owned,
    now,
    openLibrary: flag('--no-open-library') ? undefined : (title, author) => lookupOpenLibrary(title, author),
  })
  writeJson(candPath, result)
  printPlan(result, dir)
}

/** S1 카탈로그 질의 — library_seed_catalog SELECT 만(외부 호출 없음). 거르기·점수는 catalog-plan.ts. */
async function planCatalog(client, req, owned, now) {
  const { planFromCatalog, CATALOG_SELECT } = await import('../../../apps/web/src/lib/library/sourcing/catalog-plan.ts')
  const rows = []
  for (let from = 0; ; from += 1000) {
    const { data, error } = await client.from('library_seed_catalog').select(CATALOG_SELECT).order('id').range(from, from + 999)
    if (error) throw new Error(`library_seed_catalog 조회 실패: ${error.message}`)
    rows.push(...data)
    if (data.length < 1000) break
  }
  return planFromCatalog(req, rows, { owned, now })
}

/** ⑧ 확인 단계 한 줄 경고 — 한국 전용·법률 확인·동일조건·요청 시 내림 */
export function rightsWarnings(r) {
  if (!r) return ''
  const out = []
  if (r.territory === 'kr_only') out.push('한국 전용(kr_only — 미국 보호 중, 해외 공개 전 지역 제한 필요)')
  if (r.needs_legal_check) out.push(r.basis === 'author_pd_dedication' ? '법률 확인 필요(저자의 비공식 저작권 포기 선언)' : '법률 확인 필요(본국 만료 — 저작권법 제3조 제4항만으로 통과)')
  if (r.share_alike) out.push('동일조건(CC BY-SA — 개작본도 같은 라이선스 표시)')
  if (r.takedown_on_request) out.push('권리자 요청 시 내림')
  return out.join(' · ')
}

function printPlan(result, dir) {
  if (result.mode === 'catalog') {
    const c = result.catalog
    console.log(`\n── S1 카탈로그 질의(외부 호출 0) — ${c.scanned}행 중 조건 일치 ${c.matched}작품 ──`)
    for (const [k, n] of Object.entries(c.excluded).sort((a, b) => b[1] - a[1])) console.log(`  제외 ${n}  ${k}`)
    if (c.advice) console.log(`  ⚠ ${c.advice}`)
  }
  console.log('\n── S1 소스 ──')
  for (const s of result.sources) console.log(`  ${s.status.padEnd(7)} ${s.source.padEnd(17)} ${s.fetched}건${s.reason ? ' · ' + s.reason : ''}`)
  for (const g of result.signals ?? []) console.log(`  meta    ${g.name.padEnd(17)} 조회 ${g.looked_up} · 찾음 ${g.found} · 실패 ${g.failed}`)
  console.log(`\n── S2 권리 탈락 ${result.rejected.total}건 ──`)
  for (const [k, n] of Object.entries(result.rejected.by_reason).sort((a, b) => b[1] - a[1])) console.log(`  ${n}  ${k}`)
  console.log(`\n── S3 이미 보유 ${result.already_owned.length}작품 · 보류(hold) ${result.held.length}작품 · 통과 ${result.ranked.length}작품`)
  const n = result.request.count * 3
  console.log(`\n── S4 상위 ${n} (S5 에이전트 선정 대상) ──`)
  result.ranked.slice(0, n).forEach((w, i) => {
    console.log(`  ${String(i + 1).padStart(2)}. ${short(w)}`)
    if (w.appeal) console.log(`      매력: ${w.appeal}`)
    if (w.cautions?.length) console.log(`      주의: ${w.cautions.join('; ')}`)
    const warn = rightsWarnings(w.rights)
    if (warn) console.log(`      ⚠ 권리: ${warn}`)
    for (const note of w.fit_notes ?? []) if (note.startsWith('본문 경로 없음')) console.log(`      ⚠ ${note}`)
  })
  if (result.held.length) {
    // 통과가 모자라면 보류 후보까지 합쳐 상위 n 을 채운다 — 사망연도 확인(S5) 뒤에만 선정 가능
    const m = Math.max(5, n - Math.min(n, result.ranked.length))
    console.log(`\n── 보류 상위 ${m} (사망연도·번역자 확인 후 선정 가능) ──`)
    result.held.slice(0, m).forEach((w) => {
      console.log(`   · ${short(w)}  key=${w.key}`)
      const warn = rightsWarnings(w.rights)
      if (warn) console.log(`      ⚠ 권리: ${warn}`)
      for (const note of w.fit_notes ?? []) if (note.startsWith('본문 경로 없음')) console.log(`      ⚠ ${note}`)
    })
  }
  if (result.request.kind === 'article' && result.ranked.some((w) => w.text_edition.source === 'scp_wiki')) {
    console.log('\n⚠ 공포 소재 — SCP 위키 후보가 있다(teen 이상 · gore/adult/sexual 태그 제외). 확정 전 내용을 확인할 것.')
  }
  if (result.request.after === 'candidates_only') {
    console.log(`\n작업 폴더: ${dir}\nafter=candidates_only — 목록만 보여 주고 끝(받기·적재 없음). 확정은 사용자 말(「1, 3번으로 진행」).`)
    if (result.catalog?.advice) console.log(result.catalog.advice)
    return
  }
  if (result.catalog?.advice) console.log(`\n보고에 남길 것: ${result.catalog.advice}`)
  console.log(`\n작업 폴더: ${dir}\n다음: selection.json 작성(RUNBOOK §S5 — appeal·cautions 를 읽고) → commit --dir "${dir}"`)
}

async function cmdCommit() {
  const dir = path.resolve(arg('--dir') ?? '')
  const doCommit = flag('--commit')
  const cand = readJson(path.join(dir, 'candidates.json'))
  if (cand.request.after === 'candidates_only') {
    console.log('after=candidates_only — 적재하지 않음(확정하려면 request.json 의 after 를 enqueue 로 바꾼 뒤 다시 plan)')
    return
  }
  if (cand.request.kind === 'article') return cmdCommitArticle(dir, cand, doCommit)
  const sel = readJson(path.join(dir, 'selection.json'))
  const v = validateSelection(sel, cand, new Date())
  if (!v.ok) {
    console.error('selection.json 검증 실패:\n  ' + v.errors.join('\n  '))
    process.exit(2)
  }
  // DB source CHECK 제약에 없는 소스(gdl·book_dash·bloom — 마이그레이션 초안 미적용)는 plan 까지만.
  const { committableSources } = await import('../../../apps/web/src/lib/library/sourcing/committable.ts')
  const cs = committableSources([...new Set(v.picks.map((p) => p.work.text_edition.source))])
  if (cs.refused.length) {
    console.error('적재 불가 소스:\n  ' + cs.refused.map((r) => `${r.source}: ${r.reason}`).join('\n  '))
    process.exit(4)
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
          // S6 판정 근거를 남긴다 — 발행·권리 게이트·관리자 화면이 같은 근거를 읽는다(2차 지시 4).
          // ⑧: territory(global|kr_only)를 맨 위에도 남긴다 — 지역 제한이 생기면 이 키로 거른다.
          curation_metadata: bookMeta(p, cand.request),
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

/**
 * ⑨ S6 기사형 — 선정한 카탈로그 기사를 library_articles(queued)에 **삽입만** 한다(p3-articles 권고안).
 * 규칙은 apps/web/src/lib/library/sourcing/article-commit.ts(테스트 있음): 권리 pass·허용 라이선스·SCP 연령/태그 ·
 * 출처 표시 jsonb(attribution). 같은 (source, source_id) 가 이미 있으면 건너뛴다 — 기존 ACP 행은 건드리지 않는다.
 * 본문은 공개 페이지를 1.1초 이상 간격으로 받는다(SCP 는 robots.txt 확인). 기본 dry-run(본문 받기·검사만, 쓰기 0).
 * 다음 단계: process-queue.mjs --articles <dir>/article-ids.txt → request.mjs publish --dir.
 * ⚠ 마이그레이션 20261205150000(source CHECK · attribution 열) 적용 전에는 --commit 의 INSERT 가 실패한다.
 */
async function cmdCommitArticle(dir, cand, doCommit) {
  const ac = await import('../../../apps/web/src/lib/library/sourcing/article-commit.ts')
  const sel = readJson(path.join(dir, 'selection.json'))
  const v = validateSelection(sel, cand, new Date())
  if (!v.ok) {
    console.error('selection.json 검증 실패:\n  ' + v.errors.join('\n  '))
    process.exit(2)
  }
  const { client, url } = db()
  if (!url.includes(DEV_PROJECT_REF)) {
    console.error(`개발 DB(${DEV_PROJECT_REF})가 아니면 적재하지 않는다`)
    process.exit(3)
  }
  const items = []
  for (const p of v.picks) {
    const e = p.work.text_edition
    const { data: row, error } = await client
      .from('library_seed_catalog')
      .select('source, source_id, title, author, subjects, source_url, curation_meta')
      .eq('source', e.source)
      .eq('source_id', e.source_id)
      .maybeSingle()
    if (error) throw new Error(`library_seed_catalog 조회 실패: ${error.message}`)
    items.push(
      row
        ? ac.planArticleItem(row, cand.request.audience)
        : { ok: false, source: e.source, source_id: e.source_id, title: e.title, reason: '카탈로그 행 없음' },
    )
  }
  const refused = items.filter((i) => !i.ok)
  if (refused.length) {
    console.error('적재 불가 기사:\n  ' + refused.map((r) => `${r.source}/${r.source_id} ${r.title}: ${r.reason}`).join('\n  '))
    process.exit(4)
  }
  for (const w of ac.articleOrderWarnings(items.map((i) => i.source))) console.log(w)
  console.log(doCommit ? '[COMMIT]' : '[DRY-RUN] --commit 을 줘야 쓴다(본문 받기·검사만)')

  const { ingestOwidArticle, ingestSimpleWikipediaArticle, ingestWikinewsArticle } = await import('@vocaflow/library-pipeline')
  const { defaultHttpGet } = await import('../../../apps/web/src/lib/library/seed-fetchers/http.ts')
  const deps = {
    get: defaultHttpGet,
    ingest: { owid: ingestOwidArticle, simple_wikipedia: ingestSimpleWikipediaArticle, wikinews: ingestWikinewsArticle },
  }
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
  const out = { kind: 'article', committed_at: doCommit ? new Date().toISOString() : null, articles: [] }
  let created = 0
  let fetched = 0
  for (const it of items) {
    const tag = `${it.source}/${it.row.source_id}  ${it.row.title}`
    const { data: existing, error: exErr } = await client
      .from('library_articles')
      .select('id, status')
      .eq('source', it.source)
      .eq('source_id', it.row.source_id)
      .maybeSingle()
    if (exErr) throw new Error(exErr.message)
    if (existing) {
      out.articles.push({ title: it.row.title, source: it.source, source_id: it.row.source_id, article_id: existing.id, state: `기존(${existing.status})` })
      console.log(`  기존(${existing.status}) ${tag} — 건드리지 않음`)
      continue
    }
    if (fetched++ > 0) await sleep(ac.articleFetchSpacingMs(it.source))
    let body
    try {
      body = await ac.fetchArticleBody(it, deps)
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err)
      out.articles.push({ title: it.row.title, source: it.source, source_id: it.row.source_id, article_id: null, state: `본문 실패: ${msg}` })
      console.log(`  본문 실패 ${tag}: ${msg}`)
      continue
    }
    const insert = ac.buildArticleInsert(it, body)
    let articleId = null
    if (doCommit) {
      const { data, error } = await client.from('library_articles').insert(insert).select('id').single()
      if (error?.code === '23505') {
        console.log(`  기존(동시 삽입) ${tag} — 건너뜀`)
        continue
      }
      if (error) throw new Error(`library_articles insert 실패(${it.row.title}): ${error.message}`)
      articleId = data.id
    }
    created += 1
    out.articles.push({ title: it.row.title, source: it.source, source_id: it.row.source_id, article_id: articleId, state: '신규', chars: body.length, license_class: insert.license_class })
    console.log(`  신규 ${tag}  ${body.length}자 · ${insert.license_class}${it.attribution.share_alike ? ' · 동일조건' : ''}${articleId ? ' → ' + articleId : ''}`)
  }
  console.log(`\n신규 기사 ${created}편${doCommit ? '' : ' (dry-run 예정)'}`)
  if (doCommit) {
    writeJson(path.join(dir, 'commit.json'), out)
    const ids = out.articles.map((a) => a.article_id).filter(Boolean)
    fs.writeFileSync(path.join(dir, 'article-ids.txt'), ids.join('\n') + '\n')
    console.log(`다음: pnpm dlx tsx scripts/acp/process-queue.mjs --articles "${path.join(dir, 'article-ids.txt')}" --commit --keep-vocab --limit ${ids.length || 1}`)
    console.log('  (--keep-vocab 필수 — 빠지면 어휘 행이 걷혀 발행이 「추출 0단어」 게이트에 막힌다. 막혔으면 scripts/acp/reprocess.mjs --id <id> --keep-vocab --commit)')
    console.log(`그다음: pnpm dlx tsx scripts/lcp/sourcing/request.mjs publish --dir "${dir}" --commit`)
  }
}

/**
 * ⑨ S7 기사형 발행 — ready → published. 게이트는 publish-article-seeds.mjs 와 같다(copyright_safe_in_kr=true · .eq('status','ready')).
 * 재실행 안전. 학습자 노출 = RLS anyone_read_published_safe_articles 조건(published + copyright_safe_in_kr).
 */
async function cmdPublishArticles(commit, client, doCommit, dir) {
  const out = []
  for (const a of commit.articles) {
    if (!a.article_id) continue
    const { data: art, error } = await client
      .from('library_articles')
      .select('id, title, status, copyright_safe_in_kr')
      .eq('id', a.article_id)
      .single()
    if (error) throw new Error(error.message)
    let result
    if (art.status === 'published') result = 'already_published'
    else if (art.status !== 'ready') result = `skipped:${art.status}`
    else if (art.copyright_safe_in_kr !== true) result = 'blocked:copyright_safe_in_kr'
    else if (!doCommit) result = 'would_publish'
    else {
      const { data: upd, error: uErr } = await client
        .from('library_articles')
        .update({ status: 'published', published_at: new Date().toISOString() })
        .eq('id', art.id)
        .eq('status', 'ready')
        .select('id')
      result = uErr ? `error:${uErr.message}` : upd?.length ? 'published' : 'skipped:not_ready'
    }
    const { data: after } = await client.from('library_articles').select('status, copyright_safe_in_kr, attribution').eq('id', art.id).single()
    const visible = after?.status === 'published' && after?.copyright_safe_in_kr === true
    out.push({ article_id: art.id, title: art.title, result, learner_visible: visible, reader: `/library/scripts/${art.id}`, attribution: !!after?.attribution })
    console.log(`  ${result.padEnd(18)} ${art.title}  visible=${visible} attribution=${!!after?.attribution}  /library/scripts/${art.id}`)
  }
  if (doCommit) writeJson(path.join(dir, 'publish.json'), { published_at: new Date().toISOString(), articles: out })
}

/** 새 책 curation_metadata — rights + territory + (동일조건·출처 표시 의무) attribution. */
function bookMeta(p, request) {
  const rights = rightsRecord(p, request)
  const meta = { rights, territory: rights.territory ?? 'global' }
  const v = p.work.rights ?? {}
  if (v.share_alike || /CC[ -]?BY/i.test(rights.license ?? '')) {
    const license = rights.license ?? null
    meta.attribution = {
      source_url: rights.source_url ?? null,
      author: rights.author ?? p.work.text_edition?.author ?? null,
      license,
      license_url: p.work.license_url ?? null,
      // 수준별 개작·요약 등 본문을 고친 결과물에 붙는 표시 — 동일조건이면 같은 라이선스
      modified: true,
      derived_license: v.share_alike ? license : null,
      share_alike: v.share_alike === true,
    }
  }
  return meta
}

/** curation_metadata.rights — 소싱 시점의 us/kr 판정과 근거. */
function rightsRecord(p, request) {
  const rb = p.selection.rights_basis ?? {}
  const v = p.work.rights ?? null
  const now = new Date()
  // 후보 단계 kr 은 사망연도 미상이면 unknown — S5 에서 확인한 사망연도로 다시 판정한다.
  // 본국 만료(origin_expired_us)·CC 라이선스로 통과한 책은 사망연도가 아니라 그 근거로 kr 이 정해진다.
  const byDeath = krFreeByDeath(rb.author_death_year ?? p.work.author_death_year ?? null, now)
  const kr = v?.basis === 'origin_expired_us' || v?.basis === 'license_cc' ? v.kr : byDeath
  return {
    basis: v?.basis ?? null,
    territory: v?.territory ?? null,
    kr_status: v?.kr_status ?? null,
    us_status: v?.us_status ?? null,
    needs_legal_check: v?.needs_legal_check === true,
    share_alike: v?.share_alike === true,
    takedown_on_request: v?.takedown_on_request === true,
    decided_at: now.toISOString(),
    by: 'lcp-sourcing-request',
    regions: request?.rights?.regions ?? null,
    us: v?.us ?? null,
    kr: rb.translator ? (kr === 'free' ? 'unknown' : kr) : kr,
    candidate_verdict: v ? { verdict: v.verdict, reasons: v.reasons } : null,
    license: rb.license ?? p.work.license ?? null,
    author: rb.author ?? null,
    author_death_year: rb.author_death_year ?? null,
    death_year_source_url: rb.death_year_source_url ?? null,
    translator: rb.translator ?? null,
    source_url: rb.source_url ?? null,
  }
}

const seCoverUrl = (sourceId) => `https://standardebooks.org/ebooks/${sourceId.replace(/^\/+|\/+$/g, '')}/downloads/cover.jpg`

/**
 * S7 dev 발행 — ready 책을 관리자 발행 경로와 같은 게이트로 published 로 올린다.
 * force-publish-book 라우트·publish-ready-books.mjs 와 같은 조건: copyright_safe_in_kr ·
 * 번역 권리(classifyTranslationRights) · content_gate_publishable 재확인 → .eq('status','ready') UPDATE.
 * 챕터 단어장은 trg_lb_publish_word_sets 트리거가 만든다. 표지는 SE 결정 규칙(HEAD 확인)으로만 채운다.
 * 재실행 안전 — 이미 published 면 검증만 한다. 기본 dry-run, --commit 일 때만 쓴다. 개발 DB 전용.
 */
async function cmdPublish() {
  const dir = path.resolve(arg('--dir') ?? '')
  const doCommit = flag('--commit')
  const commit = readJson(path.join(dir, 'commit.json'))
  const { client, url } = db()
  if (!url.includes(DEV_PROJECT_REF)) {
    console.error(`개발 DB(${DEV_PROJECT_REF})가 아니면 발행하지 않는다 — 운영은 /admin/curation 검수 화면`)
    process.exit(3)
  }
  if (commit.kind === 'article') {
    console.log(doCommit ? '[COMMIT]' : '[DRY-RUN] --commit 을 줘야 쓴다')
    return cmdPublishArticles(commit, client, doCommit, dir)
  }
  const { classifyTranslationRights } = await import('../../../packages/library-pipeline/src/rights/translation-rights.ts')
  console.log(doCommit ? '[COMMIT]' : '[DRY-RUN] --commit 을 줘야 쓴다')
  const nowYear = new Date().getUTCFullYear()
  const out = []
  for (const b of commit.books) {
    if (!b.book_id) continue
    const { data: book, error } = await client
      .from('library_books')
      .select('id, title, status, copyright_safe_in_kr, published_at, cover_image_url, source, source_id, author, language, curation_metadata')
      .eq('id', b.book_id)
      .single()
    if (error) throw new Error(error.message)
    const r = { book_id: book.id, title: book.title, before: book.status, result: null, cover: null, word_sets: null, learner_visible: null }
    if (book.status === 'ready') {
      // S5 가 Wikidata 등 근거 URL 과 함께 확인한 번역자 사망연도(rights_basis.translator) — 사람 기록이 아니라 사망연도 경로로만 판정한다
      const rtr = book.curation_metadata?.rights?.translator
      const tr = classifyTranslationRights({ ...book, translators: rtr?.name ? [rtr.name] : [], translator_death_year: rtr?.death_year_source_url ? rtr.death_year ?? null : null }, nowYear)
      const { data: gate, error: gErr } = await client.rpc('content_gate_publishable', { p_scope: 'book', p_id: book.id })
      if (book.copyright_safe_in_kr !== true) r.result = 'blocked:copyright_safe_in_kr'
      else if (tr.status === 'translation_unverified') r.result = `blocked:translation(${tr.signals.join(',')})`
      else if (gErr) r.result = `error:gate(${gErr.message})`
      else if (gate !== true) r.result = 'blocked:content_gate'
      else if (!doCommit) r.result = 'would_publish'
      else {
        const { data: upd, error: uErr } = await client
          .from('library_books')
          .update({ status: 'published', published_at: new Date().toISOString() })
          .eq('id', book.id)
          .eq('status', 'ready')
          .select('id')
        r.result = uErr ? `error:${uErr.message}` : upd?.length ? 'published' : 'skipped:not_ready'
      }
    } else r.result = book.status === 'published' ? 'already_published' : `skipped:${book.status}`

    if (!book.cover_image_url && book.source === 'standard_ebooks' && book.source_id) {
      const cu = seCoverUrl(book.source_id)
      const res = await fetch(cu, { method: 'HEAD', headers: { 'User-Agent': 'Vocaflow/1.0 (educational use)' }, signal: AbortSignal.timeout(15_000) }).catch(() => null)
      const ok = !!res?.ok && (res.headers.get('content-type') ?? '').startsWith('image/')
      if (ok && doCommit) {
        const { error: cErr } = await client.from('library_books').update({ cover_image_url: cu }).eq('id', book.id).is('cover_image_url', null)
        r.cover = cErr ? `error:${cErr.message}` : 'set'
      } else r.cover = ok ? 'would_set' : `unavailable(${res?.status ?? 'net'})`
    } else r.cover = book.cover_image_url ? 'present' : 'none(no rule)'

    const { data: after } = await client.from('library_books').select('status, copyright_safe_in_kr, published_at').eq('id', book.id).single()
    const { data: sets } = await client.from('shared_word_sets').select('id, is_published').eq('category', 'library_book').eq('curation_query->>book_id', book.id)
    r.word_sets = { total: sets?.length ?? 0, published: (sets ?? []).filter((s) => s.is_published === true).length }
    // 학습자 노출 = publish-gate.ts 의 도서 조건(status·copyright_safe_in_kr·published_at).
    r.learner_visible = after.status === 'published' && after.copyright_safe_in_kr === true && !!after.published_at
    out.push(r)
    console.log(`  ${r.result.padEnd(18)} ${book.title}  cover=${r.cover} sets=${r.word_sets.published}/${r.word_sets.total} visible=${r.learner_visible}`)
  }
  if (doCommit) writeJson(path.join(dir, 'publish.json'), { published_at: new Date().toISOString(), books: out })
}

/**
 * 삭제 요청 대응 — 발행본 한 권을 내린다(관리자 내림 경로 admin_revert_published_book 과 같은 효과).
 * 그 RPC 는 auth.uid() 관리자 검사라 service-role 로는 부를 수 없어, 같은 두 단계를 그대로 실행한다:
 *   ① 이 책의 챕터 단어장(shared_word_sets category=library_book · curation_query.book_id) 삭제
 *   ② status='ready', published_at=NULL (status='published' 행만)
 * 사유는 curation_metadata.takedown 키 하나로 남긴다(통째로 덮지 않는다).
 * 기본 dry-run — 영향(단어장 수·구독 수)만 보여 준다. --commit 일 때만 쓴다. 개발 DB 전용.
 * 운영은 /admin/curation 검수 화면의 「발행 취소」(같은 RPC). 절차: RUNBOOK 「삭제 요청」.
 */
async function cmdTakedown() {
  const bookId = arg('--book')
  const reason = arg('--reason')
  const doCommit = flag('--commit')
  if (!bookId || !reason || reason.trim().length < 4) {
    console.error('usage: request.mjs takedown --book <id> --reason <사유 4자 이상> [--commit]')
    process.exit(1)
  }
  const { client, url } = db()
  if (!url.includes(DEV_PROJECT_REF)) {
    console.error(`개발 DB(${DEV_PROJECT_REF})가 아니면 내리지 않는다 — 운영은 /admin/curation 「발행 취소」`)
    process.exit(3)
  }
  const { data: book, error } = await client
    .from('library_books')
    .select('id, title, author, status, published_at, curation_metadata')
    .eq('id', bookId)
    .maybeSingle()
  if (error) throw new Error(error.message)
  if (!book) {
    console.error(`책 없음: ${bookId}`)
    process.exit(2)
  }
  const { data: sets, error: sErr } = await client
    .from('shared_word_sets')
    .select('id')
    .eq('category', 'library_book')
    .eq('curation_query->>book_id', book.id)
  if (sErr) throw new Error(sErr.message)
  const setIds = (sets ?? []).map((s) => s.id)
  let subs = 0
  if (setIds.length) {
    const { count, error: cErr } = await client
      .from('user_word_set_subscriptions')
      .select('*', { count: 'exact', head: true })
      .in('set_id', setIds)
    if (cErr) throw new Error(`구독 수 조회 실패: ${cErr.message}`)
    subs = count ?? 0
  }
  console.log(`${doCommit ? '[COMMIT]' : '[DRY-RUN]'} ${book.title} — ${book.author ?? '?'} · status=${book.status}`)
  console.log(`  챕터 단어장 ${setIds.length}개 삭제 · 그 단어장 구독 ${subs}건이 끊긴다 · 사유: ${reason}`)
  if (book.status !== 'published') {
    console.log('  발행 상태가 아니다 — 내릴 것이 없다(재실행 안전).')
    return
  }
  if (!doCommit) {
    console.log('  dry-run — 바꾸지 않았다. --commit 으로 실행하면 반영된다.')
    return
  }
  if (setIds.length) {
    const { error: dErr } = await client.from('shared_word_sets').delete().in('id', setIds)
    if (dErr) throw new Error(`단어장 삭제 실패: ${dErr.message}`)
  }
  const meta = { ...(book.curation_metadata ?? {}), takedown: { reason, at: new Date().toISOString(), word_sets_deleted: setIds.length, by: 'request.mjs takedown' } }
  const { data: upd, error: uErr } = await client
    .from('library_books')
    .update({ status: 'ready', published_at: null, curation_metadata: meta })
    .eq('id', book.id)
    .eq('status', 'published')
    .select('id')
  if (uErr) throw new Error(`내림 실패: ${uErr.message}`)
  console.log(upd?.length ? '  내림 완료 — status=ready(관리자 검수 대기)' : '  그 사이 상태가 바뀌어 건너뜀')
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
const run = { plan: cmdPlan, commit: cmdCommit, process: cmdProcess, publish: cmdPublish, takedown: cmdTakedown, status: cmdStatus }[cmd]
if (!run) {
  console.error('usage: request.mjs plan|commit|process|status …  (파일 머리 주석 참조)')
  process.exit(1)
}
await run().catch((e) => {
  console.error(e instanceof Error ? e.message : e)
  process.exit(1)
})

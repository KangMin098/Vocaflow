// scripts/textbook/source-ledger-load.mjs
//
// **원천 원장 적재.** 작업 D 가 만든 줄 단위 JSON(ledger.ndjson · span.ndjson · MANIFEST.json)을
// source_ledger · source_ledger_span 에 **추가만** 한다. 판단은 packages/.../textbook/source-ledger-load.ts 에 있다.
// 표: supabase/migrations/20261117130000_source_ledger.sql · 지시: vocaflow-csat-redesign-20261114/S28_ORDER_A_ledger-tables-load.md
//
// 규칙:
//   - MANIFEST 의 SHA-256 · 행 수가 두 파일과 맞을 때만 진행한다(안 맞으면 종료 2).
//   - 유일 키(article_id, rubric_version, content_sha256)가 이미 있는 글은 건너뛴다. 덮어쓰기 · 지우기는 없다(권한도 SELECT · INSERT 뿐).
//   - 글과 구간은 한 묶음 — 500행 단위로 글 행을 먼저, 그 구간을 바로 뒤에 넣는다.
//     ⚠️ 두 넣기는 한 트랜잭션이 아니다(접속이 REST 라 묶을 수 없다). 사이에 끊기면 글만 들어간 자리가 남는데,
//        다시 돌리면 그 글의 빠진 구간만 채운다(「채움」). 끝난 뒤 --verify 가 구간이 빠진 글 0 을 확인한다.
//   - 거부될 행이 하나라도 있으면 --commit 은 멈춘다. --skip-rejected 를 주면 거부된 글을 빼고 넣는다.
// 재실행 안전: 예. 두 번 돌려도 행 수가 같다(두 번째는 넣을 것 0).
//
// 실행:
//   pnpm dlx tsx scripts/textbook/source-ledger-load.mjs --dir <폴더> --dry-run            # 넣을 수 · 건너뛸 수 · 거부될 행(기본도 미리보기)
//   pnpm dlx tsx scripts/textbook/source-ledger-load.mjs --dir <폴더> --commit [--skip-rejected]
//   pnpm dlx tsx scripts/textbook/source-ledger-load.mjs --dir <폴더> --verify             # 행 수 · 분포 · 글 상태 × 판정 교차표

import { createHash, randomUUID } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

import { arg, flag, readJson, selectIn, serviceDb } from './_bank.mjs'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const L = await import(pathToFileURL(path.join(ROOT, 'packages/library-pipeline/src/textbook/source-ledger-load.ts')).href)

const dir = arg('dir')
if (!dir || !fs.existsSync(dir)) {
  console.error('--dir <ledger.ndjson · span.ndjson · MANIFEST.json 이 든 폴더>가 필요하다')
  process.exit(2)
}
const commit = flag('commit')
const verify = flag('verify')
if (commit && (flag('dry-run') || verify)) {
  console.error('--commit 은 --dry-run · --verify 와 함께 쓰지 않는다')
  process.exit(2)
}

const sha256 = (buf) => createHash('sha256').update(buf).digest('hex')
const need = (name) => {
  const p = path.join(dir, name)
  if (!fs.existsSync(p)) {
    console.error(`${p} 가 없다`)
    process.exit(2)
  }
  return p
}

// ── ① MANIFEST 와 파일 대조 ───────────────────────────────────────────────
const manifest = L.readManifest(readJson(need('MANIFEST.json')))
if (!manifest.ok) {
  console.error(`⛔ ${manifest.reason} — 적재하지 않는다`)
  process.exit(2)
}
const ledgerBuf = fs.readFileSync(need(L.LEDGER_FILE))
const spanBuf = fs.readFileSync(need(L.SPAN_FILE))
const ledgerFile = L.parseNdjson(ledgerBuf.toString('utf8'))
const spanFile = L.parseNdjson(spanBuf.toString('utf8'))
const mismatch = []
if (sha256(ledgerBuf) !== manifest.ledger.sha256) mismatch.push(`${L.LEDGER_FILE} 의 SHA-256 이 MANIFEST 와 다르다`)
if (sha256(spanBuf) !== manifest.span.sha256) mismatch.push(`${L.SPAN_FILE} 의 SHA-256 이 MANIFEST 와 다르다`)
if (ledgerFile.rows.length + ledgerFile.broken.length !== manifest.ledger.rows) mismatch.push(`${L.LEDGER_FILE} 행 수 ${ledgerFile.rows.length + ledgerFile.broken.length} ≠ MANIFEST ${manifest.ledger.rows}`)
if (spanFile.rows.length + spanFile.broken.length !== manifest.span.rows) mismatch.push(`${L.SPAN_FILE} 행 수 ${spanFile.rows.length + spanFile.broken.length} ≠ MANIFEST ${manifest.span.rows}`)
for (const [name, f] of [[L.LEDGER_FILE, ledgerFile], [L.SPAN_FILE, spanFile]]) {
  if (f.broken.length) mismatch.push(`${name} 에 읽지 못한 줄 ${f.broken.length}개(첫 줄 번호 ${f.broken[0].line} — ${f.broken[0].reason})`)
}
if (mismatch.length) {
  console.error(`⛔ MANIFEST 와 파일이 맞지 않는다 — 적재하지 않는다\n  - ${mismatch.join('\n  - ')}`)
  process.exit(2)
}
console.log(`MANIFEST 일치 — 글 ${ledgerFile.rows.length}행 · 구간 ${spanFile.rows.length}행`)

// ── ② DB 의 지금 상태 ─────────────────────────────────────────────────────
const db = await serviceDb()
const lower = (v) => String(v).toLowerCase()
const isUuid = (v) => typeof v === 'string' && v.length === 36
const articleIds = [...new Set(ledgerFile.rows.flatMap((r) => [r.article_id, r.representative_article_id]).filter(isUuid).map(lower))]
const articles = await selectIn(db, 'library_articles', 'id, status, source', 'id', articleIds)
const existingLedger = await selectIn(db, 'source_ledger', 'id, article_id, rubric_version, content_sha256, result_sha256, decision', 'article_id', articleIds)
const existingSpans = await selectIn(db, 'source_ledger_span', 'id, ledger_id, span_index, level', 'ledger_id', existingLedger.map((r) => r.id))
const spanIndexes = new Map()
for (const s of existingSpans) spanIndexes.set(s.ledger_id, [...(spanIndexes.get(s.ledger_id) ?? []), s.span_index])
const existing = existingLedger.map((r) => ({ id: r.id, identity: L.ledgerIdentity(r), result_sha256: r.result_sha256, spanIndexes: spanIndexes.get(r.id) ?? [] }))

const plan = L.planLoad({ ledger: ledgerFile.rows, spans: spanFile.rows, knownArticles: new Set(articles.map((a) => lower(a.id))), existing, newId: randomUUID })

const show = (o) => Object.entries(o).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k} ${n}`).join(' · ') || '(없음)'

// ── ③ 확인(--verify) ──────────────────────────────────────────────────────
if (verify) {
  const identities = new Set(ledgerFile.rows.map((r) => L.ledgerIdentity(r)))
  const mine = existingLedger.filter((r) => identities.has(L.ledgerIdentity(r)))
  const mineIds = new Set(mine.map((r) => r.id))
  const mineSpans = existingSpans.filter((s) => mineIds.has(s.ledger_id))
  const same = (a, b) => Object.keys({ ...a, ...b }).every((k) => (a[k] ?? 0) === (b[k] ?? 0))
  const fileDecision = L.tally(ledgerFile.rows, 'decision')
  const fileLevel = L.tally(spanFile.rows, 'level')
  const dbDecision = L.tally(mine, 'decision')
  const dbLevel = L.tally(mineSpans, 'level')
  const checks = [
    ['글 행 수 = MANIFEST', mine.length === manifest.ledger.rows, `${mine.length} / ${manifest.ledger.rows}`],
    ['구간 행 수 = MANIFEST', mineSpans.length === manifest.span.rows, `${mineSpans.length} / ${manifest.span.rows}`],
    ['판정 분포 = 파일', same(fileDecision, dbDecision), `DB ${show(dbDecision)} | 파일 ${show(fileDecision)}`],
    ['수준 분포 = 파일', same(fileLevel, dbLevel), `DB ${show(dbLevel)} | 파일 ${show(fileLevel)}`],
    ['더 넣을 것 0(구간이 빠진 글 0)', plan.insert.length === 0 && plan.fill.length === 0, `새 글 ${plan.insert.length} · 채움 ${plan.fill.length}`],
    ['거부 0', plan.rejected.length === 0, `${plan.rejected.length}`],
  ]
  for (const [name, ok, detail] of checks) console.log(`${ok ? '✓' : '✗'} ${name} — ${detail}`)
  // 글 상태 × 판정 교차표(다음 설계의 근거 — 대기 글 가운데 use 가 몇 편인가)
  const statusOf = new Map(articles.map((a) => [lower(a.id), a.status]))
  const cross = {}
  for (const r of mine) {
    const st = statusOf.get(lower(r.article_id)) ?? '(글 없음)'
    cross[st] ??= {}
    cross[st][r.decision] = (cross[st][r.decision] ?? 0) + 1
  }
  console.log('\n글 상태 × 원장 판정')
  for (const [st, row] of Object.entries(cross).sort()) console.log(`  ${st.padEnd(10)} 합 ${Object.values(row).reduce((a, b) => a + b, 0)} — ${show(row)}`)
  process.exit(checks.every((c) => c[1]) ? 0 : 1)
}

// ── ④ 미리보기 ────────────────────────────────────────────────────────────
// --batch <행>: 묶음 크기를 줄인다(기본 L.LOAD_BATCH_ROWS). 원장 지문 GIN 색인이 커져 500행 넣기가 statement timeout 에 걸릴 때(2026-11-22 · 175MB).
const BATCH_ROWS = arg('batch') ? Number(arg('batch')) : L.LOAD_BATCH_ROWS
if (!(Number.isInteger(BATCH_ROWS) && BATCH_ROWS >= 1 && BATCH_ROWS <= L.LOAD_BATCH_ROWS)) throw new Error(`--batch 는 1~${L.LOAD_BATCH_ROWS}`)
const batches = L.batchBundles([...plan.insert, ...plan.fill], BATCH_ROWS)
console.log(`넣을 글 ${plan.insert.length}편(구간 ${plan.insert.reduce((s, b) => s + b.spans.length, 0)}행${plan.withoutSpans ? ` · 구간 0개인 글 ${plan.withoutSpans}` : ''})`)
console.log(`채움(글은 있고 구간이 빠진 글) ${plan.fill.length}편(구간 ${plan.fill.reduce((s, b) => s + b.spans.length, 0)}행)`)
console.log(`건너뛸 글 ${plan.skipped}편${plan.skippedDifferent.length ? ` — 그 가운데 DB 의 결과 해시가 파일과 다른 글 ${plan.skippedDifferent.length}편(덮어쓰지 않는다): ${plan.skippedDifferent.slice(0, 5).join(' ')}` : ''}`)
console.log(`거부 ${plan.rejected.length}건`)
for (const r of plan.rejected.slice(0, 20)) console.log(`  ✗ [${r.kind}] ${r.article_id ?? '(글 id 없음)'} — ${r.reasons.slice(0, 3).join(' / ')}${r.reasons.length > 3 ? ` 외 ${r.reasons.length - 3}` : ''}`)
if (plan.rejected.length > 20) console.log(`  … 외 ${plan.rejected.length - 20}건`)
console.log(`쓰기 ${plan.rows.ledger + plan.rows.span}행(글 ${plan.rows.ledger} · 구간 ${plan.rows.span}) — ${batches.length}묶음(${BATCH_ROWS}행 단위)`)

if (!commit) {
  console.log('미리보기 — 쓰지 않았다(쓰려면 --commit)')
  process.exit(0)
}
if (plan.rejected.length && !flag('skip-rejected')) {
  console.error('⛔ 거부될 행이 있다 — 쓰지 않았다. 파일을 고치거나 --skip-rejected 로 거부된 글을 빼고 넣는다')
  process.exit(3)
}

// ── ⑤ 쓰기 — 묶음마다 글 행 → 그 구간 ─────────────────────────────────────
let done = { ledger: 0, span: 0 }
for (let i = 0; i < batches.length; i++) {
  const ledgerRows = batches[i].flatMap((b) => (b.ledger ? [b.ledger] : []))
  const spanRows = batches[i].flatMap((b) => b.spans)
  if (ledgerRows.length) {
    const { error } = await db.from('source_ledger').insert(ledgerRows)
    if (error) {
      console.error(`⛔ 묶음 ${i + 1}/${batches.length} 글 행 넣기 실패: ${error.message} — 이 묶음은 들어가지 않았다. 앞 묶음까지 글 ${done.ledger} · 구간 ${done.span}. 다시 돌리면 이어서 넣는다`)
      process.exit(1)
    }
  }
  if (spanRows.length) {
    const { error } = await db.from('source_ledger_span').insert(spanRows)
    if (error) {
      console.error(`⛔ 묶음 ${i + 1}/${batches.length} 구간 넣기 실패: ${error.message} — 이 묶음의 글 ${ledgerRows.length}편은 구간 없이 들어가 있다. 원인을 고쳐 다시 돌리면 빠진 구간만 채운다`)
      process.exit(1)
    }
  }
  done = { ledger: done.ledger + ledgerRows.length, span: done.span + spanRows.length }
  console.log(`  묶음 ${i + 1}/${batches.length} — 글 ${ledgerRows.length} · 구간 ${spanRows.length}`)
}
console.log(`끝 — 글 ${done.ledger}행 · 구간 ${done.span}행을 넣었다. 확인: --verify`)

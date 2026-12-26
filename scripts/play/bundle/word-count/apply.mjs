// scripts/play/bundle/word-count/apply.mjs
// 계약 판 8 §21·§22 — 계획 파일의 카탈로그 칸(word_count·word_count_basis 또는 series)을 play_book_bundles.elements 에 더한다.
// 기본은 DRY-RUN(읽기만, 계획·대조 결과 출력). 실제 쓰기는 --commit. 되돌리기는 --rollback(--commit 과 함께여야 쓴다).
//
//   node --tls-max-v1.2 --env-file=<repo>/apps/web/.env.local scripts/play/bundle/word-count/apply.mjs [--plan <plan.json>] [--commit] [--rollback]
//   node ... apply.mjs --series <series-plan.json> [--commit] [--rollback]
//
// 행마다:
//   1. 현재 행을 읽어 bundleSha256(elements) === elements_sha256 === 계획의 elements_sha256_before 인지 대조(아니면 건너뜀).
//   2. 다른 칸은 그대로 두고 칸만 더한(또는 뺀) 새 elements 의 해시가 그대로인지 대조(판 8 §23 — 이 칸은 해시에서 빠진다).
//   3. 쓰기 전 행 전체를 백업 jsonl 에 한 줄 적는다.
//   4. update(elements).eq('id').eq('elements_sha256', before) — 그 사이 바뀌었으면 0행 → 실패로 센다.
//      status · revision · reviewed_* · elements_sha256 는 쓰지 않는다.
//   5. 다시 읽어 칸 값과 해시를 대조한다.
// 키·환경 값은 출력하지 않는다.
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createClient } from '@supabase/supabase-js'

const HERE = path.dirname(fileURLToPath(import.meta.url))

/** apps/web/src/lib/play-factory/book-bundle-hash.ts bundleSha256 과 같은 계산(키 순서 무관, 판 8 카탈로그 칸 제외). */
export const HASH_EXCLUDED = ['word_count', 'word_count_basis', 'series', 'narration_sets'] // book-bundle.ts BUNDLE_HASH_EXCLUDED_KEYS 와 같게
export function bundleSha256(elements) {
  const canon = (v) => Array.isArray(v) ? v.map(canon) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, canon(v[k])])) : v
  const top = { ...elements }
  for (const k of HASH_EXCLUDED) delete top[k]
  return crypto.createHash('sha256').update(JSON.stringify(canon(top))).digest('hex')
}

/** 키 순서와 무관한 값 비교(DB 가 jsonb 키 순서를 바꾼다 — JSON.stringify 로 견주지 않는다). */
export function sameJson(a, b) {
  const canon = (v) => Array.isArray(v) ? v.map(canon) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, canon(v[k])])) : v
  return JSON.stringify(canon(a)) === JSON.stringify(canon(b))
}

/** 계획 행 → 더할 칸. */
export function fieldsOf(row, mode) {
  if (mode === 'series') return { series: row.series }
  return { word_count: row.word_count, word_count_basis: row.word_count_basis }
}

/** 새 elements 를 만든다(다른 칸은 그대로). rollback 이면 칸을 뺀다. */
export function nextElements(elements, fields, rollback) {
  const out = { ...elements }
  for (const [k, v] of Object.entries(fields)) {
    if (rollback) delete out[k]
    else out[k] = v
  }
  return out
}

/** 행 하나의 판정(쓰기 없음). 반환 { action: 'write'|'unchanged'|'skip', reason?, next? } */
export function judgeRow(current, planRow, mode, rollback) {
  if (!current) return { action: 'skip', reason: 'row_missing' }
  const stored = current.elements_sha256
  const computed = bundleSha256(current.elements)
  if (computed !== stored) return { action: 'skip', reason: 'stored_sha_mismatch' }
  if (stored !== planRow.elements_sha256_before) return { action: 'skip', reason: 'sha_changed_since_plan' }
  const fields = fieldsOf(planRow, mode)
  const keys = Object.keys(fields)
  if (rollback) {
    if (!keys.some((k) => k in current.elements)) return { action: 'unchanged', reason: 'absent' }
    if (!keys.every((k) => !(k in current.elements) || sameJson(current.elements[k], fields[k]))) return { action: 'skip', reason: 'value_differs_from_plan' }
  } else {
    if (keys.every((k) => sameJson(current.elements[k], fields[k]))) return { action: 'unchanged', reason: 'already_set' }
    if (keys.some((k) => k in current.elements)) return { action: 'skip', reason: 'other_value_present' }
  }
  const next = nextElements(current.elements, fields, rollback)
  if (bundleSha256(next) !== stored) return { action: 'skip', reason: 'hash_would_change' }
  return { action: 'write', next }
}

async function main() {
  const args = process.argv.slice(2)
  const opt = (name) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : null }
  const commit = args.includes('--commit')
  const rollback = args.includes('--rollback')
  const seriesPlan = opt('--series')
  const mode = seriesPlan ? 'series' : 'word_count'
  const planPath = seriesPlan ?? opt('--plan') ?? path.join(HERE, 'plan-20261221.json')
  const planFile = JSON.parse(fs.readFileSync(planPath, 'utf8'))
  const planRows = Array.isArray(planFile) ? planFile : planFile.rows
  if (!Array.isArray(planRows) || !planRows.length) throw new Error('계획 행이 없다')
  if (mode === 'word_count' && planRows.some((r) => !Number.isInteger(r.word_count) || r.word_count < 0 || r.word_count_basis?.method !== 'pages@1')) throw new Error('word_count 계획 행 모양이 아니다')
  if (mode === 'series' && planRows.some((r) => !r.series?.id || !Number.isInteger(r.series.order) || (r.series.judged ?? []).length < 2)) throw new Error('series 계획 행 모양이 아니다(판정 둘 필요)')

  const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })
  const current = new Map()
  const ids = planRows.map((r) => r.bundle_id)
  for (let i = 0; i < ids.length; i += 100) {
    const { data, error } = await db.from('play_book_bundles').select('id, book_id, edition_id, revision, status, elements, elements_sha256, reviewed_by, reviewed_at, review_note, updated_at').in('id', ids.slice(i, i + 100))
    if (error) throw new Error(`읽기 실패: ${error.message}`)
    for (const r of data) current.set(r.id, r)
  }

  const tally = { write: 0, unchanged: 0, skip: 0 }
  const skips = {}
  const todo = []
  for (const pr of planRows) {
    const j = judgeRow(current.get(pr.bundle_id), pr, mode, rollback)
    tally[j.action]++
    if (j.action === 'skip') skips[j.reason] = (skips[j.reason] ?? 0) + 1
    if (j.action === 'write') todo.push({ pr, cur: current.get(pr.bundle_id), next: j.next })
  }
  const head = { mode, rollback, commit, plan: path.relative(process.cwd(), planPath), rows: planRows.length, ...tally, skips }
  if (!commit) { console.log(JSON.stringify({ dry_run: true, ...head }, null, 1)); return }

  const stamp = new Date().toISOString().replace(/[:.]/g, '-')
  const backupPath = path.join(HERE, 'backup', `${mode}${rollback ? '-rollback' : ''}-${stamp}.jsonl`)
  fs.mkdirSync(path.dirname(backupPath), { recursive: true })
  let ok = 0
  const failed = []
  for (const { pr, cur, next } of todo) {
    fs.appendFileSync(backupPath, JSON.stringify(cur) + '\n')
    const { data, error } = await db.from('play_book_bundles').update({ elements: next }).eq('id', pr.bundle_id).eq('elements_sha256', pr.elements_sha256_before).select('id')
    if (error || !data || data.length !== 1) { failed.push({ bundle_id: pr.bundle_id, reason: error?.message ?? `rows=${data?.length ?? 0}` }); continue }
    const { data: after, error: e2 } = await db.from('play_book_bundles').select('elements, elements_sha256, status, revision').eq('id', pr.bundle_id).single()
    const fields = fieldsOf(pr, mode)
    const good = !e2 && after.elements_sha256 === pr.elements_sha256_before && bundleSha256(after.elements) === pr.elements_sha256_before && after.status === cur.status && after.revision === cur.revision &&
      Object.entries(fields).every(([k, v]) => rollback ? !(k in after.elements) : sameJson(after.elements[k], v))
    if (good) ok++
    else failed.push({ bundle_id: pr.bundle_id, reason: 'verify_after_failed' })
  }
  console.log(JSON.stringify({ ...head, written_verified: ok, failed, backup: path.relative(process.cwd(), backupPath) }, null, 1))
  if (failed.length) process.exitCode = 1
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((e) => { console.error(e.message); process.exit(1) })
}

// scripts/kids/play-edition.mjs
//
// Play 판(Play 판 · 그림 산책) CLI — /admin/play 「도서 선반」의 「범위 검사·검수 대기로 보내기」와 같은 규칙.
//   pnpm dlx tsx scripts/kids/play-edition.mjs check  <artifact.json>
//   pnpm dlx tsx scripts/kids/play-edition.mjs submit <artifact.json> --actor <제작 계정 uuid> [--commit]
// 검사: LCP Story checkPlayEdition(coverage-gate 토큰화 · Play 핵심 낱말 + 사전 V1 이하 kid_safe=true) + 원문 kids·CC BY.
// 쓰기: --commit 일 때만 play_book_edition_submit RPC(검수 대기 in_review). 같은 내용 재제출은 기존 행(재실행 안전).
// 판 본문은 새로 쓴 글이다 — 원문 문장을 옮기지 않는다. 원고 파일은 scripts/kids/play-editions/ 에 둔다.

import fs from 'node:fs'
import path from 'node:path'

for (const line of fs.readFileSync(path.resolve('apps/web/.env.local'), 'utf8').split('\n')) {
  const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/)
  if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '')
}
const DEV_PROJECT_REF = 'jajenrevcbmrpaliomxv'
const [cmd, file] = process.argv.slice(2)
const argv = process.argv.slice(2)
const commit = argv.includes('--commit')
const actor = argv.includes('--actor') ? argv[argv.indexOf('--actor') + 1] : null
if (!['check', 'submit'].includes(cmd) || !file) {
  console.error('usage: play-edition.mjs check|submit <artifact.json> [--actor <uuid>] [--commit]')
  process.exit(2)
}
const url = process.env.NEXT_PUBLIC_SUPABASE_URL
if (commit && !url.includes(DEV_PROJECT_REF)) { console.error('개발 DB 가 아니면 쓰지 않는다'); process.exit(3) }

const { createClient } = await import('@supabase/supabase-js')
const { checkPlayEdition, playEditionSha256 } = await import('../../packages/library-pipeline/src/story/play-profiles.ts')
const { CONTENT_WORDS, UNIT_WORDS } = await import('../../apps/web/src/app/kids/_data/content-words.ts')
const db = createClient(url, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })

const artifact = JSON.parse(fs.readFileSync(path.resolve(file), 'utf8'))
if (!(artifact.target_unit in UNIT_WORDS)) { console.error(`알 수 없는 유닛: ${artifact.target_unit}`); process.exit(1) }
const { data: book, error } = await db.from('library_books').select('id,title,license,age_band,illustrations').eq('id', artifact.book_id).single()
if (error || !book) { console.error('원문 책을 찾지 못했다'); process.exit(1) }

const candidates = new Set()
for (const text of [...artifact.pages.map((p) => p.text ?? ''), ...artifact.pages.flatMap((p) => p.point ?? [])]) {
  for (const raw of text.toLowerCase().match(/[a-z']+/g) ?? []) {
    const w = raw.replace(/'s$/, '')
    candidates.add(w)
    if (w.endsWith('ies')) candidates.add(w.slice(0, -3) + 'y')
    if (w.endsWith('es')) candidates.add(w.slice(0, -2))
    if (w.endsWith('s')) candidates.add(w.slice(0, -1))
    if (w.endsWith('ed')) { candidates.add(w.slice(0, -2)); candidates.add(w.slice(0, -1)) }
    if (w.endsWith('ing')) { candidates.add(w.slice(0, -3)); candidates.add(w.slice(0, -3) + 'e') }
  }
}
const allowed = new Set(Object.keys(CONTENT_WORDS))
const { data: dict, error: dErr } = await db.from('shared_dictionary').select('word').in('word', [...candidates]).lte('v_level', 1).eq('kid_safe', true)
if (dErr) { console.error(dErr.message); process.exit(1) }
for (const d of dict ?? []) allowed.add(String(d.word).toLowerCase())

const pageCount = Array.isArray(book.illustrations) ? book.illustrations.length : 0
const check = checkPlayEdition(artifact, { allowed, pageCount, license: book.license, ageBand: book.age_band })
const sha = playEditionSha256(artifact)
console.log(`${book.title} · ${artifact.kind} · ${artifact.pages.length}/${pageCount}쪽 · ${check.wordCount}낱말 · sha256 ${sha}`)
console.log(check.passed ? '검사 통과' : `검사 실패:\n  - ${check.issues.join('\n  - ')}`)
if (cmd === 'check' || !check.passed) process.exit(check.passed ? 0 : 1)
if (!actor) { console.error('--actor 필요'); process.exit(2) }
if (!commit) { console.log('dry-run — --commit 으로 검수 대기 등록'); process.exit(0) }
const { data, error: rpcErr } = await db.rpc('play_book_edition_submit', { p_actor: actor, p_book: artifact.book_id, p_kind: artifact.kind, p_unit: artifact.target_unit, p_artifact: artifact, p_hash: sha })
if (rpcErr) { console.error(`저장 실패: ${rpcErr.message}`); process.exit(1) }
console.log(`검수 대기 등록: ${data.id} r${data.revision} status=${data.status}`)

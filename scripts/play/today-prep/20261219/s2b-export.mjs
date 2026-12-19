// scripts/play/today-prep/20261219/s2b-export.mjs
//
// **Play 500 오늘의 책 재료 준비 — 슬라이스 s2b(활성 선정표 stage 2 · book id 첫 글자 8~f) 읽기 전용 내보내기.**
// DB 쓰기·유료 호출 없음. 책마다 최신 원서 꾸러미(edition_id null)의 id·revision·elements_sha256 와
// 글 있는 삽화만 1부터 매긴 쪽(낭독 순번 — slate-directions·book-question-pilot 와 같은 규칙)을 청크로 쓴다.
// 건너뛸 책(이미 질문 있음 · STEM 10 · 과일책 · 승인 · book-question-next/lines/stem · 글 없는 책)은 skipped 로 남긴다.
//
// 실행: node --tls-max-v1.2 scripts/play/today-prep/20261219/s2b-export.mjs --dir <작업 폴더> [--size 8]
// 재실행 안전: 읽기만. --dir 아래 파일만 덮어쓴다.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createClient } from '@supabase/supabase-js'

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../..')
process.loadEnvFile(path.join(repo, 'apps/web/.env.local'))
const args = process.argv.slice(2)
const arg = (n) => { const i = args.indexOf(`--${n}`); return i >= 0 ? args[i + 1] : undefined }
const DIR = path.resolve(arg('dir') ?? '.')
const SIZE = Number(arg('size') ?? 8)
const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })

const read = (rel) => JSON.parse(fs.readFileSync(path.join(repo, rel), 'utf8'))
const ids = (rel) => new Set((read(rel).clips ?? read(rel).directions ?? []).map((c) => c.bookId ?? c.book_id))
const OTHER = {
  stem_ten: ids('scripts/kids/voice/stem-ten-directions.json'),
  question_next: ids('scripts/kids/voice/book-question-next.json'),
  question_lines: ids('scripts/kids/voice/book-question-lines.json'),
  question_stem: ids('scripts/kids/voice/book-question-stem.json'),
  fruit: new Set(['1b061424-e11b-4b1b-955c-c09efff60681']),
}

const { data: books, error } = await db.from('library_books')
  .select('id,title,status,age_band,license,illustrations,curation_metadata')
  .not('curation_metadata->play_slate_p500', 'is', null).order('id')
if (error) throw new Error(error.message)
const mine = books.filter((b) => {
  const s = b.curation_metadata.play_slate_p500
  return s && !('excluded' in s) && s.stage === 2 && /^[89a-f]/.test(b.id)
})
const { data: bundles, error: e2 } = await db.from('play_book_bundles')
  .select('id,book_id,revision,status,elements,elements_sha256,edition_id').in('book_id', mine.map((b) => b.id)).is('edition_id', null)
if (e2) throw new Error(e2.message)

const items = [], skipped = []
for (const b of mine) {
  const rows = bundles.filter((r) => r.book_id === b.id).sort((a, c) => c.revision - a.revision)
  const row = rows[0]
  const base = { bookId: b.id, title: b.title, stage: 2, stem: !!b.curation_metadata.play_slate_p500.stem, type: b.curation_metadata.play_slate_p500.type,
    bundle_id: row?.id ?? null, bundle_revision: row?.revision ?? null, bundle_sha: row?.elements_sha256 ?? null }
  const ills = [...(b.illustrations ?? [])].sort((a, c) => (a.idx ?? 0) - (c.idx ?? 0))
  const texted = ills.filter((i) => i.alt?.trim())
  const why = !row ? 'no_bundle'
    : rows.some((r) => r.status === 'approved') ? 'approved'
    : row.elements?.motto_questions ? 'has_questions'
    : OTHER.stem_ten.has(b.id) ? 'stem_ten'
    : OTHER.fruit.has(b.id) ? 'fruit'
    : OTHER.question_next.has(b.id) ? 'question_next'
    : OTHER.question_lines.has(b.id) || OTHER.question_stem.has(b.id) ? 'has_questions'
    : row.status !== 'draft' ? `bundle_${row.status}`
    : row.elements?.wordless || texted.length <= 1 ? 'wordless'
    : null
  if (why) { skipped.push({ ...base, skipped_reason: why }); continue }
  items.push({ ...base, level: row.elements?.level ?? null, age_band: b.age_band, license: b.license,
    blank_illustrations: ills.filter((i) => !i.alt?.trim()).map((i) => i.idx),
    pages: texted.map((i, n) => ({ page: n + 1, illustration_idx: i.idx, text: i.alt.trim(), image: i.url })) })
}
fs.mkdirSync(DIR, { recursive: true })
for (let i = 0; i < items.length; i += SIZE) {
  fs.writeFileSync(path.join(DIR, `chunk-${String(i / SIZE).padStart(2, '0')}.json`), JSON.stringify({ items: items.slice(i, i + SIZE) }, null, 1) + '\n')
}
fs.writeFileSync(path.join(DIR, 'skipped.json'), JSON.stringify(skipped, null, 1) + '\n')
console.log(`slice s2b: 대상 ${mine.length}권 · 작성 ${items.length}권(${Math.ceil(items.length / SIZE)}청크) · 건너뜀 ${skipped.length}권`)
const by = {}
for (const s of skipped) by[s.skipped_reason] = (by[s.skipped_reason] ?? 0) + 1
console.log('건너뜀 사유', by)

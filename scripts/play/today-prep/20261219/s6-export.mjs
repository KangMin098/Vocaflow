// scripts/play/today-prep/20261219/s6-export.mjs
//
// **Play 500 오늘의 책 재료 준비 — 슬라이스 s6(선정표 보충으로 새로 들어온 20권 — 빈 칸 14·비율 교체 6) 읽기 전용 내보내기.**
// 대상 목록 = scripts/play/curation/runs/20261219-fill/new-books.json(커밋 5f70d6422).
// DB 쓰기·유료 호출 없음. 책마다 최신 원서 꾸러미(edition_id null)의 id·revision·elements_sha256 와
// 글 있는 삽화만 1부터 매긴 쪽(낭독 순번 — slate-directions·book-question-pilot 와 같은 규칙)을 청크로 쓰고,
// --images 를 주면 쪽 삽화를 <dir>/img/<bookId8>/p<쪽>.jpg 로 내려받는다(눈으로 보기용 · 실행 금지 데이터).
// 건너뛸 책(이미 질문 있음 · STEM 10 · 과일책 · 승인 · book-question-next/lines/stem · 글 없는 책)은 skipped 로 남긴다.
//
// 실행: node --tls-max-v1.2 scripts/play/today-prep/20261219/s6-export.mjs --dir <작업 폴더> [--size 7] [--images]
// 재실행 안전: 읽기만. --dir 아래 파일만 덮어쓴다.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createClient } from '@supabase/supabase-js'
import { pageWords } from '../../../kids/voice/queue/publish.mjs'

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../..')
process.loadEnvFile(path.join(repo, 'apps/web/.env.local'))
const args = process.argv.slice(2)
const arg = (n) => { const i = args.indexOf(`--${n}`); return i >= 0 ? args[i + 1] : undefined }
const DIR = path.resolve(arg('dir') ?? '.')
const SIZE = Number(arg('size') ?? 7)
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
const targets = read('scripts/play/curation/runs/20261219-fill/new-books.json').items

const { data: books, error } = await db.from('library_books')
  .select('id,title,status,age_band,license,illustrations,curation_metadata').in('id', targets.map((t) => t.bookId))
if (error) throw new Error(error.message)
const { data: bundles, error: e2 } = await db.from('play_book_bundles')
  .select('id,book_id,revision,status,elements,elements_sha256,edition_id').in('book_id', targets.map((t) => t.bookId)).is('edition_id', null)
if (e2) throw new Error(e2.message)

const items = [], skipped = []
for (const t of targets) {
  const b = books.find((x) => x.id === t.bookId)
  const slate = b?.curation_metadata?.play_slate_p500
  const rows = bundles.filter((r) => r.book_id === t.bookId).sort((a, c) => c.revision - a.revision)
  const row = rows[0]
  const base = { bookId: t.bookId, title: b?.title ?? t.title, stage: Number(slate?.stage ?? t.stage), stem: !!slate?.stem, type: slate?.type ?? t.type,
    bundle_id: row?.id ?? null, bundle_revision: row?.revision ?? null, bundle_sha: row?.elements_sha256 ?? null }
  const ills = [...(b?.illustrations ?? [])].sort((a, c) => (a.idx ?? 0) - (c.idx ?? 0))
  const texted = ills.filter((i) => i.alt?.trim())
  const why = !b ? 'no_book'
    : !slate || 'excluded' in slate ? 'not_in_slate'
    : !row ? 'no_bundle'
    : rows.some((r) => r.status === 'approved') ? 'approved'
    : row.elements?.motto_questions ? 'has_questions'
    : OTHER.stem_ten.has(t.bookId) ? 'stem_ten'
    : OTHER.fruit.has(t.bookId) ? 'fruit'
    : OTHER.question_next.has(t.bookId) ? 'question_next'
    : OTHER.question_lines.has(t.bookId) || OTHER.question_stem.has(t.bookId) ? 'has_questions'
    : row.status !== 'draft' ? `bundle_${row.status}`
    : row.elements?.wordless || texted.length <= 1 ? 'wordless'
    : null
  if (why) { skipped.push({ ...base, skipped_reason: why }); continue }
  if (row.elements_sha256 !== t.bundle_sha || row.revision !== t.bundle_revision) console.log(`주의 ${t.title}: new-books.json 꾸러미 sha/revision 과 DB 최신이 다르다 — DB 값을 쓴다`)
  const lastText = ills.map((i) => !!i.alt?.trim()).lastIndexOf(true)
  items.push({ ...base, level: row.elements?.level ?? null, age_band: b.age_band, license: b.license,
    blank_illustrations: ills.filter((i) => !i.alt?.trim()).map((i) => i.idx),
    needs_v2_numbering: ills.slice(0, lastText).some((i) => !i.alt?.trim()),
    pages: texted.map((i, n) => ({ page: n + 1, illustration_idx: i.idx, text: i.alt.trim(), words: pageWords(i.alt.trim()), image: i.url })) })
}
fs.mkdirSync(DIR, { recursive: true })
for (let i = 0; i < items.length; i += SIZE) {
  fs.writeFileSync(path.join(DIR, `chunk-${String(i / SIZE).padStart(2, '0')}.json`), JSON.stringify({ items: items.slice(i, i + SIZE) }, null, 1) + '\n')
}
fs.writeFileSync(path.join(DIR, 'skipped.json'), JSON.stringify(skipped, null, 1) + '\n')
console.log(`slice s6: 대상 ${targets.length}권 · 작성 ${items.length}권(${Math.ceil(items.length / SIZE)}청크) · 건너뜀 ${skipped.length}권`)
const by = {}
for (const s of skipped) by[s.skipped_reason] = (by[s.skipped_reason] ?? 0) + 1
console.log('건너뜀 사유', by)

if (args.includes('--images')) {
  let n = 0
  for (const it of items) {
    const d = path.join(DIR, 'img', it.bookId.slice(0, 8))
    fs.mkdirSync(d, { recursive: true })
    for (const p of it.pages) {
      const f = path.join(d, `p${String(p.page).padStart(2, '0')}.jpg`)
      if (fs.existsSync(f)) continue
      const res = await fetch(p.image)
      if (!res.ok) { console.log(`그림 실패 ${it.title} p${p.page}: ${res.status}`); continue }
      fs.writeFileSync(f, Buffer.from(await res.arrayBuffer())); n++
    }
  }
  console.log(`그림 내려받음 ${n}장`)
}

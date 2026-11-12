// scripts/lcp/book-refetch-compare.mjs
//
// R0 Cycle 7 — source_fetched_at 미상(underivable) 발행 도서의 원문 재수집 대조(읽기 전용).
//   각 책: 공개 원문 재수집(기존 ingest) → normalizeBook → segmentBook → 챕터 본문 sha256
//   (store_content_chunk 와 동일: encode(digest(content,'sha256'),'hex')) → library_chapters_master.content_hash 와 위치별 대조.
//   DB 는 SELECT 만 한다. 결과는 --out JSON 에 책마다 즉시 기록(재실행 시 이미 판정된 책은 건너뜀).
//   요청 간격 ≥ 1.2초(전역 fetch 스로틀) · User-Agent 는 기존 ingest 의 일반 문자열.
//
// 실행(main worktree 에서, env 주입): DOTENV_REQ=<dotenv/config.js> node <AI-Control>/bin/qa-withenv.mjs --dotenv .env.local --
//        <worktree>/node_modules/.bin/tsx <worktree>/scripts/lcp/book-refetch-compare.mjs --out <json>

import fs from 'node:fs'
import { createHash } from 'node:crypto'

const outArg = process.argv.indexOf('--out')
const outPath = outArg >= 0 ? process.argv[outArg + 1] : null
if (!outPath) {
  console.error('usage: book-refetch-compare.mjs --out <json>')
  process.exit(2)
}
if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
  console.error('DB env 없음(값 비출력)')
  process.exit(2)
}

// 전역 fetch 스로틀 — 모든 외부 요청 사이 최소 1.2초
const MIN_GAP_MS = 1200
const realFetch = globalThis.fetch
let last = 0
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const supaHost = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL).host
globalThis.fetch = async (input, init) => {
  const url = typeof input === 'string' ? input : input.url ?? String(input)
  if (!url.includes(supaHost)) {
    const wait = last + MIN_GAP_MS - Date.now()
    if (wait > 0) await sleep(wait)
    last = Date.now()
  }
  return realFetch(input, init)
}

const { createClient } = await import('@supabase/supabase-js')
const { ingestFromStandardEbooks, ingestFromGutenberg, normalizeBook, segmentBook } = await import(
  '@vocaflow/library-pipeline'
)
const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
})

const { data: books, error } = await db
  .from('library_books')
  .select('id, source, source_id, source_url, title, chapter_count')
  .eq('status', 'published')
  .is('source_fetched_at', null)
  .eq('curation_metadata->lineage->>source_fetched_at_status', 'underivable')
  .order('id')
if (error) throw new Error(error.message)

const out = fs.existsSync(outPath) ? JSON.parse(fs.readFileSync(outPath, 'utf8')) : { run: 'book_refetch_20261112', books: {} }
const save = () => fs.writeFileSync(outPath, JSON.stringify(out, null, 1))
console.log(`[refetch] targets=${books.length} done=${Object.keys(out.books).length}`)

const sha = (s) => createHash('sha256').update(s, 'utf8').digest('hex')
let i = 0
for (const b of books) {
  i++
  if (out.books[b.id] && out.books[b.id].outcome !== 'source_unavailable') continue
  const { data: chs, error: ce } = await db
    .from('library_chapters_master')
    .select('chapter_idx, content_hash')
    .eq('library_book_id', b.id)
    .order('chapter_idx')
  if (ce) throw new Error(ce.message)
  const stored = chs.map((c) => c.content_hash)
  const rec = { title: b.title, source: b.source, source_id: b.source_id, stored_chapters: stored.length }
  const fetchedAt = new Date().toISOString()
  rec.fetched_at = fetchedAt
  try {
    const raw = b.source === 'standard_ebooks'
      ? await ingestFromStandardEbooks(b.source_id)
      : b.source === 'gutenberg'
        ? await ingestFromGutenberg(b.source_id)
        : (() => { throw new Error(`unsupported source ${b.source}`) })()
    const chapters = segmentBook(normalizeBook(raw))
    const fetched = chapters.map((c) => sha(c.content))
    rec.fetched_chapters = fetched.length
    let pos = 0
    for (let k = 0; k < Math.min(stored.length, fetched.length); k++) if (stored[k] === fetched[k]) pos++
    const fset = new Set(fetched)
    const anyPos = stored.filter((h) => fset.has(h)).length
    rec.positional_match = pos
    rec.set_match = anyPos
    if (stored.length > 0 && pos === stored.length && fetched.length === stored.length) rec.outcome = 'match_all'
    else if (anyPos > 0) rec.outcome = 'partial'
    else rec.outcome = 'mismatch'
    if (rec.outcome !== 'match_all') {
      const reasons = []
      if (fetched.length !== stored.length) reasons.push(`chapter_count ${stored.length}->${fetched.length}`)
      if (anyPos !== pos) reasons.push('order_shift')
      reasons.push(`content_diff ${stored.length - anyPos}/${stored.length}`)
      rec.reason = reasons.join('; ')
    }
  } catch (e) {
    rec.outcome = 'source_unavailable'
    rec.reason = e instanceof Error ? e.message.slice(0, 200) : String(e).slice(0, 200)
  }
  out.books[b.id] = rec
  save()
  console.log(`[${i}/${books.length}] ${rec.outcome} ${b.source_id}${rec.reason ? ' — ' + rec.reason : ''}`)
}
const counts = {}
for (const r of Object.values(out.books)) counts[r.outcome] = (counts[r.outcome] ?? 0) + 1
out.counts = counts
save()
console.log('[refetch] counts', JSON.stringify(counts))

// scripts/play/bundle/series/gather.mjs
// 계약 판 8 §22 — 묶음 제안 재료 모으기. 스냅샷(word-count/export.mjs)과 낱말 수 계획에서 꾸러미 책마다
// 제목·글쓴이·그린이·출판·분류·설명·원천·낱말 수·섬을 한 줄로 모은다. DB 를 읽거나 쓰지 않는다(본문은 담지 않는다).
//   node scripts/play/bundle/series/gather.mjs <snapshot.json> <word-count-plan.json> <books.json>
import fs from 'node:fs'

const [snapPath, wcPath, outPath] = process.argv.slice(2)
if (!outPath) { console.error('사용: gather.mjs <snapshot.json> <word-count-plan.json> <books.json>'); process.exit(2) }
const snap = JSON.parse(fs.readFileSync(snapPath, 'utf8'))
const wc = new Map(JSON.parse(fs.readFileSync(wcPath, 'utf8')).rows.map((r) => [r.bundle_id, r]))
const books = new Map(snap.books.map((b) => [b.id, b]))
const cat = new Map(snap.catalog.map((c) => [c.imported_book_id, c]))

const list = (v) => (Array.isArray(v) ? v : v ? [v] : []).map((x) => (typeof x === 'string' ? x : x?.name ?? x?.slug ?? '')).filter(Boolean)
const out = snap.bundles.map((b) => {
  const bk = books.get(b.book_id) ?? {}
  const c = cat.get(b.book_id) ?? {}
  const m = c.curation_meta ?? {}
  const sw = m.storyweaver ?? bk.curation_metadata?.storyweaver ?? {}
  return {
    bundle_id: b.id,
    book_id: b.book_id,
    elements_sha256_before: b.elements_sha256,
    title: bk.title ?? c.title ?? null,
    author: bk.author ?? null,
    catalog_author: c.author ?? null,
    authors: list(sw.authors),
    attribution_authors: list(bk.curation_metadata?.publication_attribution?.authors),
    credit: typeof bk.curation_metadata?.publication_attribution?.credit === 'string' ? bk.curation_metadata.publication_attribution.credit.slice(0, 400) : null,
    illustrators: [...new Set([...list(sw.illustrators), ...list(m.illustrators), ...list(m.illustrator)])],
    publisher: (typeof sw.publisher === 'string' ? sw.publisher : sw.publisher?.name) ?? m.publisher ?? null,
    categories: list(sw.categories),
    source: bk.source ?? c.source ?? null,
    source_id: bk.source_id ?? c.source_id ?? null,
    description: c.description ?? null,
    level: Number.isInteger(b.elements?.level) ? b.elements.level : null,
    word_count: wc.get(b.id)?.word_count ?? null,
  }
})
fs.writeFileSync(outPath, JSON.stringify(out, null, 1) + '\n')
console.log(JSON.stringify({ books: out.length, with_catalog: out.filter((x) => x.catalog_author !== null).length }))

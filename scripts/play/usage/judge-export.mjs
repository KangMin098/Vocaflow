// scripts/play/usage/judge-export.mjs
// 쓰임 판정 개발 확정(PLAY_METHOD_ALIGNMENT_DESIGN 끝 「보완」 2) — 두 AI 판정용 청크를 만든다. 읽기만(스냅샷 파일) · 재실행 안전.
// 대상 차례(지시 B2): 낭독이 있는 책 → 음성 대기열에 든 책 → 섬 1 책. 초안(play_usage) 칸이 있는 책만.
// 사용: node scripts/play/usage/judge-export.mjs <snapshot.json(word-count/export.mjs)> <queue.json> <out-dir> [--chunk 15]
// 청크에는 책 본문(쪽 글)이 들어가므로 out-dir 은 저장소 밖(스크래치)에 둔다.
import fs from 'node:fs'
import path from 'node:path'

const [snapFile, queueFile, outDir] = process.argv.slice(2)
if (!snapFile || !queueFile || !outDir) { console.error('사용: judge-export.mjs <snapshot> <queue.json> <out-dir> [--chunk N]'); process.exit(2) }
const ci = process.argv.indexOf('--chunk')
const size = ci > 0 ? Number(process.argv[ci + 1]) : 15
const KINDS = ['walk', 'aloud', 'read', 'play_edition']

const snap = JSON.parse(fs.readFileSync(snapFile, 'utf8'))
const queue = JSON.parse(fs.readFileSync(queueFile, 'utf8'))
const queued = new Set(queue.items.filter((i) => i.state === 'queued' || i.state === 'fix').flatMap((i) => (i.segments ?? []).map((s) => s.book_id)).filter(Boolean))

const latest = new Map()
for (const b of snap.bundles) if (b.edition_id == null && (!latest.has(b.book_id) || b.revision > latest.get(b.book_id).revision)) latest.set(b.book_id, b)
const books = new Map(snap.books.map((b) => [b.id, b]))
const cat = new Map()
for (const c of snap.catalog) if (c.imported_book_id && !cat.has(c.imported_book_id)) cat.set(c.imported_book_id, c)

export function tierOf(el, bookId) {
  if (el.narration_v2) return 1
  if (queued.has(bookId)) return 2
  if (Number(el.level) === 1) return 3
  return 0
}

const rows = []
for (const [bookId, row] of latest) {
  const el = row.elements ?? {}
  const tier = tierOf(el, bookId)
  const c = cat.get(bookId)
  const u = c?.curation_meta?.play_usage
  if (!tier || !u || !KINDS.some((k) => u[k])) continue
  const bk = books.get(bookId)
  const pages = (Array.isArray(bk?.illustrations) ? bk.illustrations : []).map((p, i) => ({ page: i, text: typeof p?.alt === 'string' ? p.alt : '' }))
  const draft = Object.fromEntries(KINDS.filter((k) => u[k]).map((k) => [k, { bands: u[k].bands, mode: u[k].mode ?? null, status: u[k].status, reason: u[k].reason ?? null }]))
  rows.push({
    book_id: bookId, catalog_id: c.id, title: bk?.title ?? c.title, tier,
    island: Number.isInteger(Number(el.level)) ? Number(el.level) : null,
    word_count: typeof el.word_count === 'number' ? el.word_count : null,
    basis: u.basis ?? null, flags: u.flags ?? [], drafted_at: u.drafted_at ?? null,
    draft, pages,
  })
}
rows.sort((a, b) => a.tier - b.tier || (a.island ?? 9) - (b.island ?? 9) || a.title.localeCompare(b.title))
fs.mkdirSync(outDir, { recursive: true })
let n = 0
for (let i = 0; i < rows.length; i += size) {
  n++
  fs.writeFileSync(path.join(outDir, `chunk-${String(n).padStart(2, '0')}.json`), JSON.stringify({ chunk: n, books: rows.slice(i, i + size) }, null, 1))
}
const byTier = rows.reduce((a, r) => ({ ...a, [r.tier]: (a[r.tier] ?? 0) + 1 }), {})
console.log(JSON.stringify({ books: rows.length, byTier, chunks: n, outDir }))

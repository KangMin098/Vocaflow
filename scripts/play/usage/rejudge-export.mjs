// scripts/play/usage/rejudge-export.mjs
// 갈린 칸 다시 판정(2026-12-21 2차 지시 C4) — 앞선 계획(plan-*.json)의 disagreed 칸만 남긴 청크를 만든다. 읽기만 · 재실행 안전.
// 사용: node scripts/play/usage/rejudge-export.mjs <out-dir> <old-chunks-dir>... -- <plan.json>...
// 청크는 책 본문을 담으므로 out-dir 은 저장소 밖(스크래치).
import fs from 'node:fs'
import path from 'node:path'

const args = process.argv.slice(2)
const sep = args.indexOf('--')
const [outDir, ...chunkDirs] = args.slice(0, sep)
const plans = args.slice(sep + 1)
const books = new Map()
for (const d of chunkDirs) for (const f of fs.readdirSync(d).filter((x) => /^chunk-\d+\.json$/.test(x))) for (const b of JSON.parse(fs.readFileSync(path.join(d, f), 'utf8')).books) books.set(b.book_id, b)
const out = [], prior = []
for (const p of plans) for (const r of JSON.parse(fs.readFileSync(p, 'utf8')).rows) {
  const kinds = (r.agreement.disagreed ?? []).map((d) => d.kind)
  if (!kinds.length) continue
  const b = books.get(r.book_id)
  if (!b) { console.error(`청크에 없음 ${r.book_id}`); continue }
  if ((b.drafted_at ?? null) !== (r.drafted_at ?? null)) { console.error(`초안 바뀜 ${r.title}`); continue }
  out.push({ ...b, draft: Object.fromEntries(kinds.map((k) => [k, b.draft[k]])) })
  prior.push({ book_id: r.book_id, catalog_id: r.catalog_id, title: r.title, drafted_at: r.drafted_at, agreement: r.agreement })
}
fs.mkdirSync(outDir, { recursive: true })
fs.writeFileSync(path.join(outDir, 'chunk-01.json'), JSON.stringify({ chunk: 1, books: out.slice(0, Math.ceil(out.length / 2)) }, null, 1))
fs.writeFileSync(path.join(outDir, 'chunk-02.json'), JSON.stringify({ chunk: 2, books: out.slice(Math.ceil(out.length / 2)) }, null, 1))
fs.writeFileSync(path.join(outDir, 'prior.json'), JSON.stringify(prior, null, 1))
console.log(JSON.stringify({ books: out.length, kinds: out.reduce((a, b) => a + Object.keys(b.draft).length, 0) }))

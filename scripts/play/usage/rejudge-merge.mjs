// scripts/play/usage/rejudge-merge.mjs
// 갈린 칸 다시 판정 합치기(2026-12-21 2차 C4) — 앞선 일치 칸(entries)은 그대로 두고, 다시 판정한 칸만 두 AI 일치 여부로 바꾼다.
// 결과는 merge-apply.mjs 가 읽는 계획 파일 꼴({ rows:[{ book_id, catalog_id, title, drafted_at, agreement }] }) — 쓰기는 merge-apply 로.
//   node scripts/play/usage/rejudge-merge.mjs <rejudge-dir(chunks·prior.json)> <j1-dir> <j1-model> <j2-dir> <j2-model> <out-plan.json>
// 그래도 갈린 칸은 disagreed 에 새 까닭으로 남는다(round 2 표시). 읽기만 · 재실행 안전.
import fs from 'node:fs'
import path from 'node:path'
import { mergeBook } from './merge-apply.mjs'

export function combine(prior, fresh) {
  const entries = { ...prior.entries, ...fresh.entries }
  const disagreed = (fresh.disagreed ?? []).map((d) => ({ ...d, round: 2 }))
  return { ...fresh, entries, ...(disagreed.length ? { disagreed } : { disagreed: undefined }), rounds: 2 }
}

function main() {
  const [dir, j1Dir, j1Model, j2Dir, j2Model, out] = process.argv.slice(2)
  if (!out) { console.error('사용: rejudge-merge.mjs <dir> <j1-dir> <j1-model> <j2-dir> <j2-model> <out-plan.json>'); process.exit(2) }
  const read = (d, n) => JSON.parse(fs.readFileSync(path.join(d, n), 'utf8'))
  const prior = new Map(read(dir, 'prior.json').map((r) => [r.book_id, r]))
  const at = new Date().toISOString()
  const rows = []
  for (const f of fs.readdirSync(dir).filter((x) => /^chunk-\d+\.json$/.test(x))) {
    const n = f.match(/\d+/)[0]
    const c = read(dir, f)
    const a1 = new Map(read(j1Dir, `answer-${n}.json`).books.map((b) => [b.book_id, b]))
    const a2 = new Map(read(j2Dir, `answer-${n}.json`).books.map((b) => [b.book_id, b]))
    for (const b of c.books) {
      const p = prior.get(b.book_id)
      const fresh = mergeBook(b, a1.get(b.book_id), a2.get(b.book_id), [j1Model, j2Model], at)
      const agreement = JSON.parse(JSON.stringify(combine(p.agreement, fresh)))
      rows.push({ book_id: b.book_id, catalog_id: p.catalog_id, title: p.title, drafted_at: p.drafted_at, agreement })
    }
  }
  fs.writeFileSync(out, JSON.stringify({ made_at: at, judges: [j1Model, j2Model], round: 2, rows }, null, 1))
  const s = {}
  for (const r of rows) {
    for (const k of Object.keys(r.agreement.entries)) s[`${k}:agreed`] = (s[`${k}:agreed`] ?? 0) + 1
    for (const d of r.agreement.disagreed ?? []) s[`${d.kind}:still_disagreed`] = (s[`${d.kind}:still_disagreed`] ?? 0) + 1
  }
  console.log(JSON.stringify({ books: rows.length, ...s }))
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'))) main()

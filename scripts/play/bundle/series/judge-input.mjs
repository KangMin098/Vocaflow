// scripts/play/bundle/series/judge-input.mjs
// 계약 판 8 §22 — 판정 입력 만들기. 제안(proposals)과 책 재료(gather.mjs 결과)를 합쳐 판정자가 원문 근거(글쓴이·그린이·판권 표기·설명)를
// 직접 볼 수 있게 한 파일로 낸다. 판정자는 제안자의 판단을 복제하지 않도록 why 를 「제안 까닭」으로만 보인다. DB 를 읽거나 쓰지 않는다.
//   node scripts/play/bundle/series/judge-input.mjs <books.json> <proposals.json> <judge-input.json>
import fs from 'node:fs'

const [booksPath, propPath, outPath] = process.argv.slice(2)
if (!outPath) { console.error('사용: judge-input.mjs <books.json> <proposals.json> <judge-input.json>'); process.exit(2) }
const books = new Map(JSON.parse(fs.readFileSync(booksPath, 'utf8')).map((b) => [b.book_id, b]))
const prop = JSON.parse(fs.readFileSync(propPath, 'utf8'))

const series = prop.proposals.map((p) => ({
  series_id: p.series_id,
  kind: p.kind,
  name: p.name,
  proposed_order_basis: p.order_basis,
  members: p.members.map((m) => {
    const b = books.get(m.book_id) ?? {}
    return {
      book_id: m.book_id,
      proposed_order: m.order,
      title: b.title,
      source: b.source,
      authors_all: [...new Set([...(b.attribution_authors ?? []), ...(b.authors ?? []), ...(b.author ? [b.author] : [])])],
      illustrators: b.illustrators ?? [],
      publisher: b.publisher,
      categories: b.categories ?? [],
      credit_line: b.credit,
      description: b.description,
      island_level: b.level,
      word_count: b.word_count,
      proposal_reason: m.why,
    }
  }),
}))
const doc = { schema: 'vocaflow/play-series-judge-input@1', proposals_file: 'scripts/play/bundle/series/proposals-20261221.json', series_count: series.length, series }
fs.writeFileSync(outPath, JSON.stringify(doc, null, 1) + '\n')
console.log(JSON.stringify({ series: series.length, members: series.reduce((s, x) => s + x.members.length, 0) }))

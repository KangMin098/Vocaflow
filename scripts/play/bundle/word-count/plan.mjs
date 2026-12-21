// scripts/play/bundle/word-count/plan.mjs
// 계약 판 8 §21 — 두 셈(count-node.mjs · count.py)이 일치한 꾸러미만 계획에 넣는다. DB 를 읽거나 쓰지 않는다.
//   node scripts/play/bundle/word-count/plan.mjs <snapshot.json> <pages.json> <counts-node.json> <counts-py.json> <plan.json>
// 계획 행: { bundle_id, book_id, revision, status, elements_sha256_before, word_count, word_count_basis }.
// elements_sha256_before = 스냅샷 시점의 저장 해시(apply.mjs 가 적용 직전에 다시 대조한다).
import fs from 'node:fs'

const [snapPath, pagesPath, nodePath, pyPath, outPath] = process.argv.slice(2)
if (!outPath) { console.error('사용: plan.mjs <snapshot> <pages> <counts-node> <counts-py> <plan.json>'); process.exit(2) }
const snap = JSON.parse(fs.readFileSync(snapPath, 'utf8'))
const pages = new Map(JSON.parse(fs.readFileSync(pagesPath, 'utf8')).map((p) => [p.bundle_id, p]))
const cNode = JSON.parse(fs.readFileSync(nodePath, 'utf8'))
const cPy = JSON.parse(fs.readFileSync(pyPath, 'utf8'))
const countedAt = snap.exported_at

const rows = []
const mismatched = []
const editions = []
const byLevel = {}
const excludedReasons = {}
let excludedPages = 0
for (const b of snap.bundles) {
  const p = pages.get(b.id)
  if (b.edition_id) { editions.push({ bundle_id: b.id, edition_id: b.edition_id }); continue }
  const a = cNode[b.id]
  const c = cPy[b.id]
  if (!p || !Number.isInteger(a) || a !== c) { mismatched.push({ bundle_id: b.id, title: p?.title ?? null, node: a ?? null, python: c ?? null }); continue }
  for (const e of p.excluded) excludedReasons[e.reason] = (excludedReasons[e.reason] ?? 0) + 1
  excludedPages += p.excluded.length
  const basis = { method: 'pages@1', pages: p.page_total - p.excluded.length, excluded: p.excluded.map((e) => e.idx), counts: [a, c], counted_at: countedAt }
  if (p.wordless) basis.wordless = true
  const level = Number.isInteger(b.elements?.level) ? String(b.elements.level) : 'none'
  const d = (byLevel[level] ??= { books: 0, wordless: 0, words: [] })
  d.books++
  if (p.wordless) d.wordless++
  else d.words.push(a)
  rows.push({ bundle_id: b.id, book_id: b.book_id, title: p.title, revision: b.revision, status: b.status, elements_sha256_before: b.elements_sha256, word_count: p.wordless ? 0 : a, word_count_basis: basis })
}

const q = (arr, f) => { if (!arr.length) return null; const s = [...arr].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(f * s.length))] }
const distribution = Object.fromEntries(Object.entries(byLevel).sort().map(([k, v]) => [k, { books: v.books, wordless: v.wordless, min: q(v.words, 0), p25: q(v.words, 0.25), median: q(v.words, 0.5), p75: q(v.words, 0.75), max: v.words.length ? Math.max(...v.words) : null }]))

const plan = {
  schema: 'vocaflow/play-word-count-plan@1',
  method: 'pages@1',
  snapshot_at: countedAt,
  rule_changes: [
    '셈 2 정규식 [A-Za-z0-9] → [^\\W_](유니코드 글자·숫자): Graça·Nhây·Yūrei 같은 이름이 둘로 쪼개져 셈 1과 어긋났다.',
    '셈 1: 공백 조각 안에서도 글자·숫자·\'·- 가 아닌 문자에서 나눈다(띄어쓰기 빠진 원문 「art.A」·「mind—she」·「me,"said」·「4/13」). 첫 규칙(공백 조각 하나 = 한 낱말)은 94권에서 셈 2와 어긋났다.',
    '두 셈 모두 NFC 정규화 후 센다. \' 또는 - 가 둘 이상 이어지면(「pumpkin--and」) 나눈다.',
    '제목 쪽은 0번 쪽의 글이 제목과 같을 때만 뺀다(뒤쪽의 같은 글은 되풀이 문장으로 센다).',
  ],
  summary: {
    rows: snap.bundles.length,
    agreed: rows.length,
    mismatched: mismatched.length,
    edition_rows_skipped: editions.length,
    wordless: rows.filter((r) => r.word_count_basis.wordless).length,
    excluded_pages: excludedPages,
    excluded_by_reason: excludedReasons,
    by_status: rows.reduce((m, r) => ({ ...m, [r.status]: (m[r.status] ?? 0) + 1 }), {}),
    distribution_by_level: distribution,
  },
  mismatched,
  editions,
  rows,
}
fs.writeFileSync(outPath, JSON.stringify(plan, null, 1) + '\n')
console.log(JSON.stringify(plan.summary, null, 1))

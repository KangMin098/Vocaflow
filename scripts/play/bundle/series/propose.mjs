// scripts/play/bundle/series/propose.mjs
// 계약 판 8 §22 — 묶음 제안(판정 전). gather.mjs 결과에서 규칙으로 제안을 만든다. DB 를 읽거나 쓰지 않는다.
//   node scripts/play/bundle/series/propose.mjs <books.json> <proposals.json>
//
// 규칙(우선순위 차례 — 한 책은 한 묶음에만 든다. 앞 규칙에 든 책은 뒤 규칙 후보에서 빠진다):
//   1. hero   — 제목에 같은 이름의 주인공이 나오고 글쓴이(또는 전래 원천)가 같은 책. 이름 목록은 HEROES(제목 전수에서 두 번 이상 나온 이름 중
//               같은 원천·같은 글쓴이인 것만). 다른 글쓴이의 같은 이름(Amara·Aku·Ann)은 다른 인물이라 넣지 않는다.
//   2. author — 첫 글쓴이(판권 표기 authors[0] → StoryWeaver authors[0] → library_books.author 첫 이름)가 같은 책이 서로 다른 작품으로 2권 이상.
//               플랫폼 이름(African Storybook)·「… folktale」은 글쓴이가 아니라 뺀다. 단체가 글쓴이로 표기된 시리즈(Little Zebra Books 등)는 넣고 why 에 적는다.
//   3. theme  — 남은 책 중 제목이 좁은 한 주제를 분명히 나누는 것만(THEMES 정규식). 넓은 주제(동물·가족 등)는 만들지 않는다.
// 같은 작품의 다른 원천 사본(제목 정규화가 같은 책)은 한 작품으로 세고, 차례에서 서로 붙여 둔다.
// 차례: 원천 차례를 아는 경우가 없어(카탈로그에 시리즈 번호 칸 없음) 낱말 수가 적은 책부터(같으면 제목 차례).
import fs from 'node:fs'

const [inPath, outPath] = process.argv.slice(2)
if (!outPath) { console.error('사용: propose.mjs <books.json> <proposals.json>'); process.exit(2) }
const books = JSON.parse(fs.readFileSync(inPath, 'utf8'))

const fold = (s) => (s ?? '').normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[‘’]/g, "'")
const slug = (s) => fold(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
/** 같은 작품 판별용 제목 열쇠 — 문장 부호·되풀이 낱말(Sister! Sister!)·철자 변이(Aeroplanes/Airplanes)를 맞춘다. */
const names = (b) => new Set([...(b.attribution_authors ?? []), ...(b.authors ?? []), ...(b.author ?? '').split(/,|&| and /)].map((n) => slug(n)).filter(Boolean))
/** 같은 작품: 제목 열쇠가 같고, 글쓴이 표기가 둘 다 있으면 한 사람 이상 겹친다(「The race」 전래 ≠ 「The Race」 Kanchan Bannerjee). */
function sameWork(a, b) {
  if (workKey(a.title) !== workKey(b.title)) return false
  const x = names(a)
  const y = names(b)
  return !x.size || !y.size || [...x].some((n) => y.has(n))
}
const workKey = (t) => fold(t).toLowerCase().replace(/\\'/g, "'").replace(/aeroplane/g, 'airplane').replace(/[^a-z0-9 ]+/g, ' ').split(/\s+/).filter(Boolean).filter((w, i, a) => w !== a[i - 1]).join(' ')

const HEROES = [
  { slug: 'anansi', name: 'Anansi', re: /\banansi\b/i, why: '제목의 주인공 Anansi(가나 전래 이야기, 같은 원천 African Storybook)' },
  { slug: 'sister-sister', name: 'Sister! Sister!', re: /^sister[!,]?\s+(sister[!,]?\s+)?(why|where)\b/i, why: '제목 「Sister! Sister! …?」 — Roopa Pai 의 같은 두 자매 질문 시리즈' },
  { slug: 'cat-and-dog', name: 'Cat & Dog', re: /^cat\s*&\s*dog\b/i, why: '제목의 주인공 Cat & Dog(Leisink, Biblionef 시리즈)' },
]
const NOT_AUTHOR = /^(african storybook|.*folk ?tale.*|folktale|unknown|anonymous)$/i
const ORG_AUTHOR = /(books|reading|room to read|komar rien komar cheh|ubongo|cambodia|library|teachers|school|students|alliance|group|rescue|initiative)/i
const THEMES = [
  { slug: 'counting', name: 'Counting', re: /\b(count|counting|how many)\b|\bone fruit, two fruits\b/i, why: '제목이 수 세기를 다룬다' },
  { slug: 'colours', name: 'Colours and Rainbows', re: /\b(colou?rs?|rainbow)\b/i, why: '제목이 색·무지개를 다룬다' },
  { slug: 'birthday', name: 'Birthdays', re: /\bbirthday\b/i, why: '제목이 생일을 다룬다' },
  { slug: 'alphabet', name: 'Alphabet Books', re: /\balphabet\b/i, why: '제목이 알파벳 책이다' },
]

function primaryAuthor(b) {
  const first = b.attribution_authors?.[0] ?? b.authors?.[0] ?? (b.author ?? '').split(/,|&| and /)[0]
  const name = (first ?? '').replace(/\s+/g, ' ').trim()
  return name && !NOT_AUTHOR.test(name) ? name : null
}

const taken = new Set()
const proposals = []
function addSeries(kind, s, name, members, whyOf) {
  if (!s) return
  // 같은 작품의 다른 원천 사본도 함께 넣는다(사본마다 글쓴이 표기가 달라 한쪽만 들어가는 것을 막는다)
  const withTwins = books.filter((b) => members.some((m) => sameWork(m, b)))
  const free = withTwins.filter((b) => !taken.has(b.book_id))
  const groupsList = []
  for (const b of free) { const g = groupsList.find((gr) => sameWork(gr[0], b)); if (g) g.push(b); else groupsList.push([b]) }
  if (groupsList.length < 2) return
  // 작품별로 묶어 낱말 수가 가장 적은 사본 기준으로 차례
  const ordered = groupsList.map((g) => g.sort((a, c) => (a.word_count ?? 1e9) - (c.word_count ?? 1e9) || a.source.localeCompare(c.source)))
    .sort((a, c) => (a[0].word_count ?? 1e9) - (c[0].word_count ?? 1e9) || a[0].title.localeCompare(c[0].title)).flat()
  const out = ordered.map((b, i) => {
    const twin = ordered.filter((x) => x !== b && sameWork(x, b))
    const extra = twin.length ? ` · 같은 작품의 다른 원천 사본(${twin.map((x) => x.source).join(', ')})` : ''
    return { book_id: b.book_id, bundle_id: b.bundle_id, title: b.title, source: b.source, author: primaryAuthor(b), level: b.level, word_count: b.word_count, order: i + 1, why: whyOf(b) + extra }
  })
  for (const b of free) taken.add(b.book_id)
  proposals.push({ series_id: `${kind}:${s}`, kind, name, order_basis: 'word_count_asc', members: out })
}

for (const h of HEROES) addSeries('hero', h.slug, h.name, books.filter((b) => h.re.test(fold(b.title))), () => h.why)

const byAuthor = new Map()
for (const b of books) {
  const a = primaryAuthor(b)
  if (!a) continue
  const k = slug(a)
  if (!byAuthor.has(k)) byAuthor.set(k, { name: a, list: [] })
  byAuthor.get(k).list.push(b)
}
for (const [k, v] of [...byAuthor.entries()].sort((a, c) => c[1].list.length - a[1].list.length || a[0].localeCompare(c[0]))) {
  const org = ORG_AUTHOR.test(v.name)
  addSeries('author', k, v.name, v.list, () => (org ? `글쓴이 표기가 단체(${v.name}) — 같은 단체 시리즈` : `첫 글쓴이 ${v.name}`))
}

for (const t of THEMES) addSeries('theme', t.slug, t.name, books.filter((b) => t.re.test(fold(b.title))), () => t.why)

const doc = {
  schema: 'vocaflow/play-series-proposals@1',
  generated_from: 'scripts/play/bundle/series/propose.mjs',
  rules: ['hero > author > theme, 한 책은 한 묶음', 'author = 첫 글쓴이, 플랫폼·전래 표기 제외', '같은 작품 다른 원천 사본은 한 작품으로 세고 붙여 둔다', '차례 = 원천 차례 정보 없음 → 낱말 수 적은 책부터'],
  summary: {
    series: proposals.length,
    by_kind: proposals.reduce((m, p) => ({ ...m, [p.kind]: (m[p.kind] ?? 0) + 1 }), {}),
    member_books: proposals.reduce((s, p) => s + p.members.length, 0),
    books_total: books.length,
  },
  proposals,
}
fs.writeFileSync(outPath, JSON.stringify(doc, null, 1) + '\n')
console.log(JSON.stringify(doc.summary))

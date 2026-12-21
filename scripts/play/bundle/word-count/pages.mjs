// scripts/play/bundle/word-count/pages.mjs
// 계약 판 8 §21 — 셀 쪽 고르기(규칙 'pages@1'). 스냅샷(export.mjs)에서 꾸러미마다 본문 쪽 글을 고르고
// 제목 쪽·판권 쪽을 뺀다. 셈은 하지 않는다(셈은 count-node.mjs · count.py 두 구현이 따로 한다).
//   node scripts/play/bundle/word-count/pages.mjs <snapshot.json> <pages.json>
//
// 빼는 쪽(규칙 — 데이터는 고치지 않는다):
//   title     첫 쪽(0번)의 글이 책 제목과 같다(문장 부호·대소문자·곧은/굽은 따옴표 무시). 다른 쪽의 같은 글(되풀이 문장)은 센다.
//   credit    제목 + 「Written/Illustrated/Story/Translated … by 이름」만 있는 쪽(앞에 책 제목이 있어도 된다).
//   thanks    「We thank / Many thanks to … (Book Dash·volunteers·staff·audio)」 감사 쪽.
//   sharing   「… encourage the sharing of this book …」 공유 안내 쪽(CANVAS).
//   audio_intro 「… the story of … written by …」 음성 녹음 들머리 쪽.
//   link      ©·Creative Commons·CC BY·ISBN·licensed under·www.·http 가 있고 12낱말 이하인 쪽.
//   publisher 출판·후원 단체 소개(「About … Foundation/Trust/NGO」, Biblionef 헌사), 뒤표지 소개(「<제목> (English) …」).
// 본문 안의 같은 낱말(예: 이야기 속 「written by Cameron」, 정보 쪽의 www.)은 위 규칙에 걸리지 않으면 센다.
// 글 없는 책: isWordlessBook(book-bundle.ts) 과 같이 글자가 있는 쪽이 1쪽 이하 → wordless, 셈 0.
import fs from 'node:fs'

const [snapPath, outPath] = process.argv.slice(2)
if (!snapPath || !outPath) { console.error('사용: pages.mjs <snapshot.json> <pages.json>'); process.exit(2) }
const snap = JSON.parse(fs.readFileSync(snapPath, 'utf8'))
const books = new Map(snap.books.map((b) => [b.id, b]))

/** 굽은 따옴표 → 곧은 따옴표(두 셈과 같은 정규화). */
export const normQuotes = (t) => t.replace(/[‘’‛′]/g, "'").replace(/[“”‟″]/g, '"')
const key = (t) => normQuotes(t).toLowerCase().replace(/[^a-z0-9' ]+/g, ' ').replace(/\s+/g, ' ').trim()
const words = (t) => t.trim().split(/\s+/).filter(Boolean).length

const CREDIT_ONLY = /^((written|illustrated|story|translated|text|words|pictures|retold|adapted)( and illustrated)?( by)?:?\s+[^.!?]*?\s*)+$/i
function reasonFor(text, idx, title) {
  const t = normQuotes(text).replace(/\s+/g, ' ').trim()
  if (!t) return null
  const kt = key(title)
  if (idx === 0 && key(t) === kt) return 'title'
  // 제목을 앞에서 떼고 크레디트만 남는가
  const kAll = key(t)
  const rest = kt && kAll.startsWith(kt + ' ') ? kAll.slice(kt.length).trim() : kAll
  if (rest && CREDIT_ONLY.test(rest) && / by /.test(` ${rest} `) && words(rest) <= 16) return 'credit'
  if (/^(we thank|many thanks to|thanks to the (staff|volunteers))\b/i.test(t) && /(book ?dash|volunteers|staff|audio)/i.test(t)) return 'thanks'
  if (/encourage the sharing of this book/i.test(t)) return 'sharing'
  if (/the story of .+ written by /i.test(t)) return 'audio_intro'
  if (/(©|creative commons|\bcc[ -]by\b|\bisbn\b|licensed under|www\.|https?:\/\/)/i.test(t) && words(t) <= 12) return 'link'
  if (/^about (the )?[^.]{0,60}\b(foundation|trust|ngo)\b/i.test(t) || /\bbiblionef\b/i.test(t)) return 'publisher'
  if (key(t).startsWith(kt + ' english')) return 'publisher'
  return null
}

const out = []
const reasonCounts = {}
for (const b of snap.bundles) {
  const book = books.get(b.book_id)
  const ill = Array.isArray(book?.illustrations) ? book.illustrations : []
  const texts = ill.map((p) => (typeof p?.alt === 'string' ? p.alt : ''))
  const wordless = texts.filter((t) => /[a-z]/i.test(t)).length <= 1
  const excluded = []
  const kept = []
  texts.forEach((t, i) => {
    const r = wordless ? null : reasonFor(t, i, book?.title ?? '')
    if (r) { excluded.push({ idx: i, reason: r }); reasonCounts[r] = (reasonCounts[r] ?? 0) + 1 } else kept.push(normQuotes(t))
  })
  out.push({ bundle_id: b.id, book_id: b.book_id, edition_id: b.edition_id, title: book?.title ?? null, page_total: texts.length, wordless, excluded, kept: wordless ? [] : kept })
}
fs.writeFileSync(outPath, JSON.stringify(out))
console.log(JSON.stringify({ bundles: out.length, wordless: out.filter((x) => x.wordless).length, excluded_pages: reasonCounts }))

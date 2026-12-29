// scripts/play/open-books/reviews/r29/books-passed-today.mjs
// 29차 — 그날 run 이 장부에 넣은 책 클립(made = 한도 날)의 책 id 목록 → publish --books 파일. 읽기만(대기열·장부 쓰기 0).
//   node books-passed-today.mjs <out.txt> [--day YYYY-MM-DD]   --day 없으면 오늘 한국 날짜.
import fs from 'node:fs'

const out = process.argv[2]
if (!out) throw new Error('사용: books-passed-today.mjs <out.txt> [--day YYYY-MM-DD]')
const di = process.argv.indexOf('--day')
const day = di > 0 ? process.argv[di + 1] : new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10)
const L = JSON.parse(fs.readFileSync('D:/workspace/projects/vocaflow/main/scripts/kids/voice/queue/ledger.json', 'utf8'))
const fresh = Object.values(L.clips).filter((c) => c.book_id && c.made === day)
const books = [...new Set(fresh.map((c) => c.book_id))]
fs.writeFileSync(out, books.join('\n') + (books.length ? '\n' : ''))
console.log(JSON.stringify({ day, clips: fresh.length, books: books.length, out }))

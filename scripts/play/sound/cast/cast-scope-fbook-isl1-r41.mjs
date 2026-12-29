// scripts/play/sound/cast/cast-scope-fbook-isl1-r41.mjs
// 41차 ⑤ 섬 1 친구 책 다섯 권의 낭독과 문항 소리(tier1 · coral) scope — PLAY_FRIEND_BOOKS_ISL1.json 에서.
//   낭독 키 fbook/<친구>/pNNsK-clear(쪽 글을 문장으로 가름) · 문항 키 fbook/<친구>/q<번호>(듣고 고르기 say · 따라 말하기 say).
// 읽기만(네트워크 없음 · 재실행 안전). 실행(작업 폴더 뿌리): node scripts/play/sound/cast/cast-scope-fbook-isl1-r41.mjs <out.json>
import fs from 'node:fs'
const [out] = process.argv.slice(2)
if (!out) throw new Error('out 경로가 필요하다')
const { books } = JSON.parse(fs.readFileSync('docs/vocaflow-2.0/PLAY_FRIEND_BOOKS_ISL1.json', 'utf8'))
const split = (t) => (t.match(/[^.!?]+(?:[.!?]+|\.\.\.)["”’']*|[^.!?]+$/g) ?? [t]).map((s) => s.trim()).filter((s) => /[A-Za-z]/.test(s))
const rows = []
for (const b of books) {
  const f = b.friend.toLowerCase()
  for (const p of b.pages) split(p.text).forEach((text, k) => rows.push({ key: `fbook/${f}/p${String(p.n).padStart(2, '0')}s${k + 1}-clear`, text, kind: 'narration', role: 'tier1', island: 1, book: `fbook-${f}`, group: 'fbook' }))
  b.quiz.forEach((q, i) => rows.push({ key: `fbook/${f}/q${i + 1}`, text: q.say, kind: 'word', role: 'tier1', island: 1, book: `fbook-${f}`, group: 'fbook-quiz', quiz_kind: q.kind }))
}
fs.writeFileSync(out, JSON.stringify({ made: '2026-12-29 41차 ⑤', rows }, null, 1) + '\n')
console.log(JSON.stringify({ rows: rows.length, narr: rows.filter((r) => r.group === 'fbook').length, quiz: rows.filter((r) => r.group === 'fbook-quiz').length }))

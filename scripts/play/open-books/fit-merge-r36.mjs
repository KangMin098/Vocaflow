// scripts/play/open-books/fit-merge-r36.mjs
// 36차 ② — fit-export-r36 청크 + Claude 판정(claude-fit-judge-r36)을 한 파일로 묶는다. 로컬 파일만.
//   그린 사람(D1 · D3)별 어긋난 쪽 목록 · 그림 없는 쪽 · 물음 판정(섬 1 은 발행 코스라 목록만 · 섬 3·6 은 고침 대상).
// 실행: node fit-merge-r36.mjs <청크 폴더> <out.json>
import fs from 'node:fs'
import path from 'node:path'

const [dir, outFile] = process.argv.slice(2)
if (!outFile) throw new Error('사용: fit-merge-r36.mjs <dir> <out.json>')
const chunks = fs.readdirSync(dir).filter((f) => /^i\d-chunk-\d+\.json$/.test(f)).sort()
const items = []
let judgeMeta = null
for (const f of chunks) {
  const input = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'))
  const jf = path.join(dir, f.replace('.json', '.judge.json'))
  if (!fs.existsSync(jf)) throw new Error(`판정 없음 ${jf}`)
  const judge = JSON.parse(fs.readFileSync(jf, 'utf8'))
  judgeMeta ??= { model: judge.model, actor: judge.actor, kind: judge.kind }
  if (judge.items.length !== input.length) throw new Error(`판정 수 다름 ${f}`)
  input.forEach((s, i) => {
    const j = judge.items[i]
    if (j.story_id !== s.story_id) throw new Error(`차례 다름 ${f} ${s.story_id}`)
    const drawn = s.pages.filter((p) => p.image).length
    if (j.pages_seen !== drawn) throw new Error(`열어 본 그림 수 다름 ${s.story_id}: ${j.pages_seen} ≠ ${drawn}`)
    const q = s.question
    items.push({ island: s.island, story_id: s.story_id, book_id: s.book_id, title: s.title ?? null, drawn_by: s.drawn_by, pages: s.pages.length, pages_seen: j.pages_seen,
      page_issues: j.page_issues, question: q ? { prompt_ko: q.prompt_ko, choices_pages: q.choices.map((c) => c + 1), answer_page: q.choices[q.answer] + 1, verdict: j.question.verdict, why: j.question.why } : null })
  })
}
const isl = (n) => items.filter((x) => x.island === n)
const who = (x) => (x.drawn_by.startsWith('D1') ? 'D1' : 'D3')
const realIssues = (x) => x.page_issues.filter((p) => p.kind !== 'no_picture')
const sum = (list) => ({
  stories: list.length, pages: list.reduce((a, x) => a + x.pages, 0), pictures_seen: list.reduce((a, x) => a + x.pages_seen, 0),
  page_issues: list.reduce((a, x) => a + realIssues(x).length, 0), no_picture: list.reduce((a, x) => a + x.page_issues.filter((p) => p.kind === 'no_picture').length, 0),
  questions: list.reduce((a, x) => { const v = x.question?.verdict ?? 'none'; a[v] = (a[v] ?? 0) + 1; return a }, {}),
})
const out = {
  made: '2026-12-28 36차 ②(08:30 조율 2) · 콘텐츠 세션',
  judge: { ...judgeMeta, criteria: 'scripts/play/own-books/r35/_FIT_JUDGE_R35_PROMPT.md + r36/_FIT_JUDGE_R36_NOTE.md', note: 'Claude 한 번(ai_review) · 모든 그림을 열어 봄' },
  scope: { island1: 'world-b story-isl1b 다시 그린 31편 208쪽 — 발행 코스, 물음은 목록만', island3: 'D1 앞 17편(papercut 공개) + D3 뒤 10편(world-b story-isl3b · p1 은 D1 몫)', island6: 'D3 story-isl6 가운데 D3 판정(t1)이 모두 통과한 5편만 — 나머지 25편은 D3 이 고치는 중' },
  summary: { island1: sum(isl(1)), island3: sum(isl(3)), island6: sum(isl(6)) },
  for_d1: items.filter((x) => who(x) === 'D1').flatMap((x) => realIssues(x).map((p) => ({ story_id: x.story_id, ...p }))),
  for_d3: items.filter((x) => who(x) === 'D3').flatMap((x) => realIssues(x).map((p) => ({ story_id: x.story_id, island: x.island, ...p }))),
  no_picture: items.flatMap((x) => x.page_issues.filter((p) => p.kind === 'no_picture').map((p) => ({ story_id: x.story_id, page: p.page, owner: 'D1(p1 — D3 뒤 절반 편의 첫 쪽)' }))),
  island1_question_list: isl(1).filter((x) => x.question && x.question.verdict !== 'ok').map((x) => ({ story_id: x.story_id, title: x.title, ...x.question })),
  to_fix_questions: items.filter((x) => x.island !== 1 && x.question && x.question.verdict !== 'ok').map((x) => ({ story_id: x.story_id, book_id: x.book_id, ...x.question })),
  items,
}
fs.writeFileSync(outFile, JSON.stringify(out, null, 1) + '\n')
console.log(JSON.stringify({ summary: out.summary, for_d1: out.for_d1.length, for_d3: out.for_d3.length, no_picture: out.no_picture.length, island1_q: out.island1_question_list.length, to_fix: out.to_fix_questions.length }, null, 1))

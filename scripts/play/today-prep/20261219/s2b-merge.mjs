// scripts/play/today-prep/20261219/s2b-merge.mjs
//
// **s2b 슬라이스 병합 — 내보낸 청크(chunk-NN.json) + 작성 결과(chunk-NN.out.json) + skipped.json → s2b.json.**
// 기계 재료만 여기서 만든다: page_words(쪽 글 그대로 · 낱말 = 소문자 [a-z]+ 토막 첫 등장 순, 승인된 2권과 같은 규칙),
// choiceAlts(선택지 쪽 글 앞 80자 — book-question-pilot.proposedBookQuestions 와 같은 규칙), retell 그림 주소.
// 질문·보호자 한 줄·retell 설명·문형·허용 문장은 ai_review(삽화를 열어 보고 쓴 것)로만 기록한다.
//
// 실행: node scripts/play/today-prep/20261219/s2b-merge.mjs --dir <작업 폴더> [--out scripts/play/today-prep/20261219/s2b.json]
// 재실행 안전: 입력은 읽기만, --out 만 덮어쓴다. DB·네트워크 없음.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const args = process.argv.slice(2)
const arg = (n) => { const i = args.indexOf(`--${n}`); return i >= 0 ? args[i + 1] : undefined }
const DIR = path.resolve(arg('dir') ?? '.')
const OUT = path.resolve(arg('out') ?? path.join(here, 's2b.json'))
const json = (f) => JSON.parse(fs.readFileSync(f, 'utf8'))

const words = (text) => [...new Set(text.toLowerCase().match(/[a-z]+/g) ?? [])]
const items = []
let model = null
for (const f of fs.readdirSync(DIR).filter((x) => /^chunk-\d\d\.json$/.test(x)).sort()) {
  const outFile = path.join(DIR, f.replace('.json', '.out.json'))
  const out = fs.existsSync(outFile) ? json(outFile) : { items: [] }
  model ??= out.ai_model ?? null
  for (const b of json(path.join(DIR, f)).items) {
    const o = out.items.find((x) => x.bookId === b.bookId)
    const base = { bookId: b.bookId, title: b.title, stage: b.stage, stem: b.stem, type: b.type, bundle_id: b.bundle_id, bundle_revision: b.bundle_revision, bundle_sha: b.bundle_sha,
      page_numbering: 'texted_illustrations_1based', blank_illustrations: b.blank_illustrations }
    if (!o) { items.push({ ...base, skipped_reason: 'not_written' }); continue }
    const page_words = b.pages.map((p) => ({ page: p.page, text: p.text, words: words(p.text) }))
    if (o.skipped_reason) { items.push({ ...base, page_words, skipped_reason: o.skipped_reason, ai_review: { kind: 'ai_review', ai_model: out.ai_model, ...o.review } }); continue }
    const byPage = new Map(b.pages.map((p) => [p.page, p]))
    const questions = o.questions.map((q) => ({ text: q.text, pages: q.pages, answerPage: q.answerPage, evidence: q.evidence,
      choiceAlts: Object.fromEntries(q.pages.map((n) => [n, (byPage.get(n)?.text ?? '').trim().slice(0, 80)])) }))
    const item = { ...base, page_words, questions, guardian: o.guardian }
    if (o.retell?.length) item.retell = o.retell.map((r) => ({ page: r.page, image: byPage.get(r.page)?.image ?? '', imageAlt: r.imageAlt, keywords: r.keywords }))
    if (o.patterns?.length) item.patterns = o.patterns
    if (o.allowed_sentences?.length) item.allowed_sentences = o.allowed_sentences
    item.ai_review = { kind: 'ai_review', ai_model: out.ai_model, at: out.at ?? null, ...o.review }
    items.push(item)
  }
}
for (const s of json(path.join(DIR, 'skipped.json'))) items.push(s)
items.sort((a, c) => a.bookId.localeCompare(c.bookId))
const doc = { slice: 's2b', scope: 'play_slate_p500 활성 · stage 2 · book id 첫 글자 8~f', generated_at: new Date().toISOString(), ai_model: model,
  note: '무료 준비 재료만(질문 소리·낭독 없음). DB 미반영. 판정·작성은 ai_review(사람 검수 아님).', items }
fs.writeFileSync(OUT, JSON.stringify(doc, null, 1) + '\n')
console.log(`s2b.json ${items.length}권 · 작성 ${items.filter((x) => !x.skipped_reason).length} · 건너뜀 ${items.filter((x) => x.skipped_reason).length}`)

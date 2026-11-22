// scripts/csat/build-pattern-material.mjs
//
// **A5 패턴 재료 — B6 「내 오답 패턴」 이 쓰는 값을 문항 id 와 숫자 · 닫힌 열거만으로 굽는다.** (트랙 A · 2026-11-22)
// 원본: 공개 탐구 정본 `apps/web/src/lib/csat/inquiry-data.json`(verified · v3). 원문 글자는 싣지 않는다.
//   evidence  — 정답 선지의 근거 문장 번호(v3 choices[].sentences · selected_as_answer)
//   wrong     — 오답 선지 번호 → 오답 계열(distractors[].operation). 계열은 평가원 전체에서 MIN_FAMILY 이상인 큰 묶음만,
//               작은 묶음은 null(B6 는 null 을 계열 집계에서 뺀다 — 「일치도 나오는 큰 묶음만」).
//   analysis_version — 화면 탐구와 같은 판본일 때만 쓰도록 결속 번호를 같이 둔다.
//   node scripts/csat/build-pattern-material.mjs [--check]
import fs from 'node:fs'
import path from 'node:path'

const MIN_FAMILY = 100
const SRC = path.resolve('apps/web/src/lib/csat/inquiry-data.json')
const OUT = path.resolve('apps/web/src/lib/csat/pattern-material.json')
const CHECK = process.argv.includes('--check')

const items = JSON.parse(fs.readFileSync(SRC, 'utf8')).items
const kice = Object.entries(items).filter(([id, r]) => !/^H/.test(id) && r.review === 'verified' && r.v3)

const count = {}
for (const [, r] of kice) for (const d of r.distractors) count[d.operation] = (count[d.operation] ?? 0) + 1
const families = Object.keys(count).filter((k) => count[k] >= MIN_FAMILY).sort()

const out = {}
const skipped = []
for (const [id, r] of kice.sort(([a], [b]) => a.localeCompare(b))) {
  const answers = r.v3.choices.filter((c) => c.selected_as_answer)
  if (answers.length !== 1 || !answers[0].sentences?.length) { skipped.push(id); continue }
  const wrong = {}
  for (const d of r.distractors) wrong[d.n] = families.includes(d.operation) ? d.operation : null
  out[id] = {
    analysis_version: Number(r.analysis_version),
    answer: answers[0].n,
    evidence: [...new Set(answers[0].sentences.map(Number))].sort((a, b) => a - b),
    sentence_count: r.v3.sentence_count,
    wrong,
  }
}
const doc = {
  note: 'A5 패턴 재료 — scripts/csat/build-pattern-material.mjs 가 생성. 손으로 고치지 말 것. 원문 글자 없음(문항 id · 숫자 · 계열 열거만).',
  source: 'inquiry-data.json(verified v3)',
  min_family: MIN_FAMILY,
  families: Object.fromEntries(families.map((k) => [k, count[k]])),
  count: Object.keys(out).length,
  items: out,
}
const text = JSON.stringify(doc, null, 1) + '\n'
if (CHECK) {
  const now = fs.existsSync(OUT) ? fs.readFileSync(OUT, 'utf8').replace(/\r\n/g, '\n') : ''
  if (now !== text) { console.error('pattern-material.json 이 낡았다 — node scripts/csat/build-pattern-material.mjs'); process.exit(1) }
  console.log('pattern-material.json 최신')
} else {
  fs.writeFileSync(OUT, text)
  console.log(JSON.stringify({ items: doc.count, skipped, families: doc.families, small_excluded: Object.fromEntries(Object.entries(count).filter(([k]) => !families.includes(k))) }))
}

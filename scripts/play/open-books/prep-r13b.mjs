// scripts/play/open-books/prep-r13b.mjs
// 열리는 책 13차 뒤 — 섬 3 보류 10편 중 4회차(r4)에 두 AI 모두 pass 한 7편(U4·U8·U13·U15·U18·U19·U22)의 넣기 입력을 만든다(쓰기 0 · DB·네트워크 없음).
//   prep-r13.mjs 와 같은 꼴: build-unit-fit.mts 가 읽는 「통과본」 사본(review·first_course 칸 포함) + judges.json(build-r5 판정자 재료).
//   review.round = 4 — 통과본 passed_round 'r4' 와 r4 판정(unit-fit3-r4-held-reviews.json)이 같고, 글(쪽·질문·제목)이 r4 판정본(unit-fit3-r4-held-stories.json)과 바이트 같음을 확인한다.
//   판정자 model 은 판정 파일 그대로(claude-opus-5-5 · GPT-6) — 바꾸지 않는다.
// 실행(저장소 뿌리): node scripts/play/open-books/prep-r13b.mjs --check3 <check3.json> --out scripts/play/open-books/reviews/r13/plan-7
// 재실행 안전: 같은 입력이면 같은 출력(시각 고정).
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'

const args = process.argv.slice(2)
const val = (n) => { const i = args.indexOf(`--${n}`); return i >= 0 ? args[i + 1] : null }
const OUT = val('out'); const C3 = val('check3')
if (!OUT || !C3) throw new Error('사용: prep-r13b.mjs --check3 <json> --out <dir>')
const sha = (b) => crypto.createHash('sha256').update(b).digest('hex')
const R13 = 'scripts/play/open-books/reviews/r13'
const IN_FILE = 'scripts/play/own-stories/unit-fit3-passed-r13-20261224.json'
const IN_SHA = 'bcd863a06f37e50745e3ca4afa31194e2ee04d3657c42e98783e68ea9443e75c'
const REV_FILE = `${R13}/unit-fit3-r4-held-reviews.json`
const TEXT_FILE = `${R13}/unit-fit3-r4-held-stories.json`
const ROUND_NO = 4
const MADE_AT = '2026-12-24T12:00:00.000Z'
const read = (f, want) => { const b = fs.readFileSync(f); if (want && sha(b) !== want) throw new Error(`입력 sha 다름: ${f} ${sha(b)}`); return JSON.parse(b.toString('utf8')) }
const iso = (t) => new Date(t).toISOString()
const same = (a, b) => JSON.stringify([a.title, a.pages, a.question]) === JSON.stringify([b.title, b.pages, b.question])

const input = read(IN_FILE, IN_SHA)
const rev = read(REV_FILE)
const texts = read(TEXT_FILE).stories
const check3 = read(C3)
const parts = (x) => (Array.isArray(x) ? x : [x])
const pick = (who, id) => { for (const p of parts(rev[who])) { const v = (p.stories ?? []).find((s) => s.id === id); if (v) return { model: p.model, at: p.reviewed_at, v } } return null }
const judges = {}
const out = input.stories.map((s) => {
  if (s.passed_round !== `r${ROUND_NO}`) throw new Error(`passed_round 가 r${ROUND_NO} 아님: ${s.id}`)
  const cl = pick('claude', s.id), cx = pick('codex', s.id)
  const ok = (x) => x && x.v.verdict === 'pass' && x.v.question_ok === true
  if (!ok(cl) || !ok(cx)) throw new Error(`두 AI pass 아님: ${s.id}`)
  const t = texts.find((x) => x.id === s.id)
  if (!t || !same(t, s)) throw new Error(`r${ROUND_NO} 판정본과 글이 다름: ${s.id}`)
  const c = check3.find((x) => x.id === s.id)
  if (!c?.ok) throw new Error(`검사기 OK 아님: ${s.id}`)
  judges[s.id] = [
    { model: cl.model, actor: `claude-r13-unitfit3-r${ROUND_NO}`, at: iso(cl.at), note: `열리는 책 13차 ${ROUND_NO}회차(보류 다시 쓰기) 질문 판정(question_ok)` },
    { model: cx.model, actor: `codex-r13-unitfit3-r${ROUND_NO}`, at: iso(cx.at), note: `열리는 책 13차 ${ROUND_NO}회차(보류 다시 쓰기) 질문 판정(question_ok)` },
  ]
  return { ...s, review: { kind: 'ai_review', round: ROUND_NO, models: judges[s.id].map((j) => j.model), reviewers: input.reviewers, writer: 'claude-opus-5-5' }, first_course: c.aloud.n, first_unit: `섬3-${c.aloud.unitInIsland}`, unit_match: !!c.unitMatch }
})

fs.mkdirSync(OUT, { recursive: true })
const write = (f, v) => { const s = JSON.stringify(v, null, 1) + '\n'; fs.writeFileSync(path.join(OUT, f), s); return sha(s) }
const res = {
  'passed-isl3.json': write('passed-isl3.json', { made_at: MADE_AT, round: 'play-open-books-r13b', source_file: IN_FILE, source_file_sha256: IN_SHA, reviews_file: REV_FILE, reviews_file_sha256: sha(fs.readFileSync(REV_FILE)), island: 3, review_kind: 'ai_review', reviewers: input.reviewers, stories: out }),
  'judges.json': write('judges.json', { made_at: MADE_AT, judges }),
}
console.log(JSON.stringify({ isl3: out.map((s) => `U${s.unitNo} r${s.review.round} c${s.first_course}`), files: res }, null, 1))

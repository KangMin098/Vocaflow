// scripts/play/open-books/prep-r13.mjs
// 열리는 책 13차 계획 — 섬 3 통과 20편 + 섬 2 다시 쓴 4편(U7·U8·U16·U29)의 넣기 입력을 만든다(쓰기 0 · DB·네트워크 없음).
//   입력 파일은 바꾸지 않고, build-unit-fit.mts 가 읽는 「통과본」 꼴(review·first_course 칸 포함)로 r13/plan 에 사본을 쓴다.
//   review = { kind: 'ai_review', round, models, reviewers, writer } — round 는 그 이야기의 글(쪽·질문·제목)이 두 AI 모두 pass 를 받은 마지막 회차.
//     섬 3 통과본의 passed_round 가 r2 인데 r2 판정이 없는 다섯 편(U9·U11·U12·U14·U16)은 r1 판정(글이 r1 과 바이트 같음)을 쓴다.
//   first_course = 검사기(unit-fit-check-isl{2,3}.mts --json) 결과의 처음 코스(읽어 주기).
//   judges.json = build-r5 decisions 의 question_judges / text_picture_judges 재료(모델·actor·시각).
// 실행: node scripts/play/open-books/prep-r13.mjs --check2 <check2.json> --check3 <check3.json> --out scripts/play/open-books/reviews/r13/plan
// 재실행 안전: 같은 입력이면 같은 출력(시각 고정).
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'

const args = process.argv.slice(2)
const val = (n) => { const i = args.indexOf(`--${n}`); return i >= 0 ? args[i + 1] : null }
const OUT = val('out'); const C2 = val('check2'); const C3 = val('check3')
if (!OUT || !C2 || !C3) throw new Error('사용: prep-r13.mjs --check2 <json> --check3 <json> --out <dir>')
const sha = (b) => crypto.createHash('sha256').update(b).digest('hex')
const R12 = 'scripts/play/open-books/reviews/r12'
const ISL3_FILE = 'scripts/play/own-stories/unit-fit3-passed-20261224.json'
const ISL3_SHA = 'c1ba33861228a9c22747308c8d9d5a59763145a5b0befce7fb86e4691abe20b2'
const ISL2_FILE = `${R12}/unit-fit2-held-rewrite-stories.json`
const ISL2_SHA = 'b849a1461f63710a4481e7635a3e6021fe651e8b47f7ee57c04fb41f55b5d1e8'
const ISL2_REV = `${R12}/unit-fit2-held-rewrite-reviews.json`
const MADE_AT = '2026-12-24T12:00:00.000Z'
const read = (f, want) => { const b = fs.readFileSync(f); if (want && sha(b) !== want) throw new Error(`입력 sha 다름: ${f} ${sha(b)}`); return JSON.parse(b.toString('utf8')) }
const iso = (t) => new Date(t).toISOString()
const same = (a, b) => JSON.stringify([a.title, a.pages, a.question]) === JSON.stringify([b.title, b.pages, b.question])

// 회차별 판정 → { round: { claude: [part…], codex: [part…] } }
const asParts = (x) => (Array.isArray(x) ? x : x?.stories ? [x] : Object.values(x ?? {}))
function verdicts(rounds, id) {
  const out = []
  for (const [n, r] of Object.entries(rounds)) {
    const pick = (who) => { for (const p of asParts(r[who])) { const v = (p.stories ?? []).find((s) => s.id === id); if (v) return { model: p.model, at: p.reviewed_at, v } } return null }
    const cl = pick('claude'), cx = pick('codex')
    out.push({ round: Number(n), claude: cl, codex: cx })
  }
  return out
}
function lastBothPass(rounds, story, storiesOf, tag) {
  const vs = verdicts(rounds, story.id).filter((x) => x.claude?.v.verdict === 'pass' && x.codex?.v.verdict === 'pass' && x.claude.v.question_ok && x.codex.v.question_ok)
  for (const x of vs.reverse()) {
    const text = storiesOf(x.round)?.find((s) => s.id === story.id)
    if (text && same(text, story)) return {
      round: x.round,
      judges: [
        { model: x.claude.model, actor: `claude-r12-${tag}-r${x.round}`, at: iso(x.claude.at), note: `열리는 책 12차 ${x.round}회차 질문 판정(question_ok)` },
        { model: x.codex.model, actor: `codex-r12-${tag}-r${x.round}`, at: iso(x.codex.at), note: `열리는 책 12차 ${x.round}회차 질문 판정(question_ok)` },
      ],
    }
  }
  throw new Error(`두 AI pass 회차(같은 글) 없음: ${story.id}`)
}
const checkOf = (rows, id) => { const r = rows.find((x) => x.id === id); if (!r?.ok) throw new Error(`검사기 OK 아님: ${id}`); return r }

// 섬 3
const isl3 = read(ISL3_FILE, ISL3_SHA)
const rounds3 = { 1: { claude: read(`${R12}/unit-fit3-r1-claude.json`).parts, codex: read(`${R12}/unit-fit3-r1-codex.json`) }, 2: read(`${R12}/unit-fit3-r2-reviews.json`), 3: read(`${R12}/unit-fit3-r3-reviews.json`) }
const stories3 = (n) => read(`${R12}/unit-fit3-r${n}-stories.json`).stories
const check3 = read(C3)
const judges = {}
const out3 = isl3.stories.map((s) => {
  const p = lastBothPass(rounds3, s, stories3, 'unitfit3')
  const c = checkOf(check3, s.id)
  judges[s.id] = p.judges
  return { ...s, review: { kind: 'ai_review', round: p.round, models: p.judges.map((j) => j.model), reviewers: isl3.reviewers, writer: 'claude-opus-5-5' }, first_course: c.aloud.n, first_unit: `섬3-${c.aloud.unitInIsland}`, unit_match: !!c.unitMatch }
})
// 섬 2 다시 쓴 4편
const isl2 = read(ISL2_FILE, ISL2_SHA)
const rev2 = read(ISL2_REV)
const rounds2 = Object.fromEntries(rev2.rounds.map((r) => [r.round, r]))
const check2 = read(C2)
const out2 = isl2.stories.map((s) => {
  const p = lastBothPass(rounds2, s, () => isl2.stories, 'unitfit2-rewrite')
  const c = checkOf(check2, s.id)
  judges[s.id] = p.judges
  return { ...s, review: { kind: 'ai_review', round: p.round, models: p.judges.map((j) => j.model), reviewers: ['claude-opus-5-5', 'GPT-6 Codex'], writer: 'claude-opus-5-5' }, first_course: c.first.n, first_unit: `섬${c.first.island}-${c.first.unitInIsland}`, unit_match: !!c.unitMatch }
})

fs.mkdirSync(OUT, { recursive: true })
const write = (f, v) => { const s = JSON.stringify(v, null, 1) + '\n'; fs.writeFileSync(path.join(OUT, f), s); return sha(s) }
const res = {
  'passed-isl3.json': write('passed-isl3.json', { made_at: MADE_AT, round: 'play-open-books-r13', source_file: ISL3_FILE, source_file_sha256: ISL3_SHA, island: 3, review_kind: 'ai_review', reviewers: isl3.reviewers, stories: out3 }),
  'passed-isl2-rewrite.json': write('passed-isl2-rewrite.json', { made_at: MADE_AT, round: 'play-open-books-r13', source_file: ISL2_FILE, source_file_sha256: ISL2_SHA, reviews_file: ISL2_REV, reviews_file_sha256: sha(fs.readFileSync(ISL2_REV)), island: 2, review_kind: 'ai_review', reviewers: ['claude-opus-5-5', 'GPT-6 Codex'], stories: out2 }),
  'judges.json': write('judges.json', { made_at: MADE_AT, judges }),
}
console.log(JSON.stringify({ isl3: out3.map((s) => `U${s.unitNo} r${s.review.round} c${s.first_course}`), isl2: out2.map((s) => `U${s.unitNo} r${s.review.round} c${s.first_course}`), files: res }, null, 1))

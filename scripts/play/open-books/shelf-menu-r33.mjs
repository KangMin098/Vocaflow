// scripts/play/open-books/shelf-menu-r33.mjs
// 33차 ②③ (12-28 04:10 조율 2·3) — 열린 바다 책장 차림표 + 책마다 「읽은 뒤 한 가지」를 한 파일로 합친다(읽기·쓰기 = 로컬 파일만 · DB 쓰기 0).
//   입력: shelf-books.json(shelf-export-r33) · 판정 청크 chunk-NN.out.json(_AFTER_READ_R33_PROMPT · Claude 한 번) · 보호자 글감 guardian-week-r32.json(섬 1~6 배운 낱말).
//   아는 낱말 비율 = 섬 1~6 을 모두 마친 아이 기준: 아는 낱말 = 180 유닛 배운 낱말(curriculum newWords + 사이트 워드) 합집합.
//     낱말 가르기 = 앱 word-tokens knowledgeWords 와 같은 규칙(줄임꼴 풀기 · 소유격 's 떼기) · 굴절 -s/-es/-ies/-ed/-d/-ing 맞춤.
//     이름(문장 첫머리가 아닌 자리에서 늘 대문자로 나오는 낱말)은 분모에서 뺀다. 비율 = 아는 토큰 / 전체 토큰(되풀이 여러 번).
//   차림 = 주제(첫 주제) × 단계 · 칸 안은 아는 낱말 비율 높은 차례(고르기를 돕는 값 — 보상·기록에 넣지 않는다).
//   금지 검사(읽은 뒤 한 가지): 점수·비교·재촉·읽은 양·보상·교사 말투 · 그림 물음 쪽 번호가 책 안 · 힌트 낱말이 책 글에 있음.
// 실행: node shelf-menu-r33.mjs <shelf-books.json> <chunk-dir> <guardian.json> <out.json> [<pq-verify-dir>]
import fs from 'node:fs'
import path from 'node:path'

const [booksFile, dir, guardianFile, out] = process.argv.slice(2)
if (!out) throw new Error('사용: shelf-menu-r33.mjs <shelf-books.json> <chunk-dir> <guardian.json> <out.json>')
const books = JSON.parse(fs.readFileSync(booksFile, 'utf8')).items
const judged = new Map()
let meta = null
for (const f of fs.readdirSync(dir).filter((x) => /^chunk-\d+\.out\.json$/.test(x)).sort()) {
  const j = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'))
  meta ??= { model: j.model, actor: j.actor, kind: j.kind }
  for (const it of j.items) judged.set(it.bookId, it)
}
// 그림 물음 확인(pq-verify · _PQ_VERIFY_R33_PROMPT): 그 쪽 그림을 다시 열어 본 판정 — fix 는 바로잡은 물음으로 바꾼다.
const verifyDir = process.argv[6]
const verify = { match: 0, fix: 0, missing: 0 }
if (verifyDir) {
  const seen = new Set()
  for (const f of fs.readdirSync(verifyDir).filter((x) => /^chunk-\d+\.out\.json$/.test(x)).sort()) {
    for (const v of JSON.parse(fs.readFileSync(path.join(verifyDir, f), 'utf8')).items) {
      const j = judged.get(v.bookId)
      if (!j) continue
      seen.add(v.bookId)
      if (v.verdict === 'fix' && v.fixed) { j.picture_q = v.fixed; j.picture_q_checked = 'fixed'; verify.fix++ } else { j.picture_q_checked = 'match'; verify.match++ }
    }
  }
  verify.missing = [...judged.keys()].filter((id) => !seen.has(id)).length
}

// word-tokens.ts knowledgeWords 와 같은 규칙(TS 를 부를 수 없어 옮김 — 고치면 함께 고친다).
const WHOLE = { "can't": ['can', 'not'], "won't": ['will', 'not'], "shan't": ['shall', 'not'], "ain't": ['is', 'not'], "let's": ['let', 'us'], "y'all": ['you', 'all'] }
function expand(w) {
  if (WHOLE[w]) return WHOLE[w]
  let m
  if ((m = /^(.+)n't$/.exec(w))) return [m[1], 'not']
  if ((m = /^(.+)'ll$/.exec(w))) return [m[1], 'will']
  if ((m = /^(.+)'re$/.exec(w))) return [m[1], 'are']
  if ((m = /^(.+)'ve$/.exec(w))) return [m[1], 'have']
  if ((m = /^(.+)'m$/.exec(w))) return [m[1], 'am']
  if ((m = /^(.+)'d$/.exec(w))) return [m[1], 'would']
  if ((m = /^(it|he|she|that|what|who|where|there|here|how)'s$/.exec(w))) return [m[1], 'is']
  if ((m = /^(.+)'s$/.exec(w))) return [m[1]]
  if ((m = /^(.+)s'$/.exec(w))) return [m[1] + 's']
  return [w]
}
function words(text) {
  return (String(text ?? '').replace(/[‘’ʼ]/g, "'").toLowerCase().match(/[a-z]+(?:'[a-z]+)*/g) ?? []).flatMap(expand)
}
const known = new Set()
for (const u of JSON.parse(fs.readFileSync(guardianFile, 'utf8')).units) for (const w of u.learned_words) for (const t of words(w.word)) known.add(t)
const isKnown = (w) => known.has(w)
  || (w.endsWith('ies') && known.has(w.slice(0, -3) + 'y')) || (w.endsWith('es') && known.has(w.slice(0, -2))) || (w.endsWith('s') && known.has(w.slice(0, -1)))
  || (w.endsWith('ied') && known.has(w.slice(0, -3) + 'y')) || (w.endsWith('ed') && (known.has(w.slice(0, -2)) || known.has(w.slice(0, -1)) || (w.length > 4 && w.at(-3) === w.at(-4) && known.has(w.slice(0, -3)))))
  || (w.endsWith('ing') && (known.has(w.slice(0, -3)) || known.has(w.slice(0, -3) + 'e') || (w.length > 5 && w.at(-4) === w.at(-5) && known.has(w.slice(0, -4)))))

function namesOf(pages) {
  // 문장 첫머리가 아닌 자리에서 대문자로 나오고, 소문자로는 한 번도 안 나오는 낱말 = 이름
  const cap = new Set(), low = new Set()
  for (const p of pages) for (const s of String(p.text).replace(/[‘’ʼ]/g, "'").split(/(?<=[.!?"”])\s+/)) {
    const toks = s.match(/[A-Za-z]+(?:'[A-Za-z]+)*/g) ?? []
    toks.forEach((t, i) => { const base = expand(t.toLowerCase())[0]; if (/^[a-z]/.test(t)) low.add(base); else if (i > 0 && t !== 'I') cap.add(base) })
  }
  return new Set([...cap].filter((w) => !low.has(w) && !known.has(w)))
}

const THEME_KO = { animals: '동물', family_friends: '가족·친구', vehicles: '탈것·길', nature: '자연·날씨', food: '먹을 것', stem: 'STEM(수·몸·과학·만들기)', feelings: '마음·자라기', school_play: '놀이·학교', home_town: '집·마을', folk_tale: '옛이야기' }
// 아이·보호자에게 하는 말만 막는다 — 다시 말하기 틀이 책 줄거리(선물 · 학생 · 매일 연습 · 더 빨리 달림)를 옮기는 것은 막지 않는다.
const BANNED = [
  [/점수|정답|몇 ?개 ?맞|맞힌|채점|틀렸|틀리면/, '점수'], [/다른 (아이|친구)(보다|처럼)|(네가|너는) .*보다 (더 )?(잘|빨리|많이)/, '비교'],
  [/꼭 (해|읽)|매일 (해|읽)|반드시|해야 해요|빨리 (해|읽|말)|더 많이 (읽|해)/, '재촉'], [/몇 ?(쪽|권|페이지)|쪽수|권수/, '읽은 양'], [/스티커|상을 (줄|받)|코인|별 ?\d+ ?개/, '보상'],
  [/지도하|학습 ?목표|수업|교사 안내|선생님께서/, '교사 말투'], [/\b(score|points?|correct|wrong|test)\b/i, '점수(영어)'],
]
const problems = []
const rows = books.map((b) => {
  const names = namesOf(b.pages)
  const toks = b.pages.flatMap((p) => words(p.text)).filter((w) => !names.has(w))
  const unknown = toks.filter((w) => !isKnown(w))
  const ratio = toks.length ? (toks.length - unknown.length) / toks.length : null
  const j = judged.get(b.bookId)
  if (!j) { problems.push({ book: b.title, why: '판정 없음' }); return null }
  if (j.verdict === 'ok') {
    if (j.pages_seen !== b.pages.length) problems.push({ book: b.title, why: `그림 ${j.pages_seen}/${b.pages.length} 만 봄` })
    if (!b.pages.some((p) => p.illustration === j.picture_q?.page)) problems.push({ book: b.title, why: `그림 물음 쪽 ${j.picture_q?.page} 이 책 안에 없음` })
    if (!(j.themes ?? []).length || (j.themes ?? []).some((t) => !THEME_KO[t])) problems.push({ book: b.title, why: `주제 값 ${j.themes}` })
    const bookWords = new Set(b.pages.flatMap((p) => words(p.text)))
    const missing = (j.retell?.hint_words ?? []).filter((w) => !words(w).every((x) => bookWords.has(x)))
    if (missing.length) problems.push({ book: b.title, why: `힌트 낱말이 책 글에 없음: ${missing.join(',')}` })
    if (!/___/.test(j.retell?.frame_en ?? '')) problems.push({ book: b.title, why: '다시 말하기 틀에 빈칸 없음' })
    for (const t of [j.picture_q?.en, j.picture_q?.ko, j.picture_q?.look_for_ko, j.retell?.frame_en, j.retell?.frame_ko]) for (const [re, why] of BANNED) if (re.test(String(t ?? ''))) problems.push({ book: b.title, why, text: t })
  }
  return {
    bookId: b.bookId, title: b.title, stage: b.seaStage, theme: j.themes?.[0] ?? null, themes: j.themes ?? [],
    known_ratio: ratio == null ? null : Math.round(ratio * 1000) / 1000, tokens: toks.length, unknown_types: [...new Set(unknown)].length,
    names: [...names], after_read: j.verdict === 'ok' ? { picture_q: j.picture_q, picture_q_checked: j.picture_q_checked ?? null, retell: j.retell } : null, skip_why: j.verdict === 'ok' ? null : j.why,
  }
}).filter(Boolean)

const menu = Object.keys(THEME_KO).map((t) => ({
  theme: t, theme_ko: THEME_KO[t],
  stages: [1, 2, 3, 4].map((s) => ({ stage: s, books: rows.filter((r) => r.theme === t && r.stage === s).sort((a, b) => (b.known_ratio ?? -1) - (a.known_ratio ?? -1) || a.title.localeCompare(b.title, 'en')).map((r) => ({ bookId: r.bookId, title: r.title, known_ratio: r.known_ratio })) })),
})).filter((m) => m.stages.some((s) => s.books.length))
const pct = (xs) => { const v = xs.map((r) => r.known_ratio).filter((x) => x != null).sort((a, b) => a - b); return v.length ? { median: v[Math.floor(v.length / 2)], p95_or_more: v.filter((x) => x >= 0.95).length, p90_or_more: v.filter((x) => x >= 0.9).length } : null }
const doc = {
  made: '2026-12-28 33차(04:10 조율 2·3)', for: '열린 바다 책장 — 주제 × 단계 차림 · 칸 안 = 섬 1~6 을 마친 아이의 아는 낱말 비율 높은 차례 · 책마다 「읽은 뒤 한 가지」(그림 물음 하나 + 다시 말하기 틀 · 채점 없음)',
  rules: ['아는 낱말 비율은 고르기를 돕는 값 — 보상·기록·별에 넣지 않는다', '읽은 뒤 한 가지는 채점하지 않는다 · 점수·비교·재촉·읽은 양 말 없음', '주제·물음·틀 = Claude 초안(ai_draft · 사람 확인 아님)'],
  known_basis: { words: known.size, source: 'guardian-week-r32.json learned_words(180 유닛 newWords + sightWords) 합집합 · 굴절 -s/-es/-ies/-ed/-ing · 이름 뺌' },
  draft: meta,
  picture_q_verify: verify,
  summary: { books: rows.length, after_read_ok: rows.filter((r) => r.after_read).length, skip: rows.filter((r) => !r.after_read).length, byStage: Object.fromEntries([1, 2, 3, 4].map((s) => [s, rows.filter((r) => r.stage === s).length])), byTheme: Object.fromEntries(Object.keys(THEME_KO).map((t) => [t, rows.filter((r) => r.theme === t).length])), known_ratio: Object.fromEntries([1, 2, 3, 4].map((s) => [s, pct(rows.filter((r) => r.stage === s))])) },
  menu, books: rows,
}
fs.writeFileSync(out, JSON.stringify(doc, null, 1) + '\n')
console.log(JSON.stringify({ ...doc.summary, problems: problems.length, sample: problems.slice(0, 25) }, null, 1))
process.exit(problems.length ? 1 : 0)

// scripts/play/guardian/week-merge-r32.mjs
// 32차 ⑤ — week-export-r32 의 유닛 자료 + 에이전트 글감(chunk-NN.out.json)을 한 파일로 합치고 금지 규칙을 검사한다(읽기·쓰기 = 로컬 파일만).
//   금지: 점수·정답 수 · 비교 · 재촉(꼭·매일·반드시·~해야·빨리·더 많이) · 고쳐 주기 · 쪽수·권수 세기 · 상·스티커·용돈 · 교사 말투 · 위험 놀이.
//   실행: node week-merge-r32.mjs <units.json> <chunk-dir> <out.json>
import fs from 'node:fs'
import path from 'node:path'

const [unitsFile, dir, out] = process.argv.slice(2)
if (!out) throw new Error('사용: week-merge-r32.mjs <units.json> <chunk-dir> <out.json>')
const units = JSON.parse(fs.readFileSync(unitsFile, 'utf8')).units
const drafts = new Map()
for (const f of fs.readdirSync(dir).filter((x) => /^chunk-\d+\.out\.json$/.test(x)).sort()) {
  for (const u of JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')).units) drafts.set(u.unit_id, u)
}
const BANNED = [
  [/점수|정답 ?수|몇 ?개 ?맞|맞힌 ?수|채점/, '점수'], [/보다 (더 )?(잘|빨리|많이)|다른 (아이|친구)|형제|비교/, '비교'],
  [/꼭 |매일|반드시|해야 (해요|합니다)|하셔야|빨리|더 많이/, '재촉'], [/틀리면|고쳐 주|바로잡/, '고쳐 주기'],
  [/몇 ?(쪽|권|페이지)|쪽수|권수/, '읽은 양'], [/스티커|용돈|상을|선물을 주/, '보상'],
  [/지도하|학습 ?목표|수업|교사|선생님께서/, '교사 말투'], [/칼|가위|성냥|라이터|불을 (붙|피)|높은 곳|약을/, '위험'],
]
const problems = []
const rows = units.map((u) => {
  const d = drafts.get(u.unit_id)
  if (!d) { problems.push({ unit: u.unit_id, why: '글감 없음' }); return null }
  for (const k of ['story_ko', 'home_ko']) {
    const t = String(d[k] ?? '').trim()
    if (!t) problems.push({ unit: u.unit_id, why: `${k} 비어 있음` })
    for (const [re, why] of BANNED) if (re.test(t)) problems.push({ unit: u.unit_id, field: k, why, text: t })
  }
  if (String(d.home_ko ?? '').length > 90) problems.push({ unit: u.unit_id, why: 'home_ko 90자 넘음' })
  const words = [...new Map([...u.words, ...u.sight_words].map((w) => [w.word, w])).values()]
  return {
    island: u.island, island_id: u.island_id, unit_id: u.unit_id, level: u.level, kind: u.kind, unit_title: u.title,
    learned_words: words.map((w) => ({ word: w.word, ko: w.ko })),
    story: u.story ? { book_id: u.story.book_id, title: u.story.title } : { book_id: null, title: u.reader.title, reader: true },
    story_ko: d.story_ko.trim(), home_ko: d.home_ko.trim(),
  }
}).filter(Boolean)
const doc = {
  made: '2026-12-27 32차(23:05 조율 5)', for: '보호자 「이번 주에 한 것」 한 장(유닛 = 한 주) — 화면은 구현 몫, 이 파일은 글감 자료',
  rules: ['배운 낱말 · 읽은 이야기 · 집에서 해 볼 한 가지 셋만', '점수·정답 수·비교·재촉·고쳐 주기 없음', '읽은 양(쪽·권)을 세거나 보상으로 삼지 않음', '수업안·교사 안내 말투 아님 · 보호자 존댓말', '준비물은 집에 있는 것 · 화면 없이 5분 안팎'],
  source: 'learned_words = curriculum-plan newWords + sightWords(뜻 = 아이 화면 낱말 표) · story = library_books own-unitfit*(DB) · story_ko·home_ko = Claude 초안(ai_draft · 사람 확인 아님)',
  draft: { model: 'claude-opus-5-5', actor: 'claude-guardian-week-r32', kind: 'ai_draft' },
  summary: Object.fromEntries([1, 2, 3, 4, 5, 6].map((i) => [i, rows.filter((r) => r.island === i).length])),
  units: rows,
}
fs.writeFileSync(out, JSON.stringify(doc, null, 1) + '\n')
console.log(JSON.stringify({ units: rows.length, problems: problems.length, sample: problems.slice(0, 20) }, null, 1))
process.exit(problems.length ? 1 : 0)

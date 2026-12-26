// scripts/csat/work-f/a2-checks.mjs
//
// **작업 F · A-2 — 분석 근거의 기계 검사(자동 표시).** 판정이 아니라 「사람이 꼭 확인할 곳」 표시다.
// 코드는 검수 기준서(D:/workspace/projects/_workspace-materials/work-f-data/research/a2/REVIEW_GUIDE.md)의 결함 코드와 같은 이름을 쓴다.
// 자동 표시는 `auto:true` 로 사람 판정과 구분한다 — 검수 출력에 그대로 옮기지 않는다.
//
//   E0  정답 근거 칸(quote · reasoning)이 비었다
//   E2  quote 가 지문·선지·발문 어디에도 그대로 없다(공백·따옴표·대시 정규화 뒤)
//   C0  선지 해설 수가 선지 수와 다르거나, verdict='correct' 선지가 정답 번호와 다르다
//   C4  정답 선지 why_correct 가 비었거나 40자 미만(학습자 화면의 「해설 있음」 기준과 같다)
//   C6  오답 선지의 how_to_reject 가 비었다(why_tempting 은 일치·도표·어법·어휘처럼 「맞는 진술」 오답에서
//       비어 있는 것이 설계라 표시하지 않는다 — 기준서 C3 참고)
//   H1  풀이 단계·힌트에 「정답」「답은」 같은 답 선언이 있다
//   H2  풀이 단계·힌트가 정답 선지 문장(15자 이상)이나 순서형 정답 배열을 그대로 담는다
//   L3  학습자 문장에 작업 메모·내부 이름(필드명·드레인·청크·판본 표기)이 섞였다
//   L2  한 문장이 200자를 넘는다(읽기 부담 — 고1·중학생 기준)

const norm = (s) =>
  String(s ?? '')
    .toLowerCase()
    .replace(/[\u2018\u2019\u201B\u2032`]/g, "'")
    .replace(/[\u201C\u201D\u2033]/g, '"')
    .replace(/[\u2010-\u2015\u2212\uFF0D]/g, '-')
    .replace(/[①②③④⑤]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()

const CIRCLED = ['①', '②', '③', '④', '⑤']
const ANSWER_DECL = /(정답은|정답이|답은|답이 [①-⑤1-5]|정답 선지|정답:)/
const INTERNAL = /(why_tempting|how_to_reject|why_correct|answer_locus|choice_analysis|solve_procedure|sentence_index|passage_design|verdict|distractor|드레인|청크|chunk|analyst|\bv\d+\.\d+\b|item_id|TODO)/i

function textsOf(rec) {
  const a = rec.analysis ?? {}
  const out = []
  const push = (where, t) => typeof t === 'string' && t.trim() && out.push({ where, t })
  push('measured_ability', a.measured_ability)
  push('design_intent', a.design_intent)
  push('answer_locus.reasoning', a.answer_locus?.reasoning)
  for (const c of a.choice_analysis ?? []) {
    push(`choice${c.n}.why_correct`, c.why_correct)
    push(`choice${c.n}.why_tempting`, c.why_tempting)
    push(`choice${c.n}.how_to_reject`, c.how_to_reject)
  }
  ;(a.solve_procedure ?? []).forEach((s, i) => {
    push(`step${i + 1}.step`, s.step)
    push(`step${i + 1}.on_fail`, s.on_fail)
  })
  for (const s of rec.hint?.steps ?? []) push(`hint${s.n}`, s.text)
  return out
}

/** @returns {{code:string, where:string, note:string, auto:true}[]} */
export function autoFlags(rec) {
  const a = rec.analysis ?? {}
  const flags = []
  const add = (code, where, note) => flags.push({ code, where, note, auto: true })
  const answers = rec.answers?.length ? rec.answers : rec.answer != null ? [rec.answer] : []
  const choices = Array.isArray(rec.choices) ? rec.choices.map((c) => (typeof c === 'string' ? c : JSON.stringify(c))) : []

  // E — 정답 근거
  const quote = a.answer_locus?.quote
  if (!quote || !String(quote).trim() || !a.answer_locus?.reasoning) add('E0', 'answer_locus', 'quote 또는 reasoning 이 비었다')
  else {
    const hay = norm([rec.passage, rec.stem, ...choices].join(' '))
    const q = norm(quote).replace(/\s*\.\.\.\s*|\s*…\s*/g, '\u0000')
    const parts = q.split('\u0000').map((x) => x.trim()).filter((x) => x.length >= 4)
    if (parts.length && !parts.every((p) => hay.includes(p))) add('E2', 'answer_locus.quote', 'quote 가 지문·선지에 그대로 없다')
  }

  // C — 선지 해설
  const ca = a.choice_analysis ?? []
  const correctNs = ca.filter((c) => c.verdict === 'correct').map((c) => c.n)
  if (choices.length && ca.length !== choices.length) add('C0', 'choice_analysis', `해설 ${ca.length}개 · 선지 ${choices.length}개`)
  if (answers.length && (correctNs.length !== answers.length || !answers.every((n) => correctNs.includes(n))))
    add('C0', 'choice_analysis', `correct=${JSON.stringify(correctNs)} · 정답=${JSON.stringify(answers)}`)
  for (const c of ca) {
    if (c.verdict === 'correct' && String(c.why_correct ?? '').trim().length < 40) add('C4', `choice${c.n}.why_correct`, '비었거나 40자 미만')
    if (c.verdict === 'distractor' && !String(c.how_to_reject ?? '').trim()) add('C6', `choice${c.n}.how_to_reject`, 'how_to_reject 가 비었다')
  }

  // H — 단서가 답을 먼저 말하나
  const clues = [
    ...(a.solve_procedure ?? []).flatMap((s, i) => [
      { where: `step${i + 1}.step`, t: s.step },
      { where: `step${i + 1}.on_fail`, t: s.on_fail },
    ]),
    ...(rec.hint?.steps ?? []).map((s) => ({ where: `hint${s.n}`, t: s.text })),
  ].filter((x) => typeof x.t === 'string' && x.t.trim())
  const answerTexts = answers.map((n) => choices[n - 1]).filter(Boolean)
  for (const { where, t } of clues) {
    if (ANSWER_DECL.test(t)) add('H1', where, '답 선언 표현')
    const nt = norm(t)
    for (const at of answerTexts) {
      const na = norm(at)
      if (na.length >= 15 && nt.includes(na)) add('H2', where, '정답 선지 문장을 그대로 담는다')
      else if (/^\([a-c]\)\s*-\s*\([a-c]\)\s*-\s*\([a-c]\)$/.test(na) && nt.replace(/\s/g, '').includes(na.replace(/\s/g, ''))) add('H2', where, '정답 배열을 그대로 담는다')
    }
    if (answers.length === 1 && t.includes(`${CIRCLED[answers[0] - 1]}`) && /(넣|들어가|빼|관계 없|어긋)/.test(t)) add('H2', where, '정답 번호와 처리 동사가 한 문장에 있다')
  }

  // L — 학습자 말
  for (const { where, t } of textsOf(rec)) {
    if (INTERNAL.test(t)) add('L3', where, '내부 이름·작업 메모')
    for (const s of t.split(/(?<=[.?!다요])\s+/)) if (s.length > 200) { add('L2', where, `${s.length}자 문장`); break }
  }
  return flags
}

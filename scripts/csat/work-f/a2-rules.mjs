// scripts/csat/work-f/a2-rules.mjs
//
// **작업 F · A-2 — 표본에서 확정된 결함의 「모양」을 전수 검색 규칙으로 옮긴 것.** 순수 함수.
//
// 규칙은 확정 결함(research/a2/confirmed.json — 두 검수자 일치 또는 제3 판정)의 실제 문장에서 뽑았다.
// 판정이 아니라 **후보**다 — 전수 검색 결과는 표본을 눈으로 본 뒤에만 수정 대상으로 쓴다(A2_EVIDENCE_REVIEW.md).
//
//   memo     L3  학습자 칸의 작업 메모(자료 저장 방식 · 근거 단위 분할 · 복구 · 내부 필드 이름 · 정답표 언급)
//   concede  C2  how_to_reject 가 배제 근거를 스스로 부정하고 선호만 남김(「~ 가능하지만 / 불가능하지는 않다 / 다만 … 명료하다」)
//   template C4  정답 why_correct 가 틀 문장(「근거 단위와 극성이 반대이므로 X 가 들어가야 한다」)
//   cut      E1  quote 가 밑줄 · 번호 표지 바로 앞에서 잘려 핵심 낱말이 빠짐
//   long     L2  학습자 칸의 한 문장이 200자 초과
//   jargon   L1  설명 없는 전문 용어(확정 결함에 나온 낱말 목록)

const LEARNER_FIELDS = (a) => {
  const out = []
  const push = (where, t) => typeof t === 'string' && t.trim() && out.push({ where, t })
  push('measured_ability', a.measured_ability)
  push('design_intent', a.design_intent)
  push('answer_locus.reasoning', a.answer_locus?.reasoning)
  for (const c of a.choice_analysis ?? []) {
    push(`choice_analysis[n=${c.n}].why_correct`, c.why_correct)
    push(`choice_analysis[n=${c.n}].why_tempting`, c.why_tempting)
    push(`choice_analysis[n=${c.n}].how_to_reject`, c.how_to_reject)
    push(`choice_analysis[n=${c.n}].trap`, c.trap)
  }
  ;(a.solve_procedure ?? []).forEach((s, i) => {
    push(`solve_procedure[${i + 1}].step`, s.step)
    push(`solve_procedure[${i + 1}].on_fail`, s.on_fail)
  })
  return out
}

/** 한국어 문장 나누기 — 「다.」 「요.」 「다)」 · 물음표 뒤 공백에서만 자른다(영어 인용 안의 마침표에서 자르지 않는다) */
export const sentencesKo = (t) => String(t).split(/(?<=다\.|요\.|다\)|\?)\s+/).filter((s) => s.trim())

// L3 — 확정된 메모 문장의 고정 표현. 낱말 하나(예: 「복구」)가 아니라 작업 사정을 말하는 구로만 잡는다
export const MEMO_PATTERNS = [
  /선지 데이터는[^.]*저장돼/,
  /units\s*의 원문자 위치/,
  /요약문이 지문 끝 문장과 한 단위/,
  /「\(A\) \(B\)」\s*조각뿐/,
  /PDF 원문/,
  /복구(?:된|본|했)/,
  /predicted[A-Z]\w*/,
  /정답표(?:를|로|에서)?\s*근거로/,
  /선택지 번호 k/,
  /\[u\(k/,
  /\bGIVEN\b/,
  /원문 창|코퍼스|추출본|파싱|raw_block|columns2/,
]
// C2 — 배제 근거를 스스로 부정하는 양보(「가능하지만」 「불가능하지는 않다」 「금지되지 않는다」 「…인 것은 아니다. 다만」)와 선호 비교
export const CONCEDE = /(불가능하지는 않|불가능한 것은 아니|금지되지(?:는)? 않|가능하지만|받을 수 있지만|성립할 수 있지만|수도 있지만|것은 아니다\.\s*(?:다만|그러나)|이 더 (?:명료|직접적|자연스럽|선명)|가 더 (?:명료|직접적|자연스럽|선명)|(?:명료|직접적)하다\.?$)/
// C4 — 틀 문장
export const TEMPLATE_WHY = /근거 단위와 극성이 반대이므로|근거 단위의 (?:뜻|방향)과 (?:맞|반대)/
// L1 — 확정 결함에 나온 설명 없는 용어(괄호 풀이가 바로 붙어 있으면 결함이 아니다)
export const JARGON = ['극성', '총론', '각론', '화행', '환언', '귀결', '통사', '유비', '환유', '임자', '전칭', '진릿값', '분열문', '층위', '후치수식', '대동사', '선행어', '머리 명사', '한정어', '정관사구']

/** 문항 기록(a2-sample 의 record 모양) → 규칙별 후보 */
export function ruleHits(rec) {
  const a = rec.analysis ?? {}
  const hits = []
  const add = (rule, code, where, text, note) => hits.push({ rule, code, where, text, note })
  const fields = LEARNER_FIELDS(a)

  for (const { where, t } of fields) {
    for (const s of sentencesKo(t)) {
      const m = MEMO_PATTERNS.find((re) => re.test(s))
      if (m && !where.endsWith('.trap')) add('memo', 'L3', where, s.trim(), String(m))
    }
  }
  for (const c of a.choice_analysis ?? []) {
    if (c.verdict === 'distractor' && typeof c.how_to_reject === 'string') {
      for (const s of sentencesKo(c.how_to_reject)) if (CONCEDE.test(s)) add('concede', 'C2', `choice_analysis[n=${c.n}].how_to_reject`, s.trim(), '배제 근거를 스스로 부정 · 선호 비교')
    }
    if (c.verdict === 'correct' && typeof c.why_correct === 'string' && TEMPLATE_WHY.test(c.why_correct)) add('template', 'C4', `choice_analysis[n=${c.n}].why_correct`, c.why_correct, '틀 문장 why_correct')
  }
  const q = a.answer_locus?.quote
  if (typeof q === 'string' && q.trim() && typeof rec.passage === 'string') {
    const p = rec.passage
    const at = p.indexOf(q.trim())
    if (at >= 0) {
      const after = p.slice(at + q.trim().length).trimStart()
      // 문장이 끝난 인용(마침표 · 따옴표로 끝남) 뒤에 다음 문장의 번호가 오는 것은 정상이다(무관한 문장 · 도표) — 문장 중간에서 끊긴 것만
      if (!/[.?!"”’']\s*$/.test(q.trim()) && /^(?:[①②③④⑤]|\([a-e]\)|\[[a-e]\])/.test(after)) add('cut', 'E1', 'answer_locus.quote', q, `quote 바로 뒤가 밑줄 표지 「${after.slice(0, 12)}」`)
    }
  }
  for (const { where, t } of fields) {
    for (const s of sentencesKo(t)) if (s.length > 200) { add('long', 'L2', where, s.trim(), `${s.length}자`); break }
  }
  const seen = new Set()
  for (const { where, t } of fields) {
    for (const w of JARGON) {
      const i = t.indexOf(w)
      if (i < 0 || seen.has(`${where}|${w}`)) continue
      // 바로 뒤 괄호 풀이(「극성(긍정·부정 방향)」)가 있으면 설명이 있는 것으로 본다
      if (/^\s*\(/.test(t.slice(i + w.length))) continue
      seen.add(`${where}|${w}`)
      add('jargon', 'L1', where, w, `「${w}」`)
    }
  }
  return hits
}

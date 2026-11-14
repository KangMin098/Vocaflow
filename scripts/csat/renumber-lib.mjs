// scripts/csat/renumber-lib.mjs
//
// 문장 번호 맞추기 드레인(renumber-*)이 함께 쓰는 규칙 — export · validate · import 가 같은 식을 봐야 한다.

/** 분석 한 판본에서 글 · 번호가 들어 있는 칸(이 칸들만 뽑고, 이 칸들만 새 판본에서 바뀔 수 있다) */
export const CONTENT_FIELDS = ['measured_ability', 'design_intent', 'answer_locus', 'choice_analysis', 'solve_procedure']

/**
 * 글 속의 문장 번호 언급. 「7번 문장」 · 「3~4번 문장」 · 「2번째 문장」 · 「6번, … 10번 문장」 의 앞 번호 · 「10번 'I …'」 처럼
 * 「문장」 이 생략된 꼴까지 잡는다. 선지는 원문자(①~⑤)로 적으므로 「N번」 은 문장 번호로 본다. 「43번 문항」 처럼 문항 · 문제 · 선지 · 보기가
 * 바로 뒤따르면 문장 번호가 아니다(장문 묶음에서 실제로 나온다). 그 밖의 예외는 사람이 표본에서 본다.
 */
export const MENTION = /\d{1,2}(?:\s*[~∼～\-–]\s*\d{1,2})?\s*번(?:째)?(?!\s*(?:문항|문제|선지|보기))/g

/** 번호 언급의 숫자만 가린 글 — 두 판본이 「번호 말고는 같은가」 를 견주는 데 쓴다 */
export function maskMentions(text) {
  return String(text).replace(MENTION, (m) => m.replace(/\d{1,2}/g, '#'))
}

/** 판본 내용(칸 묶음)을 견줄 수 있게 편다: 번호 칸(sentence_index)은 지우고, 문자열은 번호를 가린다 */
export function maskedContent(analysis) {
  const walk = (v, key) => {
    if (key === 'sentence_index') return '#'
    if (typeof v === 'string') return maskMentions(v)
    if (Array.isArray(v)) return v.map((x) => walk(x, null))
    if (v && typeof v === 'object') return Object.fromEntries(Object.keys(v).sort().map((k) => [k, walk(v[k], k)]))
    return v
  }
  return JSON.stringify(Object.fromEntries(CONTENT_FIELDS.map((k) => [k, walk(analysis?.[k] ?? null, k)])))
}

/**
 * 「번호만 바꾼다」 의 유일한 예외 — out 이 `drops: [{ path, text }]` 로 **명시한** 문장 삭제.
 * 분석자가 자기 번호 기준을 설명한 문장(「인사말을 1번, …을 2번으로 세어 …」)은 번호를 옮기면 뜻이 깨지므로 통째로 뺀다.
 * 입력에서 그 글자를 똑같이 지운 것과 out 이 (번호 말고) 같아야 한다 — 적어 두지 않은 삭제 · 고쳐 쓰기는 여전히 떨어진다.
 * path 는 최상위 칸 이름(CONTENT_FIELDS 가운데 문자열 칸)만 받는다.
 */
export function applyDrops(analysis, drops) {
  if (!Array.isArray(drops) || !drops.length) return analysis
  const next = { ...analysis }
  for (const d of drops) {
    if (!CONTENT_FIELDS.includes(d?.path) || typeof next[d.path] !== 'string' || typeof d.text !== 'string' || !d.text) throw new Error(`drops: 받을 수 없는 항목 ${JSON.stringify(d?.path)}`)
    if (!next[d.path].includes(d.text)) throw new Error(`drops: 입력의 ${d.path} 에 그 글자가 없다`)
    next[d.path] = next[d.path].replace(d.text, '')
  }
  return next
}

/** 글에서 (번호들, 그 뒤 60자 안의 영어 인용) 쌍을 뽑는다 — 「N번 문장 'quote'」 가 정말 N번 문장의 글인지 견주는 데 쓴다 */
export function quotedMentions(text) {
  const out = []
  const re = /(\d{1,2})(?:\s*[~∼～\-–]\s*(\d{1,2}))?\s*번(?:째)?\s*(?:문장)?[^'"‘“]{0,12}['"‘“]([A-Za-z][^'"’”]{5,80})['"’”]/g
  for (const m of String(text).matchAll(re)) {
    const from = Number(m[1])
    const to = m[2] ? Number(m[2]) : from
    out.push({ numbers: Array.from({ length: Math.max(1, to - from + 1) }, (_, i) => from + i), quote: m[3] })
  }
  return out
}

export const normText = (s) => String(s ?? '').toLowerCase().replace(/[‘’`´]/g, "'").replace(/[“”]/g, '"').replace(/[–—]/g, '-').replace(/\s+/g, ' ').trim()

/** 판본 안의 모든 문자열을 한 줄씩(경로와 함께) */
export function strings(analysis) {
  const out = []
  const walk = (v, p) => {
    if (typeof v === 'string') out.push({ path: p, text: v })
    else if (Array.isArray(v)) v.forEach((x, i) => walk(x, `${p}[${i}]`))
    else if (v && typeof v === 'object') for (const k of Object.keys(v)) walk(v[k], p ? `${p}.${k}` : k)
  }
  for (const k of CONTENT_FIELDS) walk(analysis?.[k], k)
  return out
}

// apps/web/src/lib/play-factory/book-bundle.ts
// 책 꾸러미(설계서 3.1) — 책 한 권을 일곱 요소로 쓴다. 순수 검사·해시만(쓰기 없음).
// 꾸러미 글(질문·미션·카드)은 자체 집필한다. 수업안 문장은 가져오지 않는다. 원문 책 글은 바꾸지 않는다.

export const BUNDLE_SCHEMA = 'vocaflow/play-book-bundle@1'
export const TRY_KINDS = ['hidden_picture', 'order', 'repeat'] as const
export type TryKind = (typeof TRY_KINDS)[number]

export interface BundleQuestion {
  /** 보호자·안내 음성용 한국어 질문 */
  prompt_ko: string
  /** 고를 그림(원문 삽화 번호) 2~3개 */
  choices: number[]
  /** choices 안의 정답 위치 */
  answer: number
}

export interface PlayBookBundleElements {
  schema: typeof BUNDLE_SCHEMA
  /** 여는 장면 — Pip 가 가렸다가 보여 줄 책 속 물건(삽화 번호 + 낱말) */
  opening: { illustration: number; word: string }
  /** 이야기 — 원문 그대로(edition 이 있으면 승인된 판) */
  story: { source: 'original' | 'edition' }
  /** 낱말 — 책에 나온 Play 범위 낱말 3~6개 */
  words: string[]
  /** 이해 질문 2~3개 */
  questions: BundleQuestion[]
  /** 해 보기 */
  try: { kind: TryKind; note_ko: string }
  /** 우리 집에서 — 보호자 화면 한 줄 미션 */
  home_mission_ko: string
  /** 대화 카드 — 보호자 한국어 질문 + 아이가 답할 영어 한 문장 */
  talk_card: { question_ko: string; answer_en: string }
}

export interface BundleContext {
  /** 원문 삽화 수 */
  pageCount: number
  /** 책 본문(쪽 글) — 낱말이 실제로 책에 나오는지 본다 */
  bookTexts: readonly string[]
  /** Play 범위 낱말(핵심 + 사전 V1 이하 kid_safe) */
  allowed: ReadonlySet<string>
  hasApprovedEdition: boolean
}

export interface BundleCheck {
  passed: boolean
  issues: string[]
}

const len = (s: unknown, min: number, max: number) => typeof s === 'string' && s.trim().length >= min && s.trim().length <= max

export function bookWordSet(texts: readonly string[]): Set<string> {
  const out = new Set<string>()
  for (const t of texts) for (const w of t.toLowerCase().match(/[a-z']+/g) ?? []) {
    const base = w.replace(/'s$/, '')
    out.add(base)
    if (base.endsWith('s')) out.add(base.slice(0, -1))
    if (base.endsWith('es')) out.add(base.slice(0, -2))
  }
  return out
}

export function checkBookBundle(e: PlayBookBundleElements, ctx: BundleContext): BundleCheck {
  const issues: string[] = []
  const inPages = (n: unknown) => Number.isInteger(n) && (n as number) >= 0 && (n as number) < ctx.pageCount
  const inBook = bookWordSet(ctx.bookTexts)
  if (e?.schema !== BUNDLE_SCHEMA) issues.push(`schema 는 ${BUNDLE_SCHEMA}`)
  if (!e?.opening || !inPages(e.opening.illustration)) issues.push('여는 장면: 원문 삽화 번호가 범위 밖')
  if (!e?.opening || !len(e.opening.word, 1, 30)) issues.push('여는 장면: 낱말 필요')
  else {
    const w = e.opening.word.trim().toLowerCase()
    if (!inBook.has(w)) issues.push(`여는 장면: "${w}" 는 책에 없는 낱말`)
    if (!ctx.allowed.has(w)) issues.push(`여는 장면: "${w}" 는 Play 범위 밖`)
  }
  if (e?.story?.source !== 'original' && e?.story?.source !== 'edition') issues.push('이야기: original 또는 edition')
  if (e?.story?.source === 'edition' && !ctx.hasApprovedEdition) issues.push('이야기: 승인된 판이 없다')
  const words = Array.isArray(e?.words) ? e.words.map((w) => String(w).trim().toLowerCase()) : []
  if (words.length < 3 || words.length > 6) issues.push('낱말: 3~6개')
  if (new Set(words).size !== words.length) issues.push('낱말: 중복')
  for (const w of words) {
    if (!inBook.has(w)) issues.push(`낱말: "${w}" 는 책에 없는 낱말`)
    if (!ctx.allowed.has(w)) issues.push(`낱말: "${w}" 는 Play 범위 밖`)
  }
  const qs = Array.isArray(e?.questions) ? e.questions : []
  if (qs.length < 2 || qs.length > 3) issues.push('이해 질문: 2~3개')
  qs.forEach((q, i) => {
    if (!len(q?.prompt_ko, 4, 80)) issues.push(`이해 질문 ${i + 1}: 질문 4~80자`)
    const c = Array.isArray(q?.choices) ? q.choices : []
    if (c.length < 2 || c.length > 3 || !c.every(inPages) || new Set(c).size !== c.length) issues.push(`이해 질문 ${i + 1}: 서로 다른 삽화 2~3개`)
    if (!Number.isInteger(q?.answer) || q.answer < 0 || q.answer >= c.length) issues.push(`이해 질문 ${i + 1}: 정답 위치`)
  })
  if (!TRY_KINDS.includes(e?.try?.kind as TryKind)) issues.push(`해 보기: ${TRY_KINDS.join('·')}`)
  if (!len(e?.try?.note_ko, 4, 120)) issues.push('해 보기: 설명 4~120자')
  if (!len(e?.home_mission_ko, 4, 80)) issues.push('우리 집에서: 한 줄 4~80자')
  if (!len(e?.talk_card?.question_ko, 4, 80)) issues.push('대화 카드: 한국어 질문 4~80자')
  if (!len(e?.talk_card?.answer_en, 2, 60)) issues.push('대화 카드: 영어 한 문장 2~60자')
  else {
    const off = (e.talk_card.answer_en.toLowerCase().match(/[a-z']+/g) ?? []).map((w) => w.replace(/'s$/, '')).filter((w) => !ctx.allowed.has(w) && !ctx.allowed.has(w.replace(/s$/, '')))
    if (off.length) issues.push(`대화 카드: Play 범위 밖 낱말 ${[...new Set(off)].join(', ')}`)
  }
  return { passed: issues.length === 0, issues }
}

export function bundleTemplate(): PlayBookBundleElements {
  return {
    schema: BUNDLE_SCHEMA,
    opening: { illustration: 0, word: '' },
    story: { source: 'original' },
    words: [],
    questions: [{ prompt_ko: '', choices: [0, 1], answer: 0 }, { prompt_ko: '', choices: [0, 1], answer: 0 }],
    try: { kind: 'repeat', note_ko: '' },
    home_mission_ko: '',
    talk_card: { question_ko: '', answer_en: '' },
  }
}

// apps/web/src/lib/csat/cause-probe/build.ts
//
// **원인 확인 미니 문항 · 단계별 힌트 생성기(S4 「오답 후속 확인」 P) — 순수 함수. 규칙 판본 `probe-3`.**
// probe-3(S6 §0): 근거(evidence)는 닫힘(CLOSED_KINDS) · 요지형 유형의 힌트는 4단계까지. 그 밖은 probe-2 와 같다.
// 발행 기출 분석 자료(필수 낱말 · 정답 근거 위치 · 선지 해설)에서 미니 문항 6종과 힌트 단계의 **뼈대**를 만든다.
// 기준서: 공유 폴더 S4_SPEC_cause-evidence.md §2 · S5_ORDER_A_probe-fix.md · `_s/cause-evidence/MINI_SPEC_ref-stem.md`.
// 저장 · 화면은 여기에 없다.
//
// 두 층: 자료만으로 끝나는 것(`ready` — 근거 · 발문 · 힌트 ① ②) / 글을 써야 하는 것(`needs_authoring` — 낱말 · 문장 · 대조 · 지칭 · 힌트 ③~⑤).
// 못 만들면 사유(`skip`)를 돌려준다 — 빈 문항을 만들지 않는다.
//
// probe-2 에서 바꾼 것(1판 표본 검수 미달 — `_s/cause-evidence/e2-e3-review.md`):
//   (가) 문장: 정답을 다시 말하는 결정 문장을 묻지 않는다 → 근거 문장 **곁의 가장 복잡한 문장**(근거 문장 · 밑줄 · 선지 번호가 든 문장 제외)
//   (나) 힌트: 선지가 자리 · 밑줄인 유형은 마지막(⑤ 논리 관계) 단계를 두지 않는다(그 설명이 곧 답이다). 근거 번호가 문장 범위 밖이면 만들지 않는다
//   (다) 근거: 「글의 뜻을 묻는」 유형에만 · 분석의 인용문이 그 번호의 문장에 실제로 있을 때만 · 오답 보기는 근거 문장과 그 이웃을 피한다
//   (라) 대조: 어긋난 조각이 하나뿐일 때만(글 채우기가 확인 — 아니면 「맞지 않음」) · 「틀린 방식」 표시
//   (마) 낱말: 사전의 첫 뜻을 그대로 쓰지 않는다 → 문맥 뜻을 글 채우기가 정한다. 지문에 없는 낱말 · 정답 선지와 어근이 같은 낱말 제외
//   지칭(ref) · 발문(stem) 2종 추가. 표시 4종: 낱말 깊이 · 문장의 문법 의존 · 대조의 틀린 방식 · 힌트 마지막 단계의 관계 종류
//
// 기존 흐름과의 관계: 「판단 먼저」 의 근거 문장 짚기(item-answer 의 evidenceSentence · evidenceMatch)가 근거 미니 문항과 같은 것을 잰다
// → 판단 단계에서 이미 근거 문장을 짚었으면 근거 미니 문항은 내지 않고 그 기록을 쓴다(`reuse` 표시).

// probe-4(S15 §0-1): 근거 문장이 곧 정답인 유형(주장 · 요지 · 주제 · 제목 · 빈칸 · 요약)의 힌트는 3단계(낱말 뜻)에서 끝낸다 — 근거 문장 해석이 정답을 말해 버린다.
//   그 밖의 유형은 마지막 단계 글이 정답 선지와 내용어가 크게 겹치면 그 단계를 버린다(`trimLeakyHint` — 검수 전에 거른다).
//   이미 실린 행(probe-3 · 관문 통과분)은 그대로 둔다 — 새 규칙은 앞으로 만드는 것부터.
// probe-5(작업 F · A-1): 힌트 ② 의 문장 범위가 지문 전체이면(①「힌트 없이」 보다 주는 것이 없다 — 검수 a · b 가 같은 6건을 떨어뜨림)
//   앞뒤 한 문장 여유를 빼고 근거 문장만으로 좁힌다. 그래도 지문 전체이면 ② 를 「단서의 종류」 한 줄(글 채우기)로 바꾼다.
// probe-7(작업 F · A-1): 글 채우기가 본 문장 목록(문장 단위 표)의 번호가 화면 문장 지도(splitSentences(passage) — 옛 형식 삽입 문항은 주어진 문장이 1번)와
//   다른 문항은 번호를 쓰는 것(문장 · 지칭 · 근거 미니 문항, 힌트)을 만들지 않는다. 판정은 내보내기가 두 목록을 대 보고 `sentencesMatchScreen` 으로 넘긴다.
export const PROBE_REV = 'probe-7'
/** probe-7 — 번호를 쓰는 것을 만들지 않는 사유 */
export const SCREEN_MISMATCH_REASON = '문장 번호가 화면 문장 지도와 다름'
const NUMBERED_KINDS: ReadonlySet<ProbeKind> = new Set<ProbeKind>(['sentence', 'ref', 'evidence'])
/** 다시 풀기를 여는 힌트 단계 수의 하한 */
export const HINT_MIN_STEPS = 3
export type ProbeKind = 'vocab' | 'sentence' | 'evidence' | 'contrast' | 'ref' | 'stem'
export const PROBE_KINDS: ProbeKind[] = ['vocab', 'sentence', 'evidence', 'contrast', 'ref', 'stem']

export interface ProbeSource {
  itemId: string
  typeId: string | null
  /** 본 문항 발문 */
  stem: string
  /** 문장 단위 글(1번 문장 = index 0) */
  sentences: string[]
  choices: string[]
  answer: number
  requiredVocab: string[]
  /** 정답 근거 문장 번호(1부터) */
  evidenceSentences: number[]
  /** 분석이 근거로 인용한 구절(원문 그대로) */
  evidenceQuote: string | null
  evidenceReasoning: string | null
  /** 오답 선지 해설 — n(1~5) · 끌리는 이유 · 소거 방법 */
  distractors: { n: number; whyTempting: string | null; howToReject: string | null }[]
  /** 낱말 → 사전 뜻 후보(문맥 뜻은 글 채우기가 고른다) */
  meaningOf: (word: string) => string | null
  /** probe-7 — sentences 의 번호가 화면 문장 지도의 번호와 같은가(모르면 생략 = 같다고 본다) */
  sentencesMatchScreen?: boolean
}

export interface Mini {
  kind: ProbeKind
  status: 'ready' | 'needs_authoring'
  /** 판단 단계의 기록으로 대신할 수 있는가(근거 미니 문항) */
  reuse?: 'judge-first-evidence'
  stem: string
  /** ready 면 채워져 있다. needs_authoring 이면 비어 있고 target 을 드레인이 읽는다 */
  options: string[]
  answer: number | null
  target: Record<string, unknown>
}
export interface Skip { kind: ProbeKind; reason: string }
export interface HintStep { n: 1 | 2 | 3 | 4 | 5; status: 'ready' | 'needs_authoring'; text: string | null; target?: Record<string, unknown> }
export interface HintPlan { steps: HintStep[]; lastStep: 3 | 4 | 5 }
export interface ProbeSet { itemId: string; rev: string; minis: Mini[]; skipped: Skip[]; hints: HintPlan | null; hintSkip: string | null }

/** 선지가 「자리 · 배열」 인 유형 — 근거 위치와 선지 대조가 본 문항의 답과 같아진다 */
const POSITION_TYPES = new Set(['R-INSERT', 'R-ORDER', 'X-ORDER', 'R-IRRELEVANT'])
/** 「일치하지 않는 것」 유형 — 오답 선지가 지문과 맞는 참 진술이라 「어긋난 부분 짚기」 가 성립하지 않는다 */
const NOT_MATCH_TYPES = new Set(['R-FACT', 'X-FACT', 'R-NOTICE', 'R-CHART'])
/** 선지가 낱말 · 형태 · 밑줄 하나인 유형 — 낱말 뜻 · 결정 문장이 본 문항의 답을 흘린다 */
const WORD_CHOICE_TYPES = new Set(['R-VOCAB', 'X-VOCAB', 'R-GRAMMAR', 'X-REFER', 'R-REFER'])
/** 「글의 뜻을 묻는」 유형 — 근거 문장이 지문의 한 자리로 정해질 수 있다 */
const MEANING_TYPES = new Set(['R-BLANK', 'R-BLANK2', 'X-BLANK', 'X-BLANK2', 'R-GIST', 'R-TOPIC', 'R-TITLE', 'X-TITLE', 'R-CLAIM', 'R-IMPLY', 'R-SUMMARY', 'R-MOOD', 'R-PURPOSE'])
/** 요지형 유형 — 정답이 글의 요지 그 자체라 「근거 사이의 관계 설명」(5단계)이 정답 선지를 다시 말한다 → 힌트는 4단계까지(S6 §0-2) */
const GIST_TYPES = new Set(['R-PURPOSE', 'R-MOOD', 'R-CLAIM', 'R-GIST', 'R-TOPIC', 'R-TITLE', 'X-TITLE'])
/**
 * 닫힌 종류(S6 §0-1) — 근거 미니 문항은 접었다. 판단 단계의 「근거 문장 짚기」 기록으로 대신한다.
 * 생성 규칙은 지우지 않고 남긴다(뼈대는 내되 채우지도 열지도 않는다).
 */
export const CLOSED_KINDS: ReadonlySet<ProbeKind> = new Set<ProbeKind>(['evidence'])
/** 안내문 · 도표 — 문장 단위가 항목 · 표라 문장 · 힌트 재료로 쓸 수 없다 */
const LAYOUT_TYPES = new Set(['R-NOTICE', 'R-CHART'])

function hash(s: string): number {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) }
  return h >>> 0
}
function shuffled<T>(xs: T[], seed: string): T[] {
  return xs.map((x, i) => ({ x, k: hash(`${seed}|${i}`) })).sort((a, b) => a.k - b.k).map((e) => e.x)
}
const wordCount = (s: string) => s.trim().split(/\s+/).filter(Boolean).length
const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim()
/** 밑줄 · 선지 번호 · 빈칸이 든 문장 — 본 문항이 묻는 바로 그 자리 */
const MARKED = /[①②③④⑤]|\(\s*[A-Ea-e]\s*\)|_{3,}|\[\s*[A-E]\s*\]/
const SUBORD = /\b(that|which|who|whom|whose|what|when|where|while|whether|if|because|although|though|since|unless|until|once|whereas)\b/gi
/** 문장 복잡도 — 낱말 수 + 6 × 종속 표지 수(가상 학습자 수준표의 간이 규칙과 같다) */
export const complexity = (s: string) => wordCount(s) + 6 * (s.match(SUBORD)?.length ?? 0)
const inRange = (src: ProbeSource) => src.evidenceSentences.length > 0 && src.evidenceSentences.every((n) => Number.isInteger(n) && n >= 1 && n <= src.sentences.length)

function vocabMini(src: ProbeSource): Mini | Skip {
  if (WORD_CHOICE_TYPES.has(src.typeId ?? '')) return { kind: 'vocab', reason: '선지가 낱말 · 형태인 유형 — 뜻 보기가 본 문항의 답을 흘릴 수 있다' }
  const passage = ` ${norm(src.sentences.join(' '))} `
  const choiceWords = norm(src.choices.join(' ')).split(' ').filter((w) => w.length >= 4)
  const cands = src.requiredVocab
    .map((w) => w.trim())
    .filter((w) => /^[A-Za-z][A-Za-z'-]*$/.test(w))
    // 지문에 실제로 나온 낱말만(어미가 붙은 꼴 포함) — 잘린 지문 · 분석이 덧붙인 낱말 제외
    .filter((w) => !src.sentences.length || new RegExp(` ${norm(w).replace(/(e|y)$/, '')}[a-z]{0,4} `).test(passage))
    // 정답 · 오답 선지의 낱말과 어근(앞 5글자)이 같은 낱말 제외 — 뜻을 알려 주면 선지가 풀린다
    .filter((w) => !choiceWords.some((c) => c.slice(0, 5) === norm(w).slice(0, 5)))
    .map((w) => ({ w, m: src.meaningOf(w) }))
    .filter((x): x is { w: string; m: string } => Boolean(x.m))
  if (!cands.length) return { kind: 'vocab', reason: src.requiredVocab.length ? '쓸 수 있는 낱말이 없다(구 · 지문에 없는 낱말 · 선지와 어근이 같은 낱말 · 사전에 없는 낱말 제외 뒤)' : '필수 낱말 없음' }
  const pick = shuffled(cands, `${src.itemId}|vocab`)[0]
  return {
    kind: 'vocab', status: 'needs_authoring', stem: `이 글에서 「${pick.w}」 의 뜻으로 알맞은 것은?`, options: [], answer: null,
    target: { word: pick.w, dictionary: pick.m, want: '이 글의 문맥에 맞는 뜻 1 + 다른 낱말의 뜻 3(서로 뚜렷이 다른 것). 사전의 첫 뜻이 문맥과 다르면 문맥 뜻을 쓴다', flag: 'depth — 이 글에서의 뜻이 그 낱말의 가장 흔한 뜻이 아니면(다의 · 연어 · 문맥 뜻) true' },
  }
}

/** 문장 미니 문항이 겨냥할 문장 — 근거 문장의 이웃(±2) 가운데 가장 복잡한 것. 근거 문장 · 표시가 든 문장 · 짧은 문장은 제외 */
function pathSentence(src: ProbeSource): number | null {
  const ev = new Set(src.evidenceSentences)
  const near = new Set<number>()
  for (const n of src.evidenceSentences) for (let d = -2; d <= 2; d++) near.add(n + d)
  const cands = [...near]
    .filter((n) => n >= 1 && n <= src.sentences.length && !ev.has(n))
    .map((n) => ({ n, s: src.sentences[n - 1] }))
    .filter((x) => wordCount(x.s) >= 12 && !MARKED.test(x.s))
    .sort((a, b) => complexity(b.s) - complexity(a.s) || a.n - b.n)
  return cands[0]?.n ?? null
}

function sentenceMini(src: ProbeSource): Mini | Skip {
  const t = src.typeId ?? ''
  if (LAYOUT_TYPES.has(t)) return { kind: 'sentence', reason: '안내문 · 도표 — 문장 단위가 항목 · 표다' }
  if (!src.sentences.length) return { kind: 'sentence', reason: '문장 단위 자료 없음' }
  if (!inRange(src)) return { kind: 'sentence', reason: src.evidenceSentences.length ? '근거 문장 번호가 문장 단위 범위 밖' : '정답 근거 문장 번호 없음' }
  const n = pathSentence(src)
  if (n == null) return { kind: 'sentence', reason: '근거 문장 곁에 물을 만한 문장이 없다(12단어 이상 · 밑줄/선지 번호 없는 문장)' }
  return {
    kind: 'sentence', status: 'needs_authoring', stem: `${n}번 문장의 뜻과 같은 것은?`, options: [], answer: null,
    target: { sentence: n, text: src.sentences[n - 1], want: '바른 뜻 1 + 구조를 한 곳씩 잘못 읽은 뜻 3. 본 문항의 정답 선지와 같은 내용이 되면 「맞지 않음」', flag: 'grammar — 오답 보기가 문법 구조(수식 · 절 · 부정/비교 범위 · 주어/목적어) 오독으로 갈리면 true' },
  }
}

function evidenceMini(src: ProbeSource): Mini | Skip {
  const t = src.typeId ?? ''
  if (POSITION_TYPES.has(t)) return { kind: 'evidence', reason: '선지가 자리 · 배열인 유형 — 근거 위치가 곧 본 문항의 답이다' }
  if (!MEANING_TYPES.has(t)) return { kind: 'evidence', reason: '글의 뜻을 묻는 유형이 아니다(어법 · 어휘 · 지칭은 근거 문장이 밑줄 문장 · 일치 · 안내문 · 도표는 근거가 선지마다 다르다)' }
  if (!src.sentences.length) return { kind: 'evidence', reason: '문장 단위 자료 없음' }
  if (!inRange(src)) return { kind: 'evidence', reason: src.evidenceSentences.length ? '근거 문장 번호가 문장 단위 범위 밖' : '정답 근거 문장 번호 없음' }
  // 분석의 인용문이 그 번호의 문장에 실제로 있어야 한다 — 번호가 어긋난 문항을 거른다
  const q = norm(src.evidenceQuote ?? '')
  const head = q.split(' ').slice(0, 6).join(' ')
  const correct = head.length >= 8 ? src.evidenceSentences.find((n) => norm(src.sentences[n - 1]).includes(head)) : undefined
  if (correct == null) return { kind: 'evidence', reason: '분석의 인용문이 근거 문장 번호의 문장에 없다(번호 어긋남 또는 인용 없음)' }
  if (src.evidenceSentences.length > 2) return { kind: 'evidence', reason: '근거가 세 문장 이상 — 한 문장으로 정해지지 않는다' }
  // 오답 보기는 근거 문장과 그 바로 앞뒤를 피한다(같은 내용을 이어 말하는 문장이 답이 될 수 있다)
  const avoid = new Set<number>()
  for (const n of src.evidenceSentences) for (const d of [-1, 0, 1]) avoid.add(n + d)
  const others = src.sentences.map((_, i) => i + 1).filter((n) => !avoid.has(n))
  if (others.length < 3) return { kind: 'evidence', reason: '근거와 그 이웃을 뺀 문장이 3개 미만' }
  const options = [correct, ...shuffled(others, `${src.itemId}|ev`).slice(0, 3)].sort((a, b) => a - b)
  return { kind: 'evidence', status: 'ready', reuse: 'judge-first-evidence', stem: '답을 정하는 데 가장 결정적인 문장은 몇 번 문장인가?', options: options.map((n) => `${n}번 문장`), answer: options.indexOf(correct) + 1, target: { sentence: correct, all: src.evidenceSentences } }
}

function contrastMini(src: ProbeSource): Mini | Skip {
  const t = src.typeId ?? ''
  if (POSITION_TYPES.has(t)) return { kind: 'contrast', reason: '선지가 자리 · 배열인 유형 — 짚을 「어긋난 부분」 이 없다' }
  if (NOT_MATCH_TYPES.has(t)) return { kind: 'contrast', reason: '「일치하지 않는 것」 유형 — 오답 선지가 지문과 맞는 참 진술이다' }
  if (WORD_CHOICE_TYPES.has(t)) return { kind: 'contrast', reason: '선지가 낱말 · 형태 하나인 유형 — 조각으로 나눌 수 없다' }
  const ok = src.distractors.filter((d) => d.n !== src.answer && d.howToReject && d.n >= 1 && d.n <= src.choices.length && wordCount(src.choices[d.n - 1]) >= 3)
  if (!ok.length) return { kind: 'contrast', reason: '소거 방법이 적힌 3낱말 이상 오답 선지가 없다' }
  // 겨냥 선지는 호출하는 쪽이 학습자가 고른 오답으로 바꿀 수 있다 — 여기서는 끌리는 이유가 적힌 첫 선지
  const d = ok.find((x) => x.whyTempting) ?? ok[0]
  return {
    kind: 'contrast', status: 'needs_authoring', stem: `선지 ${d.n} 에서 본문과 어긋나는 부분은?`, options: [], answer: null,
    target: { option: d.n, optionText: src.choices[d.n - 1], howToReject: d.howToReject, candidates: ok.map((x) => x.n), want: '선지를 2~3 조각으로 나누고 본문과 어긋나는 조각 하나를 표시. 어긋난 조각이 둘 이상이거나 선지 전체가 어긋나면 「맞지 않음」', flag: 'mode — 틀린 방식 8종 가운데 하나' },
  }
}

const REF_EXPR = /\b(this|that|these|those|such)\s+[a-z]+|\b(it|they|them|its|their|this|that|these|those)\b/i
function refMini(src: ProbeSource): Mini | Skip {
  const t = src.typeId ?? ''
  if (t === 'R-REFER' || t === 'X-REFER') return { kind: 'ref', reason: '지칭 유형 — 본 문항이 묻는 바로 그것이다' }
  if (LAYOUT_TYPES.has(t)) return { kind: 'ref', reason: '안내문 · 도표 — 문장 단위가 항목 · 표다' }
  if (!src.sentences.length) return { kind: 'ref', reason: '문장 단위 자료 없음' }
  if (!inRange(src)) return { kind: 'ref', reason: src.evidenceSentences.length ? '근거 문장 번호가 문장 단위 범위 밖' : '정답 근거 문장 번호 없음' }
  const near = new Set<number>()
  for (const n of src.evidenceSentences) for (const d of [-1, 0, 1]) near.add(n + d)
  // 선행 내용이 다른 문장에 있어야 하므로 첫 문장은 뺀다. 밑줄 · 선지 번호가 든 문장도 뺀다
  const cands = [...near].filter((n) => n >= 2 && n <= src.sentences.length && !MARKED.test(src.sentences[n - 1]) && REF_EXPR.test(src.sentences[n - 1])).sort((a, b) => a - b)
  if (!cands.length) return { kind: 'ref', reason: '지시 표현 없음(결정 문장과 그 앞뒤에)' }
  return {
    kind: 'ref', status: 'needs_authoring', stem: '밑줄 친 표현이 가리키는 것은?', options: [], answer: null,
    target: { sentences: cands, want: '이 문장들 가운데 선행 내용이 **다른 문장**에 있는 지시 표현 하나 → 정답 1(지문 속 실제 선행 내용) + 오답 2(지문에 실제로 나오는 다른 명사구 · 내용). 가리키는 것이 본 문항 정답과 같은 내용이거나 둘로 읽히면 「맞지 않음」' },
  }
}

/** 발문 요구 — 요구를 잘못 잡을 여지가 있는 문항에만. [정답, 극성을 뒤집은 것, 대상을 바꾼 것] */
function stemDemand(src: ProbeSource): { demand: string; polarity: 'negative' | 'positive'; options: [string, string, string] } | null {
  const s = src.stem
  const t = src.typeId ?? ''
  if (t === 'R-IRRELEVANT' || /관계\s*없는 문장|흐름과 관계/.test(s)) return { demand: 'irrelevant-sentence', polarity: 'negative', options: ['글의 흐름에서 벗어난 문장 하나', '글의 흐름에 꼭 필요한 문장 하나', '글의 주제를 가장 잘 나타내는 문장 하나'] }
  if (/가리키는 대상이.*다른/.test(s)) return { demand: 'different-referent', polarity: 'negative', options: ['가리키는 대상이 나머지와 다른 것 하나', '가리키는 대상이 나머지와 같은 것 하나', '글쓴이를 가리키는 것 하나'] }
  if (/쓰임이.*적절하지\s*않은/.test(s)) return { demand: 'wrong-word-use', polarity: 'negative', options: ['문맥에 맞지 않게 쓰인 낱말 하나', '문맥에 가장 잘 맞게 쓰인 낱말 하나', '어법에 맞지 않는 표현 하나'] }
  if (/어법상.*(틀린|어색한|적절하지\s*않은)/.test(s)) return { demand: 'wrong-grammar', polarity: 'negative', options: ['어법에 맞지 않는 것 하나', '어법에 맞는 것 하나', '문맥상 뜻이 어색한 낱말 하나'] }
  if (/도표.*일치하지\s*않는/.test(s)) return { demand: 'not-match-chart', polarity: 'negative', options: ['도표의 내용과 맞지 않는 것 하나', '도표의 내용과 맞는 것 하나', '도표에서 알 수 없는 것 하나'] }
  if (/일치하지\s*않는|적절하지\s*않은|아닌 것|않는 것/.test(s)) return { demand: 'not-match', polarity: 'negative', options: ['글의 내용과 맞지 않는 것 하나', '글의 내용과 맞는 것 하나', '글쓴이가 주장하는 것 하나'] }
  if (/\(A\).*\(B\).*\(C\)/.test(s)) return { demand: 'triple', polarity: 'positive', options: ['(A) · (B) · (C) 세 자리에 들어갈 말이 모두 맞는 짝', '(A) · (B) · (C) 가운데 한 자리에만 맞는 말', '(A) · (B) · (C) 세 자리에 들어갈 말이 모두 틀린 짝'] }
  if (t === 'R-SUMMARY' || /\(A\).*\(B\)/.test(s)) return { demand: 'pair', polarity: 'positive', options: ['(A) 와 (B) 두 빈칸에 들어갈 말이 모두 맞는 짝', '(A) 빈칸에 들어갈 말 하나', '글의 제목으로 알맞은 것 하나'] }
  return null
}
function stemMini(src: ProbeSource): Mini | Skip {
  const d = stemDemand(src)
  if (!d) return { kind: 'stem', reason: '단순 발문' }
  const options = shuffled(d.options.slice(), `${src.itemId}|stem`)
  return { kind: 'stem', status: 'ready', stem: '이 문제에서 골라야 하는 것은?', options, answer: options.indexOf(d.options[0]) + 1, target: { polarity: d.polarity, demand: d.demand } }
}

/** 근거 문장이 곧 정답인 유형 — 근거 문장의 해석 · 관계 설명이 정답 선지를 다시 말한다(S12 검수: 떨어진 힌트의 대부분) */
export const EVIDENCE_IS_ANSWER_TYPES: ReadonlySet<string> = new Set(['R-CLAIM', 'R-GIST', 'R-TOPIC', 'R-TITLE', 'X-TITLE', 'R-BLANK', 'X-BLANK', 'R-SUMMARY'])
/**
 * 5단계(근거 문장 사이의 관계 설명)를 두지 않는 유형(S16 §0-4) — 관계 설명이 정답을 말해 버린다:
 * 함축 의미(R-IMPLY — 영어 선지를 우리말로 풀어 쓰게 된다) · 장문 내용 불일치(X-FACT — 선지와 반대되는 내용을 그대로 말한다).
 * S12 검수에서 이 두 유형의 떨어진 힌트 5건이 모두 5단계에서 났다. 4단계(문장 해석)까지는 둔다.
 * probe-6(작업 F · A-1): 내용 일치 · 불일치(R-FACT)도 더한다 — 1 · 2차 검수에서 R-FACT 5단계 힌트 8개가 모두 떨어졌다(「어긋나는 사실 + 그 선지를 보라」 가 곧 답).
 *   이미 4단계인 X-FACT 는 9개 중 8개가 통과했다.
 */
export const NO_RELATION_STEP_TYPES: ReadonlySet<string> = new Set(['R-IMPLY', 'X-FACT', 'R-FACT'])

const HINT_STOP = new Set(['that', 'this', 'with', 'from', 'have', 'been', 'were', 'will', 'would', 'their', 'there', 'which', 'when', 'what', 'more', 'than', 'they', 'them', 'into', 'about', 'also', 'such', 'other', 'some', 'only'])
/** 내용어 — 영어는 4자 이상(흔한 기능어 제외) · 우리말은 2자 이상 낱말의 앞 두 글자(조사 · 어미가 달라도 같은 낱말로 본다) */
function contentWords(text: string): Set<string> {
  const out = new Set<string>()
  for (const w of text.toLowerCase().match(/[a-z]+(?:['’][a-z]+)?/g) ?? []) if (w.length >= 4 && !HINT_STOP.has(w)) out.add(w)
  for (const w of text.match(/[가-힣]{2,}/g) ?? []) out.add(w.slice(0, 2))
  return out
}
/** 겹침 판정의 문턱 — 정답 선지 내용어의 이 비율 이상이 힌트 글에 나오면 정답을 말한 것으로 본다 */
export const HINT_LEAK_OVERLAP = 0.6
/**
 * ⚠️ 지금 자료에서는 걸리는 것이 없다(2026-11-15 실측: S12 의 요지형 아닌 힌트 57건에 대 보니 0건). 그 유형에서 떨어진 힌트는
 * 영어 선지를 우리말로 풀어 쓴 것이거나(낱말이 겹치지 않는다) 선지와 반대 내용을 말한 것이라 낱말 겹침으로는 잡히지 않는다 —
 * 그런 유형은 `NO_RELATION_STEP_TYPES` 처럼 단계 수 규칙으로 막는다. 이 판정은 정답 표현을 그대로 옮겨 적는 실수의 안전망으로 남긴다.
 *
 * 힌트 한 단계의 글이 정답 선지를 다시 말하는가 — 정답 선지의 내용어가 2개 이상이고 그 가운데 `HINT_LEAK_OVERLAP` 이상이 힌트 글에 나온다.
 * 선지가 자리 · 기호(① · (A)-(C)-(B))라 내용어가 없으면 판정하지 않는다(false). 우리말 선지 · 영어 선지를 같은 말끼리만 견준다.
 */
export function hintStepLeaks(stepText: string, correctChoice: string | null | undefined): boolean {
  const want = contentWords(String(correctChoice ?? ''))
  if (want.size < 2) return false
  const got = contentWords(stepText)
  let hit = 0
  for (const w of want) if (got.has(w)) hit += 1
  return hit / want.size >= HINT_LEAK_OVERLAP
}
/**
 * 마지막 단계가 정답 선지를 다시 말하면 그 단계를 버린다(한 단계만 — 3단계 아래로는 줄이지 않는다).
 * 돌려주는 trimmedFrom = 버리기 전 단계 수(버리지 않았으면 null).
 */
export function trimLeakyHint<T extends { n: number; text: string }>(steps: readonly T[], correctChoice: string | null | undefined): { steps: T[]; trimmedFrom: number | null } {
  if (steps.length <= HINT_MIN_STEPS || !hintStepLeaks(steps[steps.length - 1].text, correctChoice)) return { steps: steps.slice(), trimmedFrom: null }
  return { steps: steps.slice(0, -1), trimmedFrom: steps.length }
}

function hintPlan(src: ProbeSource): HintPlan | string {
  const t = src.typeId ?? ''
  if (LAYOUT_TYPES.has(t)) return '안내문 · 도표 — 문장 단위가 항목 · 표다'
  if (!src.sentences.length) return '문장 단위 자료 없음'
  if (!src.evidenceSentences.length) return '정답 근거 문장 번호 없음'
  if (!inRange(src)) return '근거 문장 번호가 문장 단위 범위 밖'
  const total = src.sentences.length
  let lo = Math.max(1, Math.min(...src.evidenceSentences) - 1)
  let hi = Math.min(total, Math.max(...src.evidenceSentences) + 1)
  // probe-5: 범위가 지문 전체면 여유 없이 근거 문장만으로 좁힌다 · 그래도 전체면 ② 는 범위 대신 단서의 종류
  if (lo === 1 && hi === total) { lo = Math.min(...src.evidenceSentences); hi = Math.max(...src.evidenceSentences) }
  const rangeIsWhole = lo === 1 && hi === total
  // 선지가 자리 · 밑줄인 유형: 근거 범위 · 논리 관계 설명이 곧 답이다 → ② 는 단서의 종류만, 마지막 단계는 ④ 까지
  const answerIsPlace = POSITION_TYPES.has(t) || WORD_CHOICE_TYPES.has(t)
  // 요지형 유형: 관계 설명이 정답 선지를 다시 말한다 → 마지막 단계는 ④(문장 해석)까지
  const fourOnly = answerIsPlace || GIST_TYPES.has(t) || NO_RELATION_STEP_TYPES.has(t)
  // 근거 문장이 곧 정답인 유형 — ③(낱말 뜻)에서 끝낸다. ④ · ⑤ 는 만들지 않는다
  const threeOnly = EVIDENCE_IS_ANSWER_TYPES.has(t)
  const steps: HintStep[] = [
    { n: 1, status: 'ready', text: '힌트 없이 한 번 더 풀어 보세요.' },
    answerIsPlace || rangeIsWhole
      ? { n: 2, status: 'needs_authoring', text: null, target: { want: '답의 자리 · 번호를 말하지 않고, 어떤 종류의 단서(지시어 · 연결어 · 반복되는 낱말 · 문장 성분)를 볼지만 알려 주는 한 줄' } }
      : { n: 2, status: 'ready', text: `${lo}번 ~ ${hi}번 문장 사이에 답의 근거가 있어요.` },
    { n: 3, status: 'needs_authoring', text: null, target: { words: src.requiredVocab.slice(0, 6), want: '정답 판단에 필요한 낱말 2~3개의 **이 글에서의 뜻**(선지에 나온 낱말 · 정답 낱말 · 밑줄 낱말은 빼고)' } },
  ]
  if (threeOnly) return { steps, lastStep: 3 }
  steps.push(
    answerIsPlace
      ? { n: 4, status: 'needs_authoring', text: null, target: { want: '밑줄 · 답의 자리가 **아닌** 문장 가운데 판단에 가장 필요한 한 문장의 우리말 해석(밑줄 표현은 영어 그대로 둔다). 어느 자리 · 번호가 답인지 말하지 않는다' } }
      : { n: 4, status: 'needs_authoring', text: null, target: { sentences: src.evidenceSentences, want: '근거 문장 하나의 우리말 해석. 그 해석이 정답 선지와 같은 말이 되면 그 **앞 문장**을 해석한다. 선지 번호 · 정답 표현을 말하지 않는다' } },
  )
  if (!fourOnly) steps.push({ n: 5, status: 'needs_authoring', text: null, target: { reasoning: src.evidenceReasoning, want: '근거 문장들 사이의 관계 설명 — 선지 번호를 말하지 않고 정답 선지의 낱말을 쓰지 않는다(지문의 낱말로만)', flag: 'relation — logic(대조 · 인과 · 조건) | gist(중심 내용과 부연) | abstract(추상적 진술과 구체 사례) 가운데 하나' } })
  return { steps, lastStep: fourOnly ? 4 : 5 }
}

export function buildProbeSet(src: ProbeSource): ProbeSet {
  const minis: Mini[] = []
  const skipped: Skip[] = []
  const numbersOk = src.sentencesMatchScreen !== false
  for (const r of [vocabMini(src), sentenceMini(src), evidenceMini(src), contrastMini(src), refMini(src), stemMini(src)]) {
    if ('reason' in r) skipped.push(r)
    else if (!numbersOk && NUMBERED_KINDS.has(r.kind)) skipped.push({ kind: r.kind, reason: SCREEN_MISMATCH_REASON })
    else minis.push(r)
  }
  const h = numbersOk ? hintPlan(src) : SCREEN_MISMATCH_REASON
  return { itemId: src.itemId, rev: PROBE_REV, minis, skipped, hints: typeof h === 'string' ? null : h, hintSkip: typeof h === 'string' ? h : null }
}

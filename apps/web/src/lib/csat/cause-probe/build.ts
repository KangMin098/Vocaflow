// apps/web/src/lib/csat/cause-probe/build.ts
//
// **원인 확인 미니 문항 · 단계별 힌트 생성기(S4 「오답 후속 확인」 P) — 순수 함수.**
// 발행 기출 분석 자료(필수 낱말 · 정답 근거 위치 · 선지 해설)에서 미니 문항 4종과 힌트 5단계의 **뼈대**를 만든다.
// 기준서: 공유 폴더 S4_SPEC_cause-evidence.md §2. 저장 · 화면은 여기에 없다(자료 구조 제안은 공유 폴더 _s/cause-evidence/).
//
// 두 층으로 나뉜다.
//   · 자료만으로 끝나는 것(`ready`): 낱말 미니 문항 · 근거 미니 문항 · 힌트 ①(없음) ②(근거 범위) ③(핵심 낱말 뜻)
//   · 글을 써야 하는 것(`needs_authoring`): 문장 미니 문항의 선택지(바른 뜻 1 + 어긋난 뜻 3) · 대조 미니 문항의 선택지(선지 조각)
//     · 힌트 ④(결정 문장 해석) ⑤(논리 관계) — 뼈대(겨냥 문장 · 겨냥 선지 · 쓸 재료)만 만들고 글은 드레인이 채운다
// 못 만드는 경우는 사유(`skip`)를 돌려준다 — 빈 문항을 만들지 않는다.
//
// 기존 흐름과의 관계: 「판단 먼저」 의 근거 문장 짚기(item-answer 의 evidenceSentence · 서버 채점 evidenceMatch)가 근거 미니 문항과
// 같은 것을 잰다 → 학습자가 판단 단계에서 이미 근거 문장을 짚었으면 근거 미니 문항은 내지 않고 그 기록을 쓴다(`reuse` 표시).

export type ProbeKind = 'vocab' | 'sentence' | 'evidence' | 'contrast'

export interface ProbeSource {
  itemId: string
  typeId: string | null
  /** 문장 단위 글(1번 문장 = index 0) */
  sentences: string[]
  choices: string[]
  answer: number
  requiredVocab: string[]
  /** 정답 근거 문장 번호(1부터) */
  evidenceSentences: number[]
  evidenceReasoning: string | null
  /** 오답 선지 해설 — n(1~5) · 끌리는 이유 · 소거 방법 */
  distractors: { n: number; whyTempting: string | null; howToReject: string | null }[]
  /** 낱말 → 우리말 뜻(사전) */
  meaningOf: (word: string) => string | null
  /** 뜻 보기의 오답으로 쓸 다른 낱말 뜻 후보(같은 문항의 낱말은 빼고 준다) */
  otherMeanings: string[]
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
export interface HintPlan {
  steps: { n: 1 | 2 | 3 | 4 | 5; status: 'ready' | 'needs_authoring'; text: string | null; target?: Record<string, unknown> }[]
}
export interface ProbeSet { itemId: string; minis: Mini[]; skipped: Skip[]; hints: HintPlan | null; hintSkip: string | null }

/** 선지가 「자리 · 배열」 인 유형 — 근거 위치와 선지 대조가 본 문항의 답과 같아진다 */
const POSITION_TYPES = new Set(['R-INSERT', 'R-ORDER', 'X-ORDER', 'R-IRRELEVANT'])
/** 「일치하지 않는 것」 유형 — 오답 선지가 지문과 맞는 참 진술이라 「어긋난 부분 짚기」 가 성립하지 않는다 */
const NOT_MATCH_TYPES = new Set(['R-FACT', 'X-FACT', 'R-NOTICE', 'R-CHART'])
/** 선지가 낱말 · 형태 하나인 유형 — 낱말 뜻 보기가 본 문항의 답을 흘릴 수 있고, 선지를 조각으로 나눌 수 없다 */
const WORD_CHOICE_TYPES = new Set(['R-VOCAB', 'X-VOCAB', 'R-GRAMMAR', 'X-REFER', 'R-REFER'])

function hash(s: string): number {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) }
  return h >>> 0
}
/** 씨앗으로 정해지는 순서(같은 입력이면 같은 결과) */
function shuffled<T>(xs: T[], seed: string): T[] {
  return xs.map((x, i) => ({ x, k: hash(`${seed}|${i}`) })).sort((a, b) => a.k - b.k).map((e) => e.x)
}
const wordCount = (s: string) => s.trim().split(/\s+/).filter(Boolean).length
const norm = (s: string) => s.toLowerCase().replace(/[^a-z가-힣0-9 ]+/g, ' ')

function vocabMini(src: ProbeSource): Mini | Skip {
  if (WORD_CHOICE_TYPES.has(src.typeId ?? '')) return { kind: 'vocab', reason: '선지가 낱말 · 형태인 유형 — 뜻 보기가 본 문항의 답을 흘릴 수 있다' }
  const inChoices = norm(src.choices.join(' '))
  const cands = src.requiredVocab
    .map((w) => w.trim())
    .filter((w) => /^[A-Za-z][A-Za-z' -]*$/.test(w) && !/\s/.test(w))
    .filter((w) => !new RegExp(`(^| )${w.toLowerCase()}( |$)`).test(inChoices))
    .map((w) => ({ w, m: src.meaningOf(w) }))
    .filter((x): x is { w: string; m: string } => Boolean(x.m))
  if (!cands.length) return { kind: 'vocab', reason: src.requiredVocab.length ? '사전 뜻이 있는 낱말이 없다(구 · 선지에 나온 낱말 제외 뒤)' : '필수 낱말 없음' }
  const pick = shuffled(cands, `${src.itemId}|vocab`)[0]
  const wrong = shuffled(src.otherMeanings.filter((m) => m !== pick.m && !m.includes(pick.m) && !pick.m.includes(m)), `${src.itemId}|vocab-d`).slice(0, 3)
  if (wrong.length < 3) return { kind: 'vocab', reason: '오답으로 쓸 다른 낱말 뜻이 모자란다' }
  const options = shuffled([pick.m, ...wrong], `${src.itemId}|vocab-o`)
  return { kind: 'vocab', status: 'ready', stem: `이 글에서 「${pick.w}」 의 뜻으로 알맞은 것은?`, options, answer: options.indexOf(pick.m) + 1, target: { word: pick.w } }
}

/** 결정 문장 — 근거 문장 가운데 낱말 수가 충분한 첫 문장 */
function decisionSentence(src: ProbeSource): number | null {
  for (const n of src.evidenceSentences) if (n >= 1 && n <= src.sentences.length && wordCount(src.sentences[n - 1]) >= 8) return n
  return null
}

function sentenceMini(src: ProbeSource): Mini | Skip {
  if (src.typeId === 'R-CHART') return { kind: 'sentence', reason: '도표 문항 — 지문 문장이 곧 선지 진술이다' }
  if (!src.sentences.length) return { kind: 'sentence', reason: '문장 단위 자료 없음' }
  if (!src.evidenceSentences.length) return { kind: 'sentence', reason: '정답 근거 문장 번호 없음' }
  const n = decisionSentence(src)
  if (n == null) return { kind: 'sentence', reason: '근거 문장이 8단어 미만이거나 문장 번호가 지문 범위를 벗어난다' }
  return { kind: 'sentence', status: 'needs_authoring', stem: `${n}번 문장의 뜻과 같은 것은?`, options: [], answer: null, target: { sentence: n, text: src.sentences[n - 1] } }
}

function evidenceMini(src: ProbeSource): Mini | Skip {
  if (POSITION_TYPES.has(src.typeId ?? '')) return { kind: 'evidence', reason: '선지가 자리 · 배열인 유형 — 근거 위치가 곧 본 문항의 답이다' }
  if (src.typeId === 'R-CHART') return { kind: 'evidence', reason: '도표 문항 — 근거가 지문 문장이 아니라 도표다' }
  if (!src.sentences.length) return { kind: 'evidence', reason: '문장 단위 자료 없음' }
  if (!src.evidenceSentences.length) return { kind: 'evidence', reason: '정답 근거 문장 번호 없음' }
  const correct = src.evidenceSentences.find((n) => n >= 1 && n <= src.sentences.length)
  if (correct == null) return { kind: 'evidence', reason: '근거 문장 번호가 지문 범위를 벗어난다' }
  const others = src.sentences.map((_, i) => i + 1).filter((n) => !src.evidenceSentences.includes(n))
  if (others.length < 3) return { kind: 'evidence', reason: '근거가 아닌 문장이 3개 미만(지문이 짧거나 근거가 글 전체)' }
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
  return { kind: 'contrast', status: 'needs_authoring', stem: `선지 ${d.n} 에서 본문과 어긋나는 부분은?`, options: [], answer: null, target: { option: d.n, optionText: src.choices[d.n - 1], howToReject: d.howToReject, candidates: ok.map((x) => x.n) } }
}

function hintPlan(src: ProbeSource): HintPlan | string {
  if (!src.evidenceSentences.length) return '정답 근거 문장 번호 없음'
  if (!src.sentences.length) return '문장 단위 자료 없음'
  const lo = Math.max(1, Math.min(...src.evidenceSentences) - 1)
  const hi = Math.min(src.sentences.length, Math.max(...src.evidenceSentences) + 1)
  const positional = POSITION_TYPES.has(src.typeId ?? '')
  const inChoices = norm(src.choices.join(' '))
  const words = src.requiredVocab
    .filter((w) => !WORD_CHOICE_TYPES.has(src.typeId ?? '') || !new RegExp(`(^| )${w.toLowerCase().replace(/[^a-z' -]/g, '')}( |$)`).test(inChoices))
    .map((w) => ({ w, m: src.meaningOf(w) }))
    .filter((x): x is { w: string; m: string } => Boolean(x.m))
    .slice(0, 4)
  const n = decisionSentence(src)
  return {
    steps: [
      { n: 1, status: 'ready', text: '힌트 없이 한 번 더 풀어 보세요.' },
      // 자리 유형은 근거 범위가 곧 답의 자리라 범위 대신 「단서의 종류」 를 글로 써야 한다
      positional
        ? { n: 2, status: 'needs_authoring', text: null, target: { want: '답의 자리를 말하지 않고, 어떤 종류의 단서(지시어 · 연결어 · 반복 낱말)를 볼지만 알려 주는 한 줄' } }
        : { n: 2, status: 'ready', text: `${lo}번 ~ ${hi}번 문장 사이에 답의 근거가 있어요.` },
      words.length
        ? { n: 3, status: 'ready', text: words.map((x) => `${x.w}: ${x.m}`).join(' · ') }
        : { n: 3, status: 'needs_authoring', text: null, target: { want: '정답 판단에 필요한 낱말 2~3개의 뜻(선지에 나온 낱말 · 정답 낱말은 빼고)' } },
      { n: 4, status: 'needs_authoring', text: null, target: n == null ? { want: '결정 문장의 우리말 해석' } : { sentence: n, text: src.sentences[n - 1], want: '이 문장의 우리말 해석(선지 번호 · 정답 표현을 말하지 않는다)' } },
      { n: 5, status: 'needs_authoring', text: null, target: { reasoning: src.evidenceReasoning, want: '근거 문장들 사이의 논리 관계 설명(선지 번호 · 정답 선지의 표현을 그대로 말하지 않는다)' } },
    ],
  }
}

export function buildProbeSet(src: ProbeSource): ProbeSet {
  const minis: Mini[] = []
  const skipped: Skip[] = []
  for (const r of [vocabMini(src), sentenceMini(src), evidenceMini(src), contrastMini(src)]) {
    if ('reason' in r) skipped.push(r)
    else minis.push(r)
  }
  const h = hintPlan(src)
  return { itemId: src.itemId, minis, skipped, hints: typeof h === 'string' ? null : h, hintSkip: typeof h === 'string' ? h : null }
}

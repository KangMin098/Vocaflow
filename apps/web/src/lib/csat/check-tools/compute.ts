// apps/web/src/lib/csat/check-tools/compute.ts
//
// **「짧은 확인」(학습지도 2층 근거 도구 · S9 · C1 §0-보2) — 재료의 기준값과 계산. 순수 함수(클라이언트 · 서버 공용 · DB 없음).**
// 화면은 학습지도(트랙 B)의 것이다. 여기는 **기준 대비 사실 · 오차 폭 · 재료 판본**을 내는 계산만 둔다.
//   · 결과는 점수 · 등급이 아니다. 학습자를 평가하는 말을 만들지 않는다 — 숫자와 기준만 돌려준다.
//   · 결과는 1층 칸 상태의 재료가 아니다(칸 상태는 입력한 응답지뿐 — C1 §0-보).
//   · 기준값은 평가원(수능 · 모의평가) 독해 지문을 잰 값이고 판본(rev)에 묶인다. 다시 재면 판본을 올린다.
//     측정: `scripts/csat-check-tools/measure.mts`(2026-11-15 · 평가원 독해 지문 115,770 낱말 · 27개 회차).
//
// 어휘 확인이 말하는 것 = 「평가원 독해 지문의 낱말(토큰) 가운데 아는 것의 비율(추정)」.
//   연구의 95 · 98%(Schmitt · Jiang · Grabe 2011)는 **지문 전체 낱말** 기준의 참고선이다. 문항 분석의 「필수 어휘」(문항당 평균 3.5개 ·
//   정답 판단에 필요한 낱말)와는 다른 것이다 — 필수 어휘를 다 알아도 이 비율이 높다는 뜻이 아니고, 그 반대도 아니다.

export const CHECK_MATERIAL_REV = 'check-kice-20261115' as const

// ── 어휘 확인 ───────────────────────────────────────────────
/** 빈도대 층 — 낱말군 1천 단위(shared_dictionary.lemma_band). 1k 는 기능어(닫힌 부류)를 뺀 내용어만 묻는다 */
export const VOCAB_STRATA = [
  { id: 'c1k', bands: [1, 1], weight: 0.2586 },
  { id: 'b2k', bands: [2, 2], weight: 0.1122 },
  { id: 'b3k', bands: [3, 3], weight: 0.0731 },
  { id: 'b4k', bands: [4, 4], weight: 0.0184 },
  { id: 'b5k', bands: [5, 5], weight: 0.0077 },
  { id: 'b6_10k', bands: [6, 10], weight: 0.0112 },
] as const
export type VocabStratumId = (typeof VOCAB_STRATA)[number]['id']
/** 묻지 않는 몫 — 지문 토큰에서 차지하는 비율 */
export const VOCAB_FIXED = {
  /** 기능어(the · of · be …) — 아는 것으로 둔다 */
  functionWords: 0.4896,
  /** 고유명사 — 아는 것으로 둔다(덮임 연구의 관례) */
  properNouns: 0.0174,
  /** 1만 낱말군 밖(11~25k) — 묻지 않는다. 아래 구간의 아래 끝은 「모름」, 위 끝은 「앎」 으로 둔다 */
  beyond10k: 0.003,
  /** 목록 밖(투명한 합성어 classroom · website, 주소 조각 등이 대부분) — 위와 같이 다룬다 */
  offList: 0.009,
} as const
/**
 * 기준(평가원 · 학평 학년) — 학습자가 고른 지도의 기준과 같다(설계서 §0-보3). 기준 사이의 환산은 하지 않는다.
 * 같은 문항 묶음을 쓰고 **가중치만** 기준별로 다르다(문항은 평가원 지문에 나오는 만큼 뽑은 것이다).
 */
export type CheckBasis = 'kice' | 'hakpyeong_g1' | 'hakpyeong_g2' | 'hakpyeong_g3'
/**
 * 기준별 층 가중치 — 그 기준 독해 지문의 낱말(토큰)에서 각 몫이 차지하는 비율(측정 2026-11-15 · `measure/vocab-weights-by-basis.json`).
 * 지문 토큰: 평가원 115,770 · 고1 학평 125,043 · 고2 137,339 · 고3 140,805. 기준 사이의 차이는 작다(1천 내용어 25~28% · 3천 대역 5.6~7.3%).
 */
export const VOCAB_WEIGHTS: Record<CheckBasis, Record<VocabStratumId, number> & { functionWords: number; properNouns: number; beyond10k: number; offList: number }> = {
  kice: { functionWords: 0.4896, properNouns: 0.0174, c1k: 0.2586, b2k: 0.1122, b3k: 0.0731, b4k: 0.0184, b5k: 0.0077, b6_10k: 0.0112, beyond10k: 0.003, offList: 0.009 },
  hakpyeong_g1: { functionWords: 0.5057, properNouns: 0.015, c1k: 0.2771, b2k: 0.1034, b3k: 0.0562, b4k: 0.0146, b5k: 0.0061, b6_10k: 0.0091, beyond10k: 0.0019, offList: 0.0109 },
  hakpyeong_g2: { functionWords: 0.5009, properNouns: 0.018, c1k: 0.2629, b2k: 0.107, b3k: 0.0629, b4k: 0.0167, b5k: 0.0076, b6_10k: 0.012, beyond10k: 0.0022, offList: 0.0098 },
  hakpyeong_g3: { functionWords: 0.5008, properNouns: 0.0172, c1k: 0.2512, b2k: 0.1084, b3k: 0.067, b4k: 0.018, b5k: 0.0087, b6_10k: 0.0142, beyond10k: 0.0032, offList: 0.0115 },
}
/** 연구의 참고선(지문 전체 낱말 기준) — 등급 · 규준이 아니다 */
export const VOCAB_REFERENCE = { minimal: 0.95, adequate: 0.98 } as const

export interface VocabStratumAnswers {
  stratum: VocabStratumId
  /** 낸 문항 수 */
  asked: number
  /** 맞힌 수 */
  correct: number
  /** 「모르겠어요」 를 고른 수(없으면 0) — 찍기 보정에서 틀린 것과 따로 센다 */
  dontKnow?: number
}
export interface VocabEstimate {
  rev: typeof CHECK_MATERIAL_REV
  /** 어느 기준의 지문에 견준 값인가(평가원 · 학평 학년) */
  basis: CheckBasis
  /** 지문 낱말 중 아는 비율(추정 · 0~1) — 묻지 않은 1만 밖 · 목록 밖은 모르는 것으로 둔 값 */
  estimate: number
  /** 95% 구간 — 표본 수에서 온 오차 + 묻지 않은 몫(아래 끝 = 모름 · 위 끝 = 앎) */
  low: number
  high: number
  /** 표본 오차만의 반폭(95%) */
  samplingHalfWidth: number
  asked: number
  /** 층(빈도대)별 사실 — 낸 수 · 맞힌 수 · 「모르겠어요」 수 · 틀린 수(= 낸 수 − 맞힘 − 모름) · 찍기를 보정한 아는 비율 · 그 층의 지문 비중 */
  perStratum: { stratum: VocabStratumId; asked: number; correct: number; dontKnow: number; wrong: number; known: number; weight: number }[]
  /** 층 하나라도 문항이 없으면 추정하지 않는다 */
  status: 'ok' | 'insufficient'
}

/**
 * 층별 정답 수 → 「지문 낱말 중 아는 비율」 추정과 구간.
 * 찍기 보정(공식 채점): 아는 비율 = (맞힘 − 틀림 ÷ (보기 수 − 1)) ÷ 낸 수. 「모르겠어요」 는 틀림에 넣지 않는다.
 * 층의 분산은 맞힘 · 틀림의 다항 분포에서 구하고, 문항 수가 적어 0 이 되는 것을 막으려 비율에 0.5 를 더한 값으로 계산한다.
 */
export function estimateKnownShare(answers: readonly VocabStratumAnswers[], optionsPerItem = 4, basis: CheckBasis = 'kice'): VocabEstimate {
  const W = VOCAB_WEIGHTS[basis]
  const k = Math.max(2, optionsPerItem)
  const by = new Map(answers.map((a) => [a.stratum, a]))
  const perStratum: VocabEstimate['perStratum'] = []
  let est: number = W.functionWords + W.properNouns
  let variance = 0
  let asked = 0
  let complete = true
  for (const s0 of VOCAB_STRATA) {
    const s = { id: s0.id, weight: W[s0.id] }
    const a = by.get(s.id)
    const n = a && Number.isInteger(a.asked) && a.asked > 0 ? a.asked : 0
    if (!a || n === 0) { complete = false; perStratum.push({ stratum: s.id, asked: 0, correct: 0, dontKnow: 0, wrong: 0, known: 0, weight: s.weight }); continue }
    const right = Math.min(n, Math.max(0, a.correct))
    const skip = Math.min(n - right, Math.max(0, a.dontKnow ?? 0))
    const wrong = n - right - skip
    const known = Math.min(1, Math.max(0, (right - wrong / (k - 1)) / n))
    // 분산용 비율(0 · 1 에 붙지 않게)
    const pr = (right + 0.5) / (n + 1)
    const pw = (wrong + 0.5) / (n + 1.5)
    const v = (pr * (1 - pr) + (pw * (1 - pw)) / (k - 1) ** 2 + (2 * pr * pw) / (k - 1)) / n
    est += s.weight * known
    variance += s.weight ** 2 * v
    asked += n
    perStratum.push({ stratum: s.id, asked: n, correct: right, dontKnow: skip, wrong, known, weight: s.weight })
  }
  const half = 1.96 * Math.sqrt(variance)
  const untested = W.beyond10k + W.offList
  const r = (x: number) => Math.round(x * 1000) / 1000
  return {
    rev: CHECK_MATERIAL_REV, basis, estimate: r(est), low: r(Math.max(0, est - half)), high: r(Math.min(1, est + half + untested)),
    samplingHalfWidth: r(half), asked, perStratum, status: complete ? 'ok' : 'insufficient',
  }
}

// ── 읽기 속도 확인 ──────────────────────────────────────────
/**
 * 독해를 시간 안에 읽는 데 필요한 속도(분당 영어 낱말) — 평가원 27개 회차의 폭.
 * 분량 = 독해 28문항의 지문 + 영어 선지 + 발문의 영어 낱말(장문 세트의 지문은 한 번만 · 선지가 지문 조각인 문항은 다시 세지 않음).
 * 우리말 발문 · 선지(회차당 약 1,200자)는 넣지 않았다 — 실제 필요 속도는 이보다 조금 높다.
 * 시간 = 45분(시험 70분 − 듣기 방송 약 25분 · 가정). 두 가정: 한 번 읽기만 / 읽기 60% · 생각 40%.
 */
export const READING_REQUIRED = {
  rev: CHECK_MATERIAL_REV,
  readingMinutes: 45,
  englishWords: { min: 4211, median: 4511, max: 4753 },
  wpmReadOnce: { min: 94, median: 100, max: 106 },
  wpmRead60Think40: { min: 156, median: 167, max: 176 },
} as const

/**
 * 기준별 필요 속도 — 같은 방법 · 같은 가정(45분 · 독해 28문항의 영어 낱말 · 중복 제거). 학평은 2018~2026년 회차(고1 35 · 고2 35 · 고3 34).
 * 고1 은 지문이 짧아 필요 속도가 낮고(한 번 읽기 중앙 88), 고3 학평은 평가원보다 조금 높다(103). 회차마다의 폭이 고1 · 고2 에서 넓다.
 */
export const READING_REQUIRED_BY_BASIS: Record<CheckBasis, { exams: number; englishWords: { min: number; median: number; max: number }; wpmReadOnce: { min: number; median: number; max: number }; wpmRead60Think40: { min: number; median: number; max: number } }> = {
  kice: { exams: 27, englishWords: { min: 4211, median: 4511, max: 4753 }, wpmReadOnce: { min: 94, median: 100, max: 106 }, wpmRead60Think40: { min: 156, median: 167, max: 176 } },
  hakpyeong_g1: { exams: 35, englishWords: { min: 3545, median: 3945, max: 4595 }, wpmReadOnce: { min: 79, median: 88, max: 102 }, wpmRead60Think40: { min: 131, median: 146, max: 170 } },
  hakpyeong_g2: { exams: 35, englishWords: { min: 3683, median: 4341, max: 4709 }, wpmReadOnce: { min: 82, median: 97, max: 105 }, wpmRead60Think40: { min: 136, median: 161, max: 174 } },
  hakpyeong_g3: { exams: 34, englishWords: { min: 4185, median: 4646, max: 4829 }, wpmReadOnce: { min: 93, median: 103, max: 107 }, wpmRead60Think40: { min: 155, median: 172, max: 179 } },
}

export interface ReadingPassageTiming {
  /** 지문의 영어 낱말 수(재료에 적힌 값) */
  words: number
  /** 앱이 잰 읽기 시간(초) — 자리 비움 · 화면 전환이 섞일 수 있는 값이다(보조 근거 · C1 §2-보) */
  seconds: number
  /** 이해 확인 문항 수 · 맞힌 수 */
  questions: number
  correct: number
}
export interface ReadingSpeedFact {
  rev: typeof CHECK_MATERIAL_REV
  /** 분당 낱말 수 — 이해 확인을 다 맞힌 지문만으로 계산. 그런 지문이 없으면 null(속도를 말하지 않는다) */
  wpm: number | null
  /** 계산에 쓴 지문 수 / 잰 지문 수 */
  passagesUsed: number
  passagesTimed: number
  /** 지문이 둘 이상이면 지문별 속도의 최소 · 최대(오차 폭 대신 내는 사실) */
  range: { min: number; max: number } | null
  required: typeof READING_REQUIRED
}
/** 이 범위를 벗어난 시간은 읽은 시간으로 보지 않는다(분당 30낱말 미만 = 자리 비움 · 600 초과 = 넘김) */
const WPM_PLAUSIBLE = { min: 30, max: 600 }

export function readingSpeedFact(passages: readonly ReadingPassageTiming[]): ReadingSpeedFact {
  const speeds = passages
    .filter((p) => p.words > 0 && p.seconds > 0 && p.questions > 0 && p.correct === p.questions)
    .map((p) => (p.words * 60) / p.seconds)
    .filter((w) => w >= WPM_PLAUSIBLE.min && w <= WPM_PLAUSIBLE.max)
  const used = passages.filter((p) => p.words > 0 && p.seconds > 0 && p.questions > 0 && p.correct === p.questions && (p.words * 60) / p.seconds >= WPM_PLAUSIBLE.min && (p.words * 60) / p.seconds <= WPM_PLAUSIBLE.max)
  const words = used.reduce((s, p) => s + p.words, 0)
  const seconds = used.reduce((s, p) => s + p.seconds, 0)
  return {
    rev: CHECK_MATERIAL_REV,
    wpm: used.length ? Math.round((words * 60) / seconds) : null,
    passagesUsed: used.length, passagesTimed: passages.length,
    range: speeds.length >= 2 ? { min: Math.round(Math.min(...speeds)), max: Math.round(Math.max(...speeds)) } : null,
    required: READING_REQUIRED,
  }
}

// ── 문장 확인 ───────────────────────────────────────────────
export interface SentenceCheckFact {
  rev: typeof CHECK_MATERIAL_REV
  /** 칸(과제-난도 단계 · 예 'R3-L2') */
  cell: string
  asked: number
  correct: number
  /** 95% 구간(윌슨) — 6~8문장 묶음은 폭이 넓다는 사실을 함께 준다 */
  low: number
  high: number
}
/** 「이 칸 수준 문장 n개 중 k개」 + 윌슨 구간. 3지 · 4지 선다의 찍기는 보정하지 않는다(사실 그대로 n 중 k) */
export function sentenceCheckFact(cell: string, asked: number, correct: number): SentenceCheckFact {
  const n = Math.max(0, Math.floor(asked))
  const x = Math.min(n, Math.max(0, Math.floor(correct)))
  if (n === 0) return { rev: CHECK_MATERIAL_REV, cell, asked: 0, correct: 0, low: 0, high: 1 }
  const z = 1.96
  const p = x / n
  const d = 1 + (z * z) / n
  const mid = (p + (z * z) / (2 * n)) / d
  const half = (z * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n))) / d
  const r = (v: number) => Math.round(v * 1000) / 1000
  return { rev: CHECK_MATERIAL_REV, cell, asked: n, correct: x, low: r(Math.max(0, mid - half)), high: r(Math.min(1, mid + half)) }
}

// ── 결과 형식(학습지도가 읽는 것) ───────────────────────────
/**
 * 세 도구 공통 봉투 — 기준 대비 사실 · 오차 폭 · 재료 판본 · 실제 시점.
 * 값 이름은 응답지 · 후속 확인과 같다(takenAt = 실제로 한 때 · enteredAt = 저장한 때 · ISO 문자열). 도구 이름은 결과 표 csat_goal_short_check.tool 과 같다.
 */
export type CheckToolResult =
  | { tool: 'vocab_check'; materialRev: string; setId: string; takenAt: string; enteredAt: string; fact: VocabEstimate; reference: typeof VOCAB_REFERENCE }
  | { tool: 'sentence_check'; materialRev: string; setId: string; takenAt: string; enteredAt: string; fact: SentenceCheckFact; reference: null }
  | { tool: 'speed_check'; materialRev: string; setId: string; takenAt: string; enteredAt: string; fact: ReadingSpeedFact; reference: typeof READING_REQUIRED }

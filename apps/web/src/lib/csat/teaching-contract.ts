// apps/web/src/lib/csat/teaching-contract.ts
//
// **유형별 교수 계약 — 출제 설계를 무엇으로 가르치는가.** (2026-10-11 · M2)
//
// `/csat/item/[slug]` 는 문제를 푸는 곳이 아니라 출제 설계와 읽기 원리를 배우는 곳이다. 그런데 지금까지 모든
// 유형을 같은 그릇(문장 역할 · 정답 근거 문장 · 오답 배제)에 담았다 — 어법은 「문장 역할」이 아니라 절 구조이고,
// 도표는 문장이 아니라 범주 · 값이고, 순서는 단락 사이의 선행 조건이다. 같은 그릇을 억지로 씌우면 지도는 그려져도
// 학습자가 배울 관계가 빠진다(F06 · F07 · F09).
//
// 이 파일이 **정본**이다. 생산(드레인 프롬프트) · 검수 · 화면 · 이해 확인 과제가 같은 모델을 읽는다.
//   · `units`      — 이 유형의 근거 단위. 문장만이 아니다(단락 · 밑줄 · 표 셀 · 도표 계열 · 빈칸).
//   · `relation`   — 학습자가 문항을 마치고 설명할 수 있어야 하는 중심 관계(한 문장).
//   · `answerDesign` — 정답이 발문을 충족하는 조건을 무엇으로 설명하는가.
//   · `lureDesign`   — 오답이 그럴듯한 이유와 배제 조건을 무엇으로 설명하는가.
//   · `choiceTruth`  — 「정답 선택」과 「선지 내용의 참·거짓」이 갈리는 유형(어법 · 어휘 · 불일치). 화면이 둘을 따로 표시한다.
//   · `visual`       — 원본 시각 자료(도표 · 표) 없이는 수치 판단을 확정하지 않는다(F11). 확인 못 하면 방법만 가르친다.
//   · `passageDesign` — 기존 `answer_locus.passage_design`(문장 역할 · 뼈대 · 변환)이 맞는 유형인가. 아니면 씌우지 않는다.
//   · `pitfalls`     — 이 유형에서 「무조건 규칙」으로 굳기 쉬운 요령 — 적용 조건과 반례 없이 가르치지 않는다.
//
// ⚠️ 여기에는 정답 번호 분포 · 위치 통계 같은 「찍기 규칙」을 넣지 않는다(CSAT_TYPE_BLUEPRINTS 의 생성 기준도 아니다).

import choicePolarity from './choice-polarity.json'
import { getCriteria, type TypeCriteria } from './method/ledger'

export type EvidenceUnit = 'sentence' | 'paragraph' | 'underline' | 'blank' | 'choice' | 'table_cell' | 'chart_series' | 'notice_item' | 'summary_slot'

/** 유형의 짜임 칸만 — 방법 문장(relation · answerDesign · lureDesign · pitfalls)은 원장에서만 읽는다(INBOX 18:15 ⓑ#7). */
export type TeachingShape = Omit<TeachingModel, 'relation' | 'answerDesign' | 'lureDesign' | 'pitfalls'>

export interface TeachingModel {
  /** 화면 이름 — 유형 레지스트리 이름과 같지 않아도 된다(학습자에게 관계를 말하는 이름) */
  label: string
  units: EvidenceUnit[]
  relation: string
  answerDesign: string
  lureDesign: string
  choiceTruth: boolean
  visual: boolean
  passageDesign: boolean
  pitfalls: string[]
}

const GIST: Omit<TeachingShape, 'label'> = {
  units: ['sentence', 'choice'],
  choiceTruth: false,
  visual: false,
  passageDesign: true,
}

/** 26유형 — 키는 csat_items.type_id */
export const TEACHING_MODELS: Record<string, TeachingShape> = {
  'R-PURPOSE': {
    label: '글의 목적',
    units: ['sentence', 'choice'],
    choiceTruth: false,
    visual: false,
    passageDesign: true,
  },
  'R-CLAIM': {
    label: '필자의 주장',
    units: ['sentence', 'choice'],
    choiceTruth: false,
    visual: false,
    passageDesign: true,
  },
  'R-GIST': { label: '글의 요지', ...GIST },
  'R-TOPIC': { label: '글의 주제', ...GIST },
  'R-TITLE': { label: '글의 제목', ...GIST },
  'X-TITLE': { label: '장문 제목', ...GIST, units: ['paragraph', 'sentence', 'choice'] },
  'R-MOOD': {
    label: '심경 변화',
    units: ['sentence', 'choice'],
    choiceTruth: false,
    visual: false,
    passageDesign: false,
  },
  'R-IMPLY': {
    label: '함축 의미',
    units: ['underline', 'sentence', 'choice'],
    choiceTruth: false,
    visual: false,
    passageDesign: false,
  },
  'R-BLANK': {
    label: '빈칸 추론',
    units: ['blank', 'sentence', 'choice'],
    choiceTruth: false,
    visual: false,
    passageDesign: true,
  },
  'R-BLANK2': {
    label: '빈칸 두 개',
    units: ['blank', 'sentence', 'choice'],
    choiceTruth: false,
    visual: false,
    passageDesign: true,
  },
  'X-BLANK': {
    label: '장문 빈칸',
    units: ['blank', 'paragraph', 'sentence', 'choice'],
    choiceTruth: false,
    visual: false,
    passageDesign: false,
  },
  'X-BLANK2': {
    label: '장문 빈칸 두 개',
    units: ['blank', 'paragraph', 'choice'],
    choiceTruth: false,
    visual: false,
    passageDesign: false,
  },
  'R-GRAMMAR': {
    label: '어법',
    units: ['underline', 'choice'],
    choiceTruth: true,
    visual: false,
    passageDesign: false,
  },
  'R-VOCAB': {
    label: '어휘',
    units: ['underline', 'sentence', 'choice'],
    choiceTruth: true,
    visual: false,
    passageDesign: false,
  },
  'X-VOCAB': {
    label: '장문 어휘',
    units: ['underline', 'paragraph', 'choice'],
    choiceTruth: true,
    visual: false,
    passageDesign: false,
  },
  'R-REFER': {
    label: '지칭',
    units: ['underline', 'sentence', 'choice'],
    choiceTruth: false,
    visual: false,
    passageDesign: false,
  },
  'X-REFER': {
    label: '장문 지칭',
    units: ['underline', 'paragraph', 'choice'],
    choiceTruth: false,
    visual: false,
    passageDesign: false,
  },
  'R-ORDER': {
    label: '글의 순서',
    units: ['paragraph', 'choice'],
    choiceTruth: false,
    visual: false,
    passageDesign: false,
  },
  'X-ORDER': {
    label: '장문 순서',
    units: ['paragraph', 'choice'],
    choiceTruth: false,
    visual: false,
    passageDesign: false,
  },
  'R-INSERT': {
    label: '문장 삽입',
    units: ['sentence', 'choice'],
    choiceTruth: false,
    visual: false,
    passageDesign: false,
  },
  'R-IRRELEVANT': {
    label: '무관한 문장',
    units: ['sentence', 'choice'],
    choiceTruth: false,
    visual: false,
    passageDesign: true,
  },
  'R-SUMMARY': {
    label: '요약문',
    units: ['summary_slot', 'sentence', 'choice'],
    choiceTruth: false,
    visual: false,
    passageDesign: true,
  },
  'R-NOTICE': {
    label: '안내문 일치',
    units: ['notice_item', 'choice'],
    choiceTruth: true,
    visual: false,
    passageDesign: false,
  },
  'R-FACT': {
    label: '내용 일치',
    units: ['sentence', 'choice'],
    choiceTruth: true,
    visual: false,
    passageDesign: false,
  },
  'X-FACT': {
    label: '장문 내용 일치',
    units: ['paragraph', 'sentence', 'choice'],
    choiceTruth: true,
    visual: false,
    passageDesign: false,
  },
  'R-CHART': {
    label: '도표',
    units: ['chart_series', 'table_cell', 'choice'],
    choiceTruth: true,
    visual: true,
    passageDesign: false,
  },
}

/**
 * 화면이 읽는 교수 모델 — 원장(기준 v2.2 · `method/ledger.ts`)이 있으면 문장 칸을 원장에서 채운다(M5 · SURFACE_MAP).
 *   relation ← 본질 · answerDesign ← 걸음 · lureDesign ← 오답 물음 · pitfalls ← 통념(myths)
 * label · units · choiceTruth · visual · passageDesign 은 원장에 없는 칸이라 이 파일 값을 그대로 쓴다.
 * 원장에 그 유형이 없으면 문장 칸은 빈 값이다 — 손으로 쓴 방법 문장은 두지 않는다.
 */
export function teachingModelOf(typeId: string | null | undefined): TeachingModel | null {
  const base = typeId ? (TEACHING_MODELS[typeId] ?? null) : null
  if (!base) return null
  const c = getCriteria(typeId)
  return withLedger({ ...base, relation: '', answerDesign: '', lureDesign: '', pitfalls: [] }, c)
}

const mythLine = (m: TypeCriteria['myths'][number]): string | null =>
  m.verdict === '반박' ? `「${m.myth}」 — 이 유형 문항에서는 맞지 않는다` : m.verdict === '조건부' ? `「${m.myth}」 — 지문 짜임에 따라 갈리니 이 문항에서 확인한다` : null

export function withLedger(base: TeachingModel, c: TypeCriteria | null): TeachingModel {
  if (!c) return base
  const steps = c.method.map((m) => m.step)
  const asks = c.lure_questions.map((q) => q.ask)
  const pitfalls = c.myths.flatMap((m) => mythLine(m) ?? [])
  return {
    ...base,
    relation: c.essence,
    answerDesign: steps.length ? steps.join(' → ') : base.answerDesign,
    lureDesign: asks.length ? asks.join(' · ') : base.lureDesign,
    pitfalls: pitfalls.length ? pitfalls : base.pitfalls,
  }
}

const POSITIVE_STEM = new Set<string>(choicePolarity.positive)

/**
 * 정답 아닌 선지가 **내용이 맞는** 진술인가 — choiceTruth 유형이면서 발문이 부정형(「일치하지 않는 것은?」)일 때만.
 * 긍정형 발문(「일치하는 것은?」 · 네모 어휘 「가장 적절한 것은?」)은 오답이 틀린 진술이다(2026-10-11 실측 155문항).
 * 발문은 학습자 쪽에 숨겨 두므로 구운 id 목록(`choice-polarity.json`)으로 가른다 — 드레인 validate 와 같은 규칙.
 */
export function distractorsAreTrue(typeId: string | null | undefined, itemId: string | null | undefined): boolean {
  return teachingModelOf(typeId)?.choiceTruth === true && !(itemId && POSITIVE_STEM.has(itemId))
}

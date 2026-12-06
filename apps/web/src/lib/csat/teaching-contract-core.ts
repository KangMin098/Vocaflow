// apps/web/src/lib/csat/teaching-contract-core.ts
//
// 교수 계약 — 짜임 칸 표(TEACHING_MODELS) · 타입 · 원장 없이 되는 판정만(JSON 원장 import 없음 · 클라이언트 조각용).
//   원장 문장 칸을 채운 `teachingModelOf` 는 서버 쪽 `./teaching-contract`.

import choicePolarity from './choice-polarity.json'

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

/** 유형 화면 이름(원장 없이) */
export const typeLabelOf = (typeId: string | null | undefined): string | null => (typeId ? (TEACHING_MODELS[typeId]?.label ?? null) : null)

const POSITIVE_STEM = new Set<string>(choicePolarity.positive)

/**
 * 정답 아닌 선지가 **내용이 맞는** 진술인가 — choiceTruth 유형이면서 발문이 부정형(「일치하지 않는 것은?」)일 때만.
 * 긍정형 발문(「일치하는 것은?」 · 네모 어휘 「가장 적절한 것은?」)은 오답이 틀린 진술이다(2026-10-11 실측 155문항).
 * 발문은 학습자 쪽에 숨겨 두므로 구운 id 목록(`choice-polarity.json`)으로 가른다 — 드레인 validate 와 같은 규칙.
 */
export function distractorsAreTrue(typeId: string | null | undefined, itemId: string | null | undefined): boolean {
  return (typeId ? TEACHING_MODELS[typeId]?.choiceTruth : false) === true && !(itemId && POSITIVE_STEM.has(itemId))
}

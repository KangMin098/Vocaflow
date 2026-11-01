// apps/web/src/lib/learner/reading-goals/template.ts
//
// 검토된 읽기 목표 템플릿 — 판본마다 문구를 고정해 둔다. 옛 개정 · 기록은 **그 판본의 문구**로 보인다
// (새 문구로 다시 쓰지 않는다). 자유 텍스트 목표 · 점수 · 수준 판정 없음.

import type { ReadingGoalTemplateId } from './types'

export interface ReadingGoalTemplate {
  templateId: ReadingGoalTemplateId
  templateVersion: number
  /** 학습자에게 보이는 목표 문구 */
  wording: string
}

/** 의미 표지 — 저장 · 지문 클릭은 능력 증명이 아니다 */
export const READING_GOAL_MEANING = '학습자가 고른 목표 · 수준은 측정하지 않았어요'

const TEMPLATES: readonly ReadingGoalTemplate[] = Object.freeze([
  Object.freeze({
    templateId: 'C-RD1' as const,
    templateVersion: 1,
    wording: '짧은 영어 글의 요지를 이해하고, 그 요지를 뒷받침하는 문장을 찾는다',
  }),
])

/** 지금 저장할 때 쓰는 판본 */
export const CURRENT_READING_GOAL_TEMPLATE: ReadingGoalTemplate = TEMPLATES[TEMPLATES.length - 1]

/** 그 판본의 문구 — 모르는 판본이면 null(지어내지 않는다) */
export function readingGoalTemplate(templateId: string, templateVersion: number): ReadingGoalTemplate | null {
  return TEMPLATES.find((t) => t.templateId === templateId && t.templateVersion === templateVersion) ?? null
}

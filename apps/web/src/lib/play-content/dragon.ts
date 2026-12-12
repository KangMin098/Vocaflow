// apps/web/src/lib/play-content/dragon.ts
// 영어 드래곤 길들이기 — 알 → 부화 → 아기 → 꼬마 → 하늘을 나는 드래곤.
// 신뢰 = 말하기·따라하기 횟수, 훈련 = 기억한 낱말(FSRS), 비행 = 코스 레벨. 실제 기록에서만 단계가 오른다.
// 벌·시들기·유료 가속·뽑기는 없다. 쉬어도 단계는 내려가지 않는다(누적값만 쓴다).

import type { PlayGrowth } from './growth'
import { learnedCount } from './growth'

export interface DragonStage {
  stage: number
  name: string
  /** 이 단계에 닿은 근거 문장 */
  why: string
}

interface Gate { name: string; speak: number; known: number; level: number; why: string; next: string }

export const DRAGON_STAGES: readonly Gate[] = [
  { name: '드래곤 알', speak: 0, known: 0, level: 0, why: '첫 놀이를 해서 알을 받았어요', next: '말하기 놀이로 알을 깨워요' },
  { name: '아기 드래곤', speak: 5, known: 0, level: 0, why: '말하기 5번으로 알이 깨어났어요', next: '낱말을 기억해서 훈련해요' },
  { name: '꼬마 드래곤', speak: 5, known: 20, level: 0, why: '낱말 20개를 기억해서 날개가 났어요', next: '말하기와 낱말을 더 키워요' },
  { name: '모험 드래곤', speak: 30, known: 60, level: 0, why: '말하기 30번·낱말 60개로 모험을 떠나요', next: '레벨 3에서 하늘을 날아요' },
  { name: '하늘 드래곤', speak: 30, known: 100, level: 3, why: '레벨 3·낱말 100개로 하늘을 날아요', next: '' },
]

/** 드래곤 단계(1~5). 기록이 하나도 없으면 null — 알도 주지 않는다. */
export function dragonStage(growth: PlayGrowth, levelOrder: number | null | undefined): DragonStage | null {
  const total = Object.values(growth.skills).reduce((sum, skill) => sum + skill.total, 0)
  if (total === 0) return null
  const speak = growth.skills.speak.total, known = learnedCount(growth), level = levelOrder ?? 0
  let stage = 1
  for (let index = 1; index < DRAGON_STAGES.length; index++) {
    const gate = DRAGON_STAGES[index]
    if (speak >= gate.speak && known >= gate.known && level >= gate.level) stage = index + 1
    else break
  }
  const gate = DRAGON_STAGES[stage - 1]
  return { stage, name: gate.name, why: gate.why }
}

/** 다음 단계까지 남은 실제 횟수(마지막 단계면 null) */
export function dragonNext(growth: PlayGrowth, levelOrder: number | null | undefined, stage: number): { text: string; speak: number; known: number; level: number } | null {
  const gate = DRAGON_STAGES[stage]
  if (!gate) return null
  return {
    text: DRAGON_STAGES[stage - 1].next,
    speak: Math.max(0, gate.speak - growth.skills.speak.total),
    known: Math.max(0, gate.known - learnedCount(growth)),
    level: Math.max(0, gate.level - (levelOrder ?? 0)),
  }
}

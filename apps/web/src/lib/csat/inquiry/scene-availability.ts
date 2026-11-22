// apps/web/src/lib/csat/inquiry/scene-availability.ts
//
// **이 문항에 자료가 있는 장면만 보인다**(2026-11-14 · 설계서 §3-5 「자료가 없는 장면은 그 문항에서 보이지 않는다」).
// 장면 정의(`scenes.ts`)는 그대로다 — 여기는 **표시 여부**만 정한다. 순수 함수.
// 서버가 정답 공개 전의 전체 자료로 계산해 장면 id 목록만 넘긴다(「있다/없다」 뿐이라 정답을 드러내지 않는다).
// 이렇게 해야 공개 전의 「가려 둠」 과 「자료 없음」 이 화면에서 갈린다 — 공개 전에는 화면이 가진 자료가 비어 있기 때문이다.
import type { TheaterBlockKind } from '../theater'

import { SCENE_IDS, sceneOfBlock, type SceneId } from './scenes'

export interface SceneSupply {
  /** 분석 블록의 종류들(전체 자료 기준) */
  blockKinds: readonly TheaterBlockKind[]
  /** 사전 구축 이해 확인 과제 수 */
  checks: number
  /** 유형 교수 계약(평가 과제 · 관계 문장)이 있나 */
  hasGoal: boolean
  /** 원문 이해 자료(v3.1 교수 설명 또는 v3 의미 단위)가 있나 */
  hasMeaning: boolean
  /** 설계 재구성 자료(v3 설계 주장)가 있나 */
  hasDesign: boolean
  /** 검수된 비교 쌍(공개 확인 통과분)이 있나 */
  hasCompare: boolean
  /** 문항별 원리가 있나 */
  hasPrinciple: boolean
  /** 선택지별 성립 조건(v3 choices)이 있나 — 문항 성립 장면의 v3 도구 자료 */
  hasJudgment?: boolean
}

/** 자료가 있는 장면(정의 순서 그대로). 학습 정리는 그 밖의 장면이 하나라도 있으면 선다 */
export function availableScenes(s: SceneSupply): SceneId[] {
  const byBlock = new Set(s.blockKinds.map(sceneOfBlock))
  const has: Record<SceneId, boolean> = {
    // 머리 블록(문항 이름 · 유형 · 배점)만 있는 장면은 자료가 아니다 — 재는 능력 블록이나 유형 과제 정의가 있어야 한다
    task: s.blockKinds.includes('ability') || s.hasGoal,
    meaning: byBlock.has('meaning') || s.hasMeaning,
    judgment: byBlock.has('judgment') || s.checks > 0 || Boolean(s.hasJudgment),
    design: byBlock.has('design') || s.hasDesign,
    compare: s.hasCompare,
    principle: byBlock.has('principle') || s.hasPrinciple || s.hasGoal,
    explain: false,
  }
  has.explain = SCENE_IDS.some((id) => id !== 'explain' && has[id])
  return SCENE_IDS.filter((id) => has[id])
}

/** 추천 다음 장면 — 자료가 있는 장면 안에서만. 없으면 null */
export function nextAvailableScene(current: SceneId, available: readonly SceneId[]): SceneId | null {
  const i = SCENE_IDS.indexOf(current)
  return SCENE_IDS.slice(i + 1).find((id) => available.includes(id)) ?? null
}

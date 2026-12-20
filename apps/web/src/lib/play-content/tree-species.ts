// apps/web/src/lib/play-content/tree-species.ts
// 코스 레벨마다 다른 나무 종 — 레벨이 오르면 새 종의 씨앗부터 다시 키운다(수집 동기).
// 종은 실제 코스 레벨(levelOrder)로만 정한다. 학습 기록 없이 종을 바꾸거나 건너뛰지 않는다.

export type TreeSpeciesId = 'apple' | 'cherry' | 'maple' | 'orange' | 'rainbow'

export interface TreeSpecies {
  id: TreeSpeciesId
  level: number
  name: string
  /** 아이 화면에 보이는 영어 이름(한국어 name 은 화면 읽기용) */
  en: string
  /** 꽃잎·열매·빛 색(장면 입자) */
  petal: string
  fruit: string
  glow: string
  /** 그 종 전용 원화가 있으면 true — 없으면 기본 나무 그림에 종 색만 입힌다 */
  hasArt: boolean
}

export const TREE_SPECIES: readonly TreeSpecies[] = [
  { id: 'apple', level: 1, name: '사과나무', en: 'Apple tree', petal: '#ff9ec4', fruit: '#e8483b', glow: '#8fe36a', hasArt: true },
  { id: 'cherry', level: 2, name: '벚나무', en: 'Cherry tree', petal: '#ffc4dd', fruit: '#d61f5b', glow: '#ff9ec4', hasArt: true },
  { id: 'maple', level: 3, name: '단풍나무', en: 'Maple tree', petal: '#ff8a1f', fruit: '#c8321c', glow: '#ffb347', hasArt: true },
  { id: 'orange', level: 4, name: '귤나무', en: 'Orange tree', petal: '#fff3b0', fruit: '#ff9a1f', glow: '#ffd23f', hasArt: true },
  { id: 'rainbow', level: 5, name: '무지개나무', en: 'Rainbow tree', petal: '#b8a4ff', fruit: '#5ec8ff', glow: '#c77dff', hasArt: true },
]

/** 코스 레벨 → 나무 종. 레벨을 모르면 첫 종, 마지막 레벨을 넘으면 마지막 종. */
export function speciesForLevel(levelOrder: number | null | undefined): TreeSpecies {
  if (!levelOrder || !Number.isFinite(levelOrder) || levelOrder < 1) return TREE_SPECIES[0]
  return TREE_SPECIES[Math.min(TREE_SPECIES.length, Math.floor(levelOrder)) - 1]
}

/** 다음 레벨에서 만날 종(마지막이면 null) */
export function nextSpecies(species: TreeSpecies): TreeSpecies | null {
  return TREE_SPECIES[species.level] ?? null
}

/** 지금 레벨에서 다음 레벨(다음 나무 종)까지의 실제 진척 = 이 레벨 단원들의 코스 중 마친 코스 수.
 * 종은 코스 레벨로만 바뀌므로 진척도 코스 완료 기록에서만 센다(낱말·놀이 횟수로 대신 재지 않는다).
 * 레벨 단원을 하나라도 모르거나 코스가 없으면 null — 모르는 진척을 그리지 않는다. */
export interface LevelProgress { done: number; total: number; left: number; percent: number }
export function levelProgress(levelUnitIds: readonly string[], units: readonly { id: string; courseIds: readonly string[] }[], completedCourseIds: readonly string[]): LevelProgress | null {
  if (!levelUnitIds.length) return null
  const byId = new Map(units.map(unit => [unit.id, unit]))
  const courses = new Set<string>()
  for (const id of levelUnitIds) {
    const unit = byId.get(id)
    if (!unit) return null
    for (const course of unit.courseIds) courses.add(course)
  }
  if (!courses.size) return null
  const finished = new Set(completedCourseIds)
  const done = [...courses].filter(course => finished.has(course)).length
  const total = courses.size
  return { done, total, left: total - done, percent: Math.round((done / total) * 100) }
}

/** 종·단계별 그림 경로 — 전용 원화가 없는 종은 기본 그림을 쓴다 */
export function speciesArt(species: TreeSpecies, stage: number): string {
  return species.hasArt ? `/kids/tree-${species.id}-${stage}.webp` : `/kids/tree-stage-${stage}.webp`
}

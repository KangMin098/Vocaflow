// apps/web/src/lib/play-content/tree-items.ts
// 나무 돌보기 아이템 — 놀이 종류마다 다른 아이템을 얻는다(물 = 듣기·쓰기, 햇빛 = 말하기·따라하기, 영양제 = 도서·읽기).
// 개수는 실제 놀이 기록에서만 센다: 마지막으로 쓴 때의 누적 횟수 뒤로 새로 한 놀이 수. 처음이면 오늘 한 놀이 수.

import type { PlayGrowth, Skill } from './growth'

export type TreeItemId = 'water' | 'sun' | 'feed'

export interface TreeItem { id: TreeItemId; label: string; done: string; /** 아이 화면에 보이는 영어(한국어는 화면 읽기용) */ en: string; doneEn: string; skills: readonly Skill[]; source: string }

export const TREE_ITEMS: readonly TreeItem[] = [
  { id: 'water', label: '물', done: '물 줬어요!', en: 'Water', doneEn: 'Watered!', skills: ['listen', 'write'], source: '듣기·쓰기 놀이' },
  { id: 'sun', label: '햇빛', done: '햇빛 쬐었어요!', en: 'Sun', doneEn: 'Sunny!', skills: ['speak'], source: '말하기·따라하기' },
  { id: 'feed', label: '영양제', done: '영양제 줬어요!', en: 'Plant food', doneEn: 'Fed!', skills: ['read'], source: '도서·읽기' },
]

const sum = (growth: PlayGrowth, skills: readonly Skill[], key: 'total' | 'today') => skills.reduce((total, skill) => total + growth.skills[skill][key], 0)

/** 아이템의 누적 기준값(쓸 때 저장한다) */
export function itemTotal(item: TreeItem, growth: PlayGrowth): number { return sum(growth, item.skills, 'total') }

/** 지금 가진 개수 — usedAt 은 마지막으로 쓴 때의 누적값(없으면 null) */
export function itemCount(item: TreeItem, growth: PlayGrowth, usedAt: number | null): number {
  if (usedAt === null) return sum(growth, item.skills, 'today')
  return Math.max(0, itemTotal(item, growth) - usedAt)
}

// apps/web/src/lib/play-content/growth-tree-layout.ts
// 「나의 영어 나무」 그림 배치: 아이의 실제 성장 수치로 나무 모양을 계산한다(같은 수치 → 항상 같은 나무).
// - 가지 4개(듣기·말하기·읽기·쓰기): 활동 총횟수가 늘면 가지가 길어지고 잎이 늘어난다(로그 증가 — 초반에 빨리 자라 보이고 끝없이 커지지 않는다).
// - 오늘 한 만큼의 잎은 「새 잎」으로 표시돼 돋아나는 움직임을 받는다.
// - 열매: 넘은 낱말 이정표(10·30·…·600) 하나마다 금빛 열매 하나.
import { SKILLS, WORD_MILESTONES, type PlayGrowth, type Skill, learnedCount } from './growth'

export interface TreePoint { x: number; y: number }
export interface TreeLeaf extends TreePoint { angle: number; fresh: boolean; delay: number }
export interface TreeBranch { skill: Skill; path: string; tip: TreePoint; leaves: TreeLeaf[]; reach: number }
export interface TreeLayout { branches: TreeBranch[]; fruits: TreePoint[]; trunk: string; height: number }

export const MAX_LEAVES = 22
export const TREE_BASE: TreePoint = { x: 200, y: 330 }
const FORK: TreePoint = { x: 200, y: 200 }

/** 가지 방향(끝점 최대 위치)과 굽음 조절점. */
const DIRECTION: Record<Skill, { end: TreePoint; bend: TreePoint }> = {
  listen: { end: { x: 70, y: 70 }, bend: { x: 120, y: 175 } },
  speak: { end: { x: 40, y: 175 }, bend: { x: 110, y: 215 } },
  read: { end: { x: 360, y: 175 }, bend: { x: 290, y: 215 } },
  write: { end: { x: 330, y: 70 }, bend: { x: 280, y: 175 } },
}

export function leafCount(total: number): number { return total <= 0 ? 0 : Math.min(MAX_LEAVES, Math.round(5 * Math.log2(1 + total))) }

/** 결정적 난수(같은 입력 → 같은 흔들림). */
function jitter(seed: number): number { const x = Math.sin(seed * 12.9898) * 43758.5453; return x - Math.floor(x) }

const lerp = (a: TreePoint, b: TreePoint, t: number): TreePoint => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t })
function quad(a: TreePoint, c: TreePoint, b: TreePoint, t: number): TreePoint { return lerp(lerp(a, c, t), lerp(c, b, t), t) }
const r1 = (n: number) => Math.round(n * 10) / 10

export function treeLayout(growth: PlayGrowth): TreeLayout {
  const branches = SKILLS.map((skill, branchIndex): TreeBranch => {
    const { total, today } = growth.skills[skill]
    const count = leafCount(total)
    const reach = 0.35 + 0.65 * (count / MAX_LEAVES)
    const dir = DIRECTION[skill]
    const bend = lerp(FORK, dir.bend, Math.min(1, reach + 0.2))
    const tip = lerp(FORK, dir.end, reach)
    const fresh = Math.min(count, today)
    const leaves = Array.from({ length: count }, (_, i): TreeLeaf => {
      const t = 0.3 + 0.7 * ((i + 1) / (count + 1))
      const on = quad(FORK, bend, tip, t)
      const side = i % 2 === 0 ? 1 : -1
      const spread = 10 + 10 * jitter(branchIndex * 97 + i)
      const angle = Math.round((side * 50 + (jitter(i * 31 + branchIndex) - 0.5) * 40) + (skill === 'listen' || skill === 'speak' ? -20 : 20))
      return { x: r1(on.x + side * spread * 0.6), y: r1(on.y - spread * 0.8), angle, fresh: i >= count - fresh, delay: Math.round(i * 40) }
    })
    return { skill, path: `M${FORK.x} ${FORK.y} Q${r1(bend.x)} ${r1(bend.y)} ${r1(tip.x)} ${r1(tip.y)}`, tip: { x: r1(tip.x), y: r1(tip.y) }, leaves, reach }
  })
  const passed = WORD_MILESTONES.filter(mark => learnedCount(growth) >= mark).length
  const fruits = Array.from({ length: passed }, (_, i): TreePoint => {
    const branch = branches[i % branches.length]
    const t = 0.55 + 0.4 * jitter(i * 7 + 3)
    const point = lerp(FORK, branch.tip, t)
    return { x: r1(point.x), y: r1(point.y + 14) }
  })
  return { branches, fruits, trunk: `M${TREE_BASE.x - 18} ${TREE_BASE.y} Q${FORK.x - 8} 260 ${FORK.x - 6} ${FORK.y} L${FORK.x + 6} ${FORK.y} Q${FORK.x + 8} 260 ${TREE_BASE.x + 18} ${TREE_BASE.y} Z`, height: 360 }
}

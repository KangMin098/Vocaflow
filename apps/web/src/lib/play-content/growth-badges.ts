// apps/web/src/lib/play-content/growth-badges.ts
// 업적 배지판: 실제 기록 이정표만 배지로 만든다 — 낱말 사다리(10…600) · 논 날(7·14·30·60) · 기능 꽃·열매(가지 4·5단계) ·
// 듣기 첫 시도 정답률이 문턱(70%) 이상인 주 · 다시 떠올리기 정답(10·50번, 기록이 올 때만).
// 진행값은 이 기기 바닥값(BadgeFloor)으로 지킨다 — 기억 낱말이 잠시 줄거나 듣기 단계가 문턱에 다시 막혀도 받은 배지는 사라지지 않는다.
// 뽑기·구매·시간 경과로 생기는 배지는 없다. 시각을 읽지 않는다(주 시작은 growth.weeks 의 값을 그대로 쓴다).
import { LISTEN_STAGE_GATE, learnedCount, SKILLS, skillStage, STAGE_AT, WORD_MILESTONES, type PlayGrowth, type Skill } from './growth'

export type BadgeFamily = 'words' | 'days' | 'skills' | 'listen' | 'recall'
export interface BadgeDef { id: string; family: BadgeFamily; name: string; at: number; skill?: Skill }

const SKILL_NAME: Record<Skill, string> = { listen: '듣기', speak: '말하기', read: '읽기', write: '쓰기' }
/** 가지 배지 단계: 4 = 꽃 · 5 = 열매(growth STAGE_NAMES 와 같은 이름) */
const SKILL_BADGE_STAGES = [{ stage: 4, name: '꽃' }, { stage: 5, name: '열매' }] as const
export const DAY_BADGES = [7, 14, 30, 60] as const
export const LISTEN_WEEK_BADGES = [1, 4] as const
export const RECALL_BADGES = [10, 50] as const

export const BADGES: readonly BadgeDef[] = [
  ...WORD_MILESTONES.map(at => ({ id: `words-${at}`, family: 'words' as const, name: `낱말 ${at}개`, at })),
  ...DAY_BADGES.map(at => ({ id: `days-${at}`, family: 'days' as const, name: `논 날 ${at}일`, at })),
  ...SKILLS.flatMap(skill => SKILL_BADGE_STAGES.map(({ stage, name }) => ({ id: `${skill}-${stage}`, family: 'skills' as const, name: `${SKILL_NAME[skill]} ${name}`, at: stage, skill }))),
  ...LISTEN_WEEK_BADGES.map(at => ({ id: `listen-week-${at}`, family: 'listen' as const, name: at === 1 ? `듣기 ${LISTEN_STAGE_GATE}% 첫 주` : `듣기 ${LISTEN_STAGE_GATE}% ${at}주`, at })),
  ...RECALL_BADGES.map(at => ({ id: `recall-${at}`, family: 'recall' as const, name: `떠올리기 정답 ${at}번`, at })),
]

/** 지금 기록에서 읽은 배지 재료. listenWeeks = 듣기 첫 시도 정답률이 문턱 이상인 주(주 시작 날짜 칸) · listenCount = 주 기록이 없을 때 센 수. */
export interface BadgeRecord {
  words: number
  days: number
  stages: Record<Skill, number>
  totals: Record<Skill, number>
  listenWeeks: number[]
  listenCount: number
  /** 다시 떠올리기 정답 누계 — 기록을 받지 못하면 null(재지 않는다 · 그 묶음은 배지판에 그리지 않는다) */
  recall: number | null
}

const whole = (value: unknown): number => (typeof value === 'number' && Number.isFinite(value) ? Math.max(0, Math.floor(value)) : 0)

export function badgeRecord(growth: PlayGrowth, recallCorrect: number | null = null): BadgeRecord {
  const weeks = growth.weeks ?? []
  const passes = (rate: number | null | undefined) => typeof rate === 'number' && rate >= LISTEN_STAGE_GATE
  const listenWeeks = weeks.filter(week => passes(week.listening)).map(week => week.start)
  // 주 기록이 없는 옛 값: 이번 주·지난주 정답률만으로 센다
  const listenCount = weeks.length ? listenWeeks.length : [growth.listening.week, growth.listening.lastWeek].filter(passes).length
  return {
    words: learnedCount(growth),
    days: whole(growth.playDays),
    stages: Object.fromEntries(SKILLS.map(skill => [skill, skillStage(skill, growth).stage])) as Record<Skill, number>,
    totals: Object.fromEntries(SKILLS.map(skill => [skill, whole(growth.skills[skill].total)])) as Record<Skill, number>,
    listenWeeks,
    listenCount,
    recall: recallCorrect === null || !Number.isFinite(recallCorrect) ? null : whole(recallCorrect),
  }
}

/** 이 기기의 배지 바닥값 — 모든 값이 최대값·합집합으로만 바뀐다(절대 줄지 않는다). */
export interface BadgeFloor { v: 1; words: number; days: number; stages: Record<Skill, number>; listenWeeks: number[]; listenCount: number; recall: number | null }
/** 바닥값에 두는 듣기 주 수 상한(약 5년) — 수는 listenCount 로 따로 지켜 상한 때문에 줄지 않는다. */
export const BADGE_FLOOR_WEEKS = 260

export function parseBadgeFloor(raw: unknown): BadgeFloor | null {
  if (!raw || typeof raw !== 'object') return null
  const value = raw as Partial<Record<keyof BadgeFloor, unknown>>
  if (value.v !== 1 || !value.stages || typeof value.stages !== 'object' || !Array.isArray(value.listenWeeks)) return null
  const stages = value.stages as Partial<Record<Skill, unknown>>
  const weeks = [...new Set(value.listenWeeks.filter((week): week is number => typeof week === 'number' && Number.isFinite(week)).map(Math.floor))].sort((a, b) => a - b).slice(-BADGE_FLOOR_WEEKS)
  return {
    v: 1,
    words: whole(value.words),
    days: whole(value.days),
    stages: Object.fromEntries(SKILLS.map(skill => [skill, Math.min(STAGE_AT.length, whole(stages[skill]))])) as Record<Skill, number>,
    listenWeeks: weeks,
    listenCount: Math.max(whole(value.listenCount), weeks.length),
    recall: value.recall === null || value.recall === undefined ? null : whole(value.recall),
  }
}

/** 지금 기록을 바닥값에 더한다 — 어떤 값도 줄지 않는다. floor 가 없으면 지금 기록이 첫 바닥값이다. */
export function mergeBadgeFloor(floor: BadgeFloor | null, record: BadgeRecord): BadgeFloor {
  const weeks = [...new Set([...(floor?.listenWeeks ?? []), ...record.listenWeeks])].sort((a, b) => a - b).slice(-BADGE_FLOOR_WEEKS)
  const recall = floor?.recall ?? null
  return {
    v: 1,
    words: Math.max(floor?.words ?? 0, record.words),
    days: Math.max(floor?.days ?? 0, record.days),
    stages: Object.fromEntries(SKILLS.map(skill => [skill, Math.max(floor?.stages[skill] ?? 0, record.stages[skill])])) as Record<Skill, number>,
    listenWeeks: weeks,
    listenCount: Math.max(floor?.listenCount ?? 0, record.listenCount, weeks.length, record.listenWeeks.length),
    recall: record.recall === null ? recall : Math.max(recall ?? 0, record.recall),
  }
}

/** 같은 바닥값인가(저장·다시 그리기를 줄인다) */
export function sameBadgeFloor(a: BadgeFloor | null, b: BadgeFloor | null): boolean {
  if (!a || !b) return a === b
  return a.words === b.words && a.days === b.days && a.listenCount === b.listenCount && a.recall === b.recall
    && a.listenWeeks.length === b.listenWeeks.length && a.listenWeeks.every((week, index) => week === b.listenWeeks[index])
    && SKILLS.every(skill => a.stages[skill] === b.stages[skill])
}

const listenValue = (floor: BadgeFloor) => Math.max(floor.listenCount, floor.listenWeeks.length)

/** 그 배지의 진행값(바닥값 기준) */
function valueOf(badge: BadgeDef, floor: BadgeFloor): number | null {
  switch (badge.family) {
    case 'words': return floor.words
    case 'days': return floor.days
    case 'skills': return badge.skill ? floor.stages[badge.skill] : 0
    case 'listen': return listenValue(floor)
    case 'recall': return floor.recall
  }
}

export function badgeEarned(badge: BadgeDef, floor: BadgeFloor): boolean {
  const value = valueOf(badge, floor)
  return value !== null && value >= badge.at
}

export function earnedBadges(floor: BadgeFloor): BadgeDef[] {
  return BADGES.filter(badge => badgeEarned(badge, floor))
}

/** 받는 순간: 앞 바닥값에는 없고 새 바닥값에는 있는 배지. 앞 바닥값이 없으면(처음 보는 기기) 축하하지 않고 기준만 잡는다. */
export function newBadges(before: BadgeFloor | null, after: BadgeFloor): BadgeDef[] {
  if (!before) return []
  return BADGES.filter(badge => badgeEarned(badge, after) && !badgeEarned(badge, before))
}

/** 다음 배지까지: n = 남은 수, unit = 「개」「일」「번」「주」, text = 「낱말 100개까지 12개」. gate = 놀이 수는 찼고 듣기 정답률 문턱만 남음 */
export interface BadgeNext { badge: BadgeDef; left: number; unit: string; text: string; gate: boolean }
export interface BadgeFamilyView { family: BadgeFamily; title: string; earned: BadgeDef[]; total: number; next: BadgeNext | null }
export interface BadgeBoard { families: BadgeFamilyView[]; earned: number; total: number; next: BadgeNext | null }

const FAMILY_TITLE: Record<BadgeFamily, string> = { words: '낱말 사다리', days: '논 날', skills: '가지 꽃·열매', listen: '듣기 한 번에', recall: '다시 떠올리기' }
/** 아이 화면에 보이는 묶음 이름·배지 이름(영어) — 한국어 title·name 은 화면 읽기용(방법 정렬 3차 §5). */
export const FAMILY_TITLE_EN: Record<BadgeFamily, string> = { words: 'Words', days: 'Play days', skills: 'Branches', listen: 'Listening', recall: 'Recall' }
const SKILL_NAME_EN: Record<Skill, string> = { listen: 'Listen', speak: 'Speak', read: 'Read', write: 'Write' }
export function badgeNameEn(badge: BadgeDef): string {
  switch (badge.family) {
    case 'words': return `${badge.at} words`
    case 'days': return `${badge.at} days`
    case 'skills': return `${SKILL_NAME_EN[badge.skill as Skill]} ${badge.at === 4 ? 'flower' : 'fruit'}`
    case 'listen': return badge.at === 1 ? `Listen ${LISTEN_STAGE_GATE}% · week 1` : `Listen ${LISTEN_STAGE_GATE}% · ${badge.at} weeks`
    case 'recall': return `Recall ${badge.at}`
  }
}
const FAMILIES: readonly BadgeFamily[] = ['words', 'days', 'skills', 'listen', 'recall']

function nextOf(family: BadgeFamily, badges: readonly BadgeDef[], floor: BadgeFloor, record: BadgeRecord): BadgeNext | null {
  const open = badges.filter(badge => !badgeEarned(badge, floor))
  if (!open.length) return null
  if (family === 'skills') {
    // 남은 놀이 수가 가장 적은 가지 배지(가지 순서대로 같으면 앞). 놀이 수는 찼는데 듣기 문턱에 막혔으면 gate
    const ranked = open.map(badge => {
      const skill = badge.skill as Skill
      const left = Math.max(0, STAGE_AT[badge.at - 1] - record.totals[skill])
      return { badge, left, gate: left === 0 }
    }).sort((a, b) => a.left - b.left)
    const { badge, left, gate } = ranked[0]
    return { badge, left, unit: '번', gate, text: gate ? `${badge.name}까지 듣기 한 번에 ${LISTEN_STAGE_GATE}%` : `${badge.name}까지 놀이 ${left}번` }
  }
  const badge = open[0]
  const value = valueOf(badge, floor) ?? 0
  const left = Math.max(0, badge.at - value)
  const unit = family === 'words' ? '개' : family === 'days' ? '일' : family === 'listen' ? '주' : '번'
  return { badge, left, unit, gate: false, text: `${badge.name}까지 ${left}${unit}` }
}

/**
 * 배지판: 묶음마다 받은 배지와 다음 배지. 다시 떠올리기 기록이 없으면(recall null) 그 묶음은 빼고 센다.
 * 전체 「다음 배지」는 남은 비율(남은 수 ÷ 그 배지 문턱)이 가장 작은 것 — 곧 받을 배지를 먼저 보인다.
 */
export function badgeBoard(floor: BadgeFloor, record: BadgeRecord): BadgeBoard {
  const families = FAMILIES.filter(family => family !== 'recall' || floor.recall !== null).map(family => {
    const badges = BADGES.filter(badge => badge.family === family)
    return { family, title: FAMILY_TITLE[family], earned: badges.filter(badge => badgeEarned(badge, floor)), total: badges.length, next: nextOf(family, badges, floor, record) }
  })
  const ratio = (next: BadgeNext) => (next.gate ? 0.5 : next.left / Math.max(1, next.badge.family === 'skills' ? STAGE_AT[next.badge.at - 1] : next.badge.at))
  const next = families.map(view => view.next).filter((item): item is BadgeNext => item !== null).reduce<BadgeNext | null>((best, item) => (!best || ratio(item) < ratio(best) ? item : best), null)
  return { families, earned: families.reduce((sum, view) => sum + view.earned.length, 0), total: families.reduce((sum, view) => sum + view.total, 0), next }
}

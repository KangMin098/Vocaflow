// apps/web/src/lib/play-content/day-plan.ts
// 하루 순서와 시간(PLAY_METHOD_ALIGNMENT_DESIGN §3.2). 순수 — 네트워크·DB·시계 없음(시각은 now 로 받는다).
// - 구간별 기본 예산 15·20·25·30분. 보호자가 직접 고른 예산이 앞선다. 5~6세의 기본 예산은 20분을 넘지 않는다.
// - 서버 시간 문(play_rewards_write 의 시간 세기)은 kids_guardian_settings.daily_limit(15·30·45, 없으면 30)로 센다 — 바꾸지 않는다.
//   앱 예산은 그 값을 넘지 않게 더 짧은 쪽을 쓴다. 기본 20·25분은 DB 에 쓰지 않고 앱 계산값으로만 쓴다.
// - 구간 다·라: 책이 첫 순서, 남은 시간만큼 코스, 남은 코스 활동은 다음 날 이어서.
// - 구간 가·나: 코스 먼저. 예산이 모자라면 책을 넘기지 않고 그날 코스의 마지막 활동 하나를 다음 날로 넘긴다.
import { STAGE_INFO, type DayOrder, type PlayStage } from './stages'

/** 서버가 받는 예산 값(DB CHECK). 앱 기본 20·25 는 여기 없다. */
export const SERVER_DAILY_LIMITS = [15, 30, 45] as const
/** 보호자 설정 행이 없거나 값이 이상할 때 서버가 쓰는 값 */
export const SERVER_DEFAULT_LIMIT = 30
/** 5~6세 기본 예산 상한(원리 마 — 모국어 책 시간과 겨루지 않는다) */
export const YOUNG_CAP_MINUTES = 20

export interface DayBudgetInput {
  /** 지금 구간. 모르면 null — 그때는 지금처럼 서버 값을 쓴다 */
  stage: PlayStage | null
  /** kids_guardian_settings.daily_limit. 행이 없으면 null */
  storedLimit: number | null
  /** kids_guardian_settings.daily_limit_chosen. 칸이 없는 옛 DB 면 null */
  chosen: boolean | null
  /** kids_child_profiles.school_grade(0 = 미취학). 모르면 null */
  schoolGrade: number | null
}

export interface DayBudget {
  /** 앱이 쓰는 하루 예산(분) — 서버 값을 넘지 않는다 */
  minutes: number
  /** 서버 시간 문이 세는 값(분) */
  serverMinutes: number
  /** guardian = 보호자가 고름 · stage = 구간 기본 · server = 구간을 몰라 서버 값 그대로 */
  source: 'guardian' | 'stage' | 'server'
}

const isServerLimit = (value: number | null): value is number => value !== null && (SERVER_DAILY_LIMITS as readonly number[]).includes(value)

/**
 * 보호자가 직접 골랐는가. 칸이 true 면 고름. 칸이 없거나 false 여도 저장값이 기본(30)이 아니면 고른 것으로 본다 —
 * 기본 행은 늘 30 으로 생기므로 15·45 는 보호자가 고른 값이다(칸이 생기기 전에 고른 보호자를 존중한다).
 */
export function guardianChoseLimit(storedLimit: number | null, chosen: boolean | null): boolean {
  if (chosen === true) return true
  return isServerLimit(storedLimit) && storedLimit !== SERVER_DEFAULT_LIMIT
}

/** 미취학(학년 0)이거나 구간 가면 5~6세로 본다 — 나이 칸이 없어 보호자가 넣은 학년과 구간만 쓴다. */
export function youngChild(stage: PlayStage | null, schoolGrade: number | null): boolean {
  return stage === '가' || schoolGrade === 0
}

/** 하루 예산. 보호자가 고른 값 > 구간 기본(5~6세는 20분 상한) — 어느 쪽이든 서버 값보다 길지 않다. */
export function dayBudget(input: DayBudgetInput): DayBudget {
  const serverMinutes = isServerLimit(input.storedLimit) ? input.storedLimit : SERVER_DEFAULT_LIMIT
  if (guardianChoseLimit(input.storedLimit, input.chosen)) return { minutes: serverMinutes, serverMinutes, source: 'guardian' }
  if (!input.stage) return { minutes: serverMinutes, serverMinutes, source: 'server' }
  const base = STAGE_INFO[input.stage].dailyMinutes
  const capped = youngChild(input.stage, input.schoolGrade) ? Math.min(base, YOUNG_CAP_MINUTES) : base
  return { minutes: Math.min(capped, serverMinutes), serverMinutes, source: 'stage' }
}

export type DayStep = 'today-book' | 'course'

export interface DayState {
  /** 오늘 할 코스가 있는가(열린 바다·코스를 다 마친 아이는 없다) */
  hasCourse: boolean
  /** 오늘의 책이 있는가(맞는 책이 없으면 책 순서를 건너뛴다) */
  hasBook: boolean
}

export interface DayPlan {
  order: DayOrder
  steps: DayStep[]
  /** 책 몫(분) — 시간 문은 책을 막지 않는다. 계획의 몫일 뿐이다 */
  bookMinutes: number
  courseMinutes: number
  /** 가·나: 예산이 모자라 그날 코스의 마지막 활동 하나를 다음 날로 넘기고 책을 읽는다 */
  deferLastActivity: boolean
  /** 다·라: 책 뒤 남은 시간만큼 코스, 남은 코스 활동은 다음 날 이어서 */
  carryCourse: boolean
}

/**
 * 하루 계획. 책 몫은 구간 비율(§3.2 표의 책 ÷ 하루 권장)로 예산에 맞춰 늘고 준다(분 단위 반올림).
 * 코스가 없으면 예산 전부가 책, 책이 없으면 전부가 코스. 책은 어떤 예산에서도 다음 날로 밀리지 않는다.
 */
export function planDay(stage: PlayStage, budgetMinutes: number, state: DayState): DayPlan {
  const info = STAGE_INFO[stage]
  const budget = Number.isFinite(budgetMinutes) ? Math.max(0, Math.floor(budgetMinutes)) : 0
  const bookFirst = info.order === 'book-first'
  if (!state.hasBook) return { order: info.order, steps: state.hasCourse ? ['course'] : [], bookMinutes: 0, courseMinutes: state.hasCourse ? budget : 0, deferLastActivity: false, carryCourse: false }
  if (!state.hasCourse) return { order: info.order, steps: ['today-book'], bookMinutes: budget, courseMinutes: 0, deferLastActivity: false, carryCourse: false }
  const bookMinutes = Math.min(budget, Math.round((budget * info.bookMinutes) / info.dailyMinutes))
  const courseMinutes = budget - bookMinutes
  return {
    order: info.order,
    steps: bookFirst ? ['today-book', 'course'] : ['course', 'today-book'],
    bookMinutes,
    courseMinutes,
    deferLastActivity: !bookFirst && courseMinutes < info.courseMinutes,
    carryCourse: bookFirst,
  }
}

export interface CourseGateInput {
  order: DayOrder
  deferLastActivity: boolean
  bookMinutes: number
  limitReached: boolean
  remainingSeconds: number
  status: string
  activityIndex: number
  activityCount: number
  /** 이 코스를 오늘 이미 시작했는가(시작 영수증) */
  started: boolean
}

/** 마지막 활동에 와 있고 남은 시간이 책 몫보다 적은가 — 가·나에서 마지막 활동을 내일로 넘길 때 */
export function lastActivityDeferred(input: Pick<CourseGateInput, 'order' | 'deferLastActivity' | 'bookMinutes' | 'remainingSeconds' | 'status' | 'activityIndex' | 'activityCount'>): boolean {
  return input.order === 'course-first' && input.deferLastActivity && input.status === 'course' && input.activityCount > 1
    && input.activityIndex === input.activityCount - 1 && input.remainingSeconds < input.bookMinutes * 60
}

/**
 * 코스를 이어 가도 되는가(시간 문). 유닛 퀴즈·도움은 늘 끝까지.
 * - 다·라: 예산이 다 되면 남은 코스 활동은 다음 날(진행 위치는 저장돼 있다 — 유닛의 날이 늘어도 진행·퀴즈 조건은 그대로).
 * - 가·나: 지금처럼 시작한 코스는 예산을 넘어도 끝까지. 다만 계획이 마지막 활동을 넘기라고 하면 그 활동은 내일.
 */
export function mayContinueCourse(input: CourseGateInput): boolean {
  if (input.status === 'quiz' || input.status === 'support') return true
  if (input.order === 'book-first') return !input.limitReached
  if (lastActivityDeferred(input)) return false
  return !input.limitReached || (input.status === 'course' && (input.activityIndex > 0 || input.started))
}

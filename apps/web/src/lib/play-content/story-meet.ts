// apps/web/src/lib/play-content/story-meet.ts
// STEM L6 아이 쪽 규칙(PLAY_STORYWEAVER_STEM §3.3·§3.4·§5.1) — 계산만 한다. 낱말 재료는 어드민 관문(L4)을 통과한 것만 받는다.
// · 미리 만나기: 관문 통과·아직 모르는 낱말만, 책당 최대 preteachMax(8), 하루 새 낱말 상한을 넘기지 않는다.
// · 간격 복습: 3권 이상에 나오는 낱말만 올린다(한 권에만 나오는 이야기 낱말은 만나기만).
// · 그림으로 못 보이는 낱말(abstract)은 장면 고르기로 만난다.
// · 낱말 사다리: 1,600 뒤로는 500씩.
// · 탐험 유닛 다섯 걸음: 걸음 1은 채점 없음, 걸음 2는 채점하되 스스로 근거 아님, 걸음 3~5만 스스로 근거.
import { USAGE_DEFAULTS } from './storyweaver-usage'

export const STORY_MEET = {
  /** 하루 새 낱말 상한(코스 새 낱말 + 미리 만나기 합) — PLAY_ADMIN_PROGRESS 출발값 */
  dailyNewCap: 12,
  /** 섬 1~2의 하루 새 낱말 상한(§3.4) */
  dailyNewCapEarly: 8,
  /** 간격 복습에 올리는 최소 등장 권수 */
  reviewMinBooks: 3,
  /** 낱말 사다리 첫 칸과 그 뒤 간격 */
  ladderFirst: 1600,
  ladderStep: 500,
} as const

export interface StoryMeetWord {
  word: string
  /** 어드민 관문 통과(사전·아이 적합·소리·그림 또는 추상 표시) */
  gatePassed: boolean
  /** 그림으로 보일 수 없는 낱말 — 장면 고르기로 만난다 */
  abstract: boolean
  /** 이 낱말이 나오는 책 수(이 책 포함) */
  bookCount: number
  sound: string | null
  picture: string | null
  /** 장면 고르기: 낱말이 처음 나오는 쪽 번호 */
  scenePage?: number
}

export interface MeetPlan { meet: StoryMeetWord[]; review: string[]; heldForCap: number }

/**
 * 오늘 이 책 앞에서 만날 낱말. known: 아이가 이미 아는 낱말(소문자). newToday: 오늘 이미 만난 새 낱말 수.
 * island: 아이의 섬(1~2는 하루 상한 8). 관문 미통과·이미 아는 낱말은 빠지고, 상한을 넘는 몫은 heldForCap 으로 센다(다음 날·다음 책에서).
 */
export function planStoryMeet(words: readonly StoryMeetWord[], known: ReadonlySet<string>, newToday: number, island = 3): MeetPlan {
  const seen = new Set<string>()
  const fresh = words.filter(w => {
    const key = w.word.toLowerCase()
    if (!w.gatePassed || known.has(key) || seen.has(key)) return false
    if (!w.abstract && !w.picture) return false
    seen.add(key)
    return true
  })
  const room = Math.max(0, Math.min(USAGE_DEFAULTS.preteachMax, (island <= 2 ? STORY_MEET.dailyNewCapEarly : STORY_MEET.dailyNewCap) - Math.max(0, newToday)))
  const meet = fresh.slice(0, room)
  return { meet, review: meet.filter(w => w.bookCount >= STORY_MEET.reviewMinBooks).map(w => w.word.toLowerCase()), heldForCap: fresh.length - meet.length }
}

/** 낱말 사다리의 다음 칸: 1,600까지는 1,600, 그 뒤로는 500씩. */
export function ladderNext(known: number): number {
  if (known < STORY_MEET.ladderFirst) return STORY_MEET.ladderFirst
  return STORY_MEET.ladderFirst + (Math.floor((known - STORY_MEET.ladderFirst) / STORY_MEET.ladderStep) + 1) * STORY_MEET.ladderStep
}

/** 장면 고르기 보기: 낱말이 나오는 쪽 하나 + 다른 쪽 하나(정해진 차례 — 난수 없음). 쪽이 하나뿐이면 null. */
export function sceneChoices(scenePage: number, pageCount: number): [number, number] | null {
  if (pageCount < 2 || scenePage < 0 || scenePage >= pageCount) return null
  const other = scenePage + 1 < pageCount ? scenePage + 1 : scenePage - 1
  return scenePage % 2 === 0 ? [scenePage, other] : [other, scenePage]
}

export type ExploreStep = 1 | 2 | 3 | 4 | 5
/** 탐험 유닛 걸음의 근거 규칙 */
export function exploreEvidence(step: ExploreStep, attempt: { correct: boolean | null; assisted: boolean }): { scored: boolean; correct: boolean | null; independent: boolean } {
  if (step === 1) return { scored: false, correct: null, independent: false }
  const independent = step >= 3 && attempt.correct === true && !attempt.assisted
  return { scored: true, correct: attempt.correct, independent }
}

/**
 * 나눠 읽기(§3.2): 섬의 한 번 길이 한도(낱말 수)를 넘는 책을 쪽 경계에서 나눈다. 돌려주는 값은 각 부분이 시작하는 쪽 번호(0 포함).
 * 한 쪽이 한도보다 길어도 쪽 가운데서는 자르지 않는다.
 */
export function readingParts(pageWords: readonly number[], island: number): number[] {
  const limit = USAGE_DEFAULTS.lengthLimit[island <= 2 ? '1-2' : island <= 4 ? '3-4' : '5-6']
  const starts = [0]
  let sum = 0
  pageWords.forEach((count, page) => {
    if (page > 0 && sum + count > limit) { starts.push(page); sum = 0 }
    sum += count
  })
  return starts
}

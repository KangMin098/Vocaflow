// apps/web/src/lib/play-content/stages.ts
// 네 구간(PLAY_METHOD_ALIGNMENT_DESIGN §3.1) — 섬 여섯과 열린 바다를 가·나·다·라로 묶는다. 순수 — 네트워크·DB·시계 없음.
// - 구간 이름·끝났다는 표시는 보호자 화면 문구다(한국어). 아이 화면에 등급처럼 보이지 않는다.
// - 하루 권장 시간·코스/책 몫(§3.2)은 출발값이다. 쓰는 곳은 day-plan.ts.
import type { ScopeZone } from './scope'

export type PlayStage = '가' | '나' | '다' | '라'
export const PLAY_STAGES: readonly PlayStage[] = ['가', '나', '다', '라']

/** 하루의 순서 — 코스 먼저(가·나) 또는 책 먼저(다·라). */
export type DayOrder = 'course-first' | 'book-first'

export interface StageInfo {
  stage: PlayStage
  nameKo: string
  placeKo: string
  /** 현실선(보통 아이의 때) */
  ageKo: string
  focusKo: string
  /** 끝났다는 표시(능력) — 보호자 화면 */
  doneKo: string
  /** 하루 권장 분(보호자가 고른 값이 없을 때의 기본) */
  dailyMinutes: number
  /** 권장 안에서 코스 몫(분). 라는 섬 6 기준 — 열린 바다는 코스가 없다. */
  courseMinutes: number
  /** 권장 안에서 책 몫(분) */
  bookMinutes: number
  order: DayOrder
}

/** §3.1·§3.2 표 */
export const STAGE_INFO: Record<PlayStage, StageInfo> = {
  가: { stage: '가', nameKo: '소리', placeKo: '섬 1', ageKo: '5~6세', focusKo: '듣기, 읽어 주기', doneKo: '배운 낱말을 듣고 골라요. 읽어 주는 책의 줄거리 그림을 골라요.', dailyMinutes: 15, courseMinutes: 10, bookMinutes: 5, order: 'course-first' },
  나: { stage: '나', nameKo: '글 깨치기', placeKo: '섬 2~3', ageKo: '6세~초1', focusKo: '소리와 글자 잇기', doneKo: '처음 보는 규칙 낱말을 소리 내어 읽어요.', dailyMinutes: 20, courseMinutes: 12, bookMinutes: 8, order: 'course-first' },
  다: { stage: '다', nameKo: '읽기 시작', placeKo: '섬 4~5', ageKo: '초1~2', focusKo: '같이 읽기에서 혼자 읽기로', doneKo: '그 유닛의 읽기책을 혼자 읽고 질문에 답해요.', dailyMinutes: 25, courseMinutes: 12, bookMinutes: 13, order: 'book-first' },
  라: { stage: '라', nameKo: '읽기 넓히기', placeKo: '섬 6 · 열린 바다', ageKo: '초2~4', focusKo: '쉬운 책을 많이', doneKo: '3단계 책을 혼자 읽고 질문에 답해요(아래 끝 지점).', dailyMinutes: 30, courseMinutes: 10, bookMinutes: 20, order: 'book-first' },
}

/**
 * 섬·열린 바다 → 구간. 섬 1 = 가, 섬 2~3 = 나, 섬 4~5 = 다, 섬 6·열린 바다 = 라.
 * 섬 번호가 범위를 벗어나면 가까운 끝으로(0 이하 → 가, 7 이상 → 라). 모르면(null·NaN) null — 지어내지 않는다.
 */
export function stageOf(placement: ScopeZone | number | null | undefined): PlayStage | null {
  if (placement === 'open-sea') return '라'
  if (typeof placement !== 'number' || !Number.isFinite(placement)) return null
  const island = Math.floor(placement)
  if (island <= 1) return '가'
  if (island <= 3) return '나'
  if (island <= 5) return '다'
  return '라'
}

/**
 * 책을 고를 때의 섬(방법 정렬 7차 · 2026-12-22 사용자 결정): 아이의 섬을 모르면(끝낸 유닛 없음 · 유닛이 섬 목록에 없음 ·
 * 교육과정을 읽지 못함) 거르지 않는 대신 섬 1·구간 가로 본다. 오늘의 책·한 권 더·이끎 책장이 모두 이 값을 쓴다 —
 * 같은 구간, 읽어 주기 95%(80% 미만 금지) → 없으면 그림 산책 → 없으면 책 자리 비움.
 * 학년·나이로 짐작하지 않는다. 섬 번호가 있으면 그대로(1~6 밖은 stageOf 가 끝으로 붙인다).
 */
export function bookPickIsland(island: number | null | undefined): number {
  return typeof island === 'number' && Number.isFinite(island) ? island : 1
}

/** 보호자 화면 한 줄: 「나. 글 깨치기 · 섬 2~3」 */
export function stageLabelKo(stage: PlayStage): string {
  const info = STAGE_INFO[stage]
  return `${stage}. ${info.nameKo} · ${info.placeKo}`
}

// ── 끝 지점(§3.1) ─────────────────────────────────────────────────────────
/** 끝 지점 읽기의 출발값: 3단계 책 · 혼자 읽기 · 질문 3개 중 2개 · 서로 다른 날 세 번 중 두 번. */
export const END_POINT_READING = { storyLevel: 3, questions: 3, correct: 2, days: 3, passDays: 2 } as const

export interface EndPointReadAttempt {
  /** 읽은 시각(ISO) — 날짜는 한국 시각으로 가른다 */
  at: string
  /** 책 단계(StoryWeaver 1~4). 모르면 null — 세지 않는다 */
  storyLevel: number | null
  /** 읽은 방식 — 혼자 읽기('alone')만 센다 */
  mode: string | null
  /** 첫 응답으로 맞힌 질문 수 */
  correct: number
  /** 물은 질문 수 */
  total: number
}

export interface EndPointReading {
  reached: boolean
  /** 본 날(가장 최근 서로 다른 날, 최대 3) */
  days: number
  /** 그 가운데 기준을 넘은 날 */
  passedDays: number
}

const kstDay = (at: string) => {
  const ms = Date.parse(at)
  return Number.isFinite(ms) ? new Date(ms + 9 * 3600000).toISOString().slice(0, 10) : null
}

/**
 * 끝 지점의 읽기 판정 — 3단계 이상 책을 혼자 읽고 질문 3개 이상 가운데 2개 이상 맞힌 날이,
 * 가장 최근 서로 다른 세 날 가운데 두 날 이상이면 도달. 하루에 여러 번 읽었으면 그날의 가장 나은 기록을 본다
 * (같은 날 거듭 읽어 날 수를 채우지 못한다). 근거가 없으면 도달하지 않음 — 수를 꾸미지 않는다.
 */
export function readingEndPoint(attempts: readonly EndPointReadAttempt[]): EndPointReading {
  const rule = END_POINT_READING
  const best = new Map<string, boolean>()
  for (const attempt of attempts) {
    if (attempt.mode !== 'alone' || attempt.storyLevel === null || attempt.storyLevel < rule.storyLevel) continue
    if (!Number.isInteger(attempt.total) || attempt.total < rule.questions || !Number.isInteger(attempt.correct) || attempt.correct < 0 || attempt.correct > attempt.total) continue
    const day = kstDay(attempt.at)
    if (!day) continue
    const passed = attempt.correct >= rule.correct
    best.set(day, (best.get(day) ?? false) || passed)
  }
  const recent = [...best.entries()].sort((a, b) => b[0].localeCompare(a[0])).slice(0, rule.days)
  const passedDays = recent.filter(([, passed]) => passed).length
  return { reached: passedDays >= rule.passDays, days: recent.length, passedDays }
}

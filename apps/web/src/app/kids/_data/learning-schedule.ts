// apps/web/src/app/kids/_data/learning-schedule.ts
export type IsoWeekday = 1 | 2 | 3 | 4 | 5 | 6 | 7
export interface PlayLearningSchedule { days: IsoWeekday[]; startMinute: number | null; endMinute: number | null }
export interface PlayLearningScheduleState { available: boolean; schedule: PlayLearningSchedule | null; reason: 'ready' | 'source_unavailable' }
export const LEARNING_SCHEDULE_ERROR = '학습 일정을 확인하지 못했어요. 잠시 뒤 다시 열어 주세요.'
export function defaultPlayLearningSchedule(): PlayLearningSchedule { return { days: [1, 2, 3, 4, 5, 6, 7], startMinute: null, endMinute: null } }
/** Guardian preferences only: never gates course access or creates catch-up assignments. */
export function parsePlayLearningSchedule(input: unknown): PlayLearningSchedule {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new Error('요일과 선호 시간대를 확인해 주세요.')
  const value = input as Record<string, unknown>
  if (Object.keys(value).sort().join(',') !== 'days,endMinute,startMinute') throw new Error('요일과 선호 시간대를 확인해 주세요.')
  if (!Array.isArray(value.days) || value.days.length < 1 || value.days.length > 7 || new Set(value.days).size !== value.days.length || value.days.some(day => !Number.isInteger(day) || day < 1 || day > 7)) throw new Error('학습할 요일을 하나 이상 골라 주세요.')
  const start = value.startMinute, end = value.endMinute
  if (!((start === null && end === null) || (typeof start === 'number' && Number.isInteger(start) && start >= 0 && start <= 1439 && typeof end === 'number' && Number.isInteger(end) && end >= 0 && end <= 1439 && start < end))) throw new Error('선호 시간대의 시작과 끝을 같은 날의 순서대로 골라 주세요.')
  return { days: [...value.days].sort((a, b) => a - b) as IsoWeekday[], startMinute: start as number | null, endMinute: end as number | null }
}
export const unavailablePlayLearningSchedule = (): PlayLearningScheduleState => ({ available: false, schedule: null, reason: 'source_unavailable' })

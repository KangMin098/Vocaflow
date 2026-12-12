// apps/web/src/lib/play-content/pet-diary.ts
// 동료와 함께한 일기 — 실제 놀이 기록(그날 네 영역 횟수)과 돌봄 기록만으로 최근 7일을 적는다.
// 놀이 횟수는 그날 화면을 열 때 남긴 오늘 기록(growth.skills.*.today)을 날짜별로 모은 것이다. 지어낸 내용은 없다.
// 아무것도 안 한 날은 건너뛴다(탓하는 말 없음). 시각·날짜는 인자로 받는다.

import { CARE_ITEMS, type CareRecord } from './pet-care'
import { SKILLS, type PlayGrowth, type Skill } from './growth'

export type DayCounts = Record<Skill, number>
export type DiaryLog = Record<string, DayCounts>

const KEEP_DAYS = 14
const SKILL_NAME: Record<Skill, string> = { listen: '듣기', speak: '말하기', read: '읽기', write: '쓰기' }

/** 저장값 정리: 정수 일 번호 키 · 0 이상 정수 횟수만 */
export function cleanDiary(saved: unknown): DiaryLog {
  if (!saved || typeof saved !== 'object' || Array.isArray(saved)) return {}
  const out: DiaryLog = {}
  for (const [key, value] of Object.entries(saved as Record<string, unknown>)) {
    if (!/^\d+$/.test(key) || !value || typeof value !== 'object') continue
    const counts = {} as DayCounts
    for (const skill of SKILLS) {
      const n = (value as Record<string, unknown>)[skill]
      counts[skill] = typeof n === 'number' && Number.isInteger(n) && n > 0 ? n : 0
    }
    out[key] = counts
  }
  return out
}

/** 오늘 기록을 일기에 남긴다(같은 날은 더 큰 값으로 · 오래된 날은 지운다) */
export function recordDiaryDay(log: DiaryLog, today: number, growth: PlayGrowth): DiaryLog {
  const prev = log[String(today)]
  const counts = {} as DayCounts
  for (const skill of SKILLS) counts[skill] = Math.max(prev?.[skill] ?? 0, growth.skills[skill].today)
  const next: DiaryLog = {}
  for (const [key, value] of Object.entries(log)) if (Number(key) > today - KEEP_DAYS && Number(key) <= today) next[key] = value
  next[String(today)] = counts
  return next
}

export function sameDiary(a: DiaryLog, b: DiaryLog): boolean {
  const ka = Object.keys(a).sort()
  const kb = Object.keys(b).sort()
  return ka.length === kb.length && ka.every((key, i) => key === kb[i] && SKILLS.every(skill => a[key][skill] === b[key][skill]))
}

export interface DiaryEntry { day: number; date: string; parts: string[]; sentence: string }

/** 일 번호(로컬 자정 기준, pet-care dayNumber) → 「12월 11일」 */
export function dayLabel(day: number): string {
  const date = new Date(day * 86_400_000)
  return `${date.getUTCMonth() + 1}월 ${date.getUTCDate()}일`
}

/** 최근 7일 일기(최신 날 먼저). 놀이·돌봄이 없는 날은 넣지 않는다. */
export function diaryEntries(log: DiaryLog, care: readonly CareRecord[], today: number, days = 7): DiaryEntry[] {
  const out: DiaryEntry[] = []
  for (let day = today; day > today - days; day--) {
    const parts: string[] = []
    const counts = log[String(day)]
    if (counts) for (const skill of SKILLS) if (counts[skill] > 0) parts.push(`${SKILL_NAME[skill]} ${counts[skill]}번`)
    const given = [...new Set(care.filter(record => record.day === day).map(record => record.item))]
    for (const id of given) {
      const item = CARE_ITEMS.find(entry => entry.id === id)
      if (item) parts.push(`${item.kind === 'snack' ? '간식' : '장난감'} ${item.name}`)
    }
    if (parts.length) out.push({ day, date: dayLabel(day), parts, sentence: diarySentence(counts, given) })
  }
  return out
}

/** 하루 기록 → 짧은 한 문장(실제 기록에서만). 예: 「읽기 3번, 말하기 2번 놀고 별 꿀쿠키를 먹었어요.」 */
export function diarySentence(counts: DayCounts | undefined, given: readonly string[]): string {
  const plays = counts ? SKILLS.filter(skill => counts[skill] > 0).map(skill => `${SKILL_NAME[skill]} ${counts[skill]}번`) : []
  const items = given.map(id => CARE_ITEMS.find(entry => entry.id === id)).filter((item): item is NonNullable<typeof item> => Boolean(item))
  const snacks = items.filter(item => item.kind === 'snack').map(item => item.name)
  const toys = items.filter(item => item.kind !== 'snack').map(item => item.name)
  const tail: string[] = []
  if (snacks.length) tail.push(`${snacks.join(', ')}을(를) 먹었어요`)
  if (toys.length) tail.push(`${toys.join(', ')}(으)로 놀았어요`)
  if (plays.length && tail.length) return `${plays.join(', ')} 놀고 ${tail.join(', ')}.`
  if (plays.length) return `영어 놀이를 ${plays.join(', ')} 했어요.`
  return `${tail.join(', ')}.`
}

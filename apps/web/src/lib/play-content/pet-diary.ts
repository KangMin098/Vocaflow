// apps/web/src/lib/play-content/pet-diary.ts
// 동료와 함께한 일기 — 실제 놀이 기록(그날 네 영역 횟수)과 돌봄 기록만으로 최근 7일을 적는다.
// 놀이 횟수는 그날 화면을 열 때 남긴 오늘 기록(growth.skills.*.today)을 날짜별로 모은 것이다. 지어낸 내용은 없다.
// 아무것도 안 한 날은 건너뛴다(탓하는 말 없음). 시각·날짜는 인자로 받는다.

import { eul, euro } from './josa'
import { CARE_ITEMS, type CareRecord } from './pet-care'
import { SKILLS, type PlayGrowth, type Skill } from './growth'

export type DayCounts = Record<Skill, number> & { word?: string }
export type DiaryLog = Record<string, DayCounts>

/** 그날 실제로 연습한 낱말(입력에 있을 때만) — 영문 낱말 1~30자만 받는다 */
export function cleanWord(word: unknown): string | undefined {
  return typeof word === 'string' && /^[A-Za-z][A-Za-z' -]{0,29}$/.test(word.trim()) ? word.trim() : undefined
}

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
    const word = cleanWord((value as Record<string, unknown>).word)
    if (word) counts.word = word
    out[key] = counts
  }
  return out
}

/** 오늘 기록을 일기에 남긴다(같은 날은 더 큰 값으로 · 오래된 날은 지운다). practised = 오늘 실제로 연습한 낱말(있을 때만) */
export function recordDiaryDay(log: DiaryLog, today: number, growth: PlayGrowth, practised?: string): DiaryLog {
  const prev = log[String(today)]
  const counts = {} as DayCounts
  for (const skill of SKILLS) counts[skill] = Math.max(prev?.[skill] ?? 0, growth.skills[skill].today)
  const word = cleanWord(practised) ?? prev?.word
  if (word) counts.word = word
  const next: DiaryLog = {}
  for (const [key, value] of Object.entries(log)) if (Number(key) > today - KEEP_DAYS && Number(key) <= today) next[key] = value
  next[String(today)] = counts
  return next
}

export function sameDiary(a: DiaryLog, b: DiaryLog): boolean {
  const ka = Object.keys(a).sort()
  const kb = Object.keys(b).sort()
  return ka.length === kb.length && ka.every((key, i) => key === kb[i] && a[key].word === b[key].word && SKILLS.every(skill => a[key][skill] === b[key][skill]))
}

/** date·voice·sentence 는 한국어(화면 읽기), dateEn·voiceEn 은 가로 패드 아이 화면에 보이는 영어 */
export interface DiaryEntry { day: number; date: string; dateEn: string; parts: string[]; sentence: string; voice: string; voiceEn: string; word?: string }

/** 일 번호(로컬 자정 기준, pet-care dayNumber) → 「12월 11일」 */
export function dayLabel(day: number): string {
  const date = new Date(day * 86_400_000)
  return `${date.getUTCMonth() + 1}월 ${date.getUTCDate()}일`
}

const MONTH_EN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
/** 일 번호 → 「Dec 11」 */
export function dayLabelEn(day: number): string {
  const date = new Date(day * 86_400_000)
  return `${MONTH_EN[date.getUTCMonth()]} ${date.getUTCDate()}`
}

const SKILL_EN: Record<Skill, string> = { listen: 'Listen', speak: 'Speak', read: 'Read', write: 'Write' }

/** diaryVoice 의 영어 한 줄(같은 실제 기록만) */
export function diaryVoiceEn(counts: DayCounts | undefined, given: readonly string[]): string {
  const plays = counts ? SKILLS.filter(skill => counts[skill] > 0).map(skill => `${SKILL_EN[skill]} ${counts[skill]}`) : []
  const snacks = given.some(id => CARE_ITEMS.find(entry => entry.id === id)?.kind === 'snack')
  const lines: string[] = []
  if (plays.length) lines.push(`Today we did ${plays.join(', ')}. So fun!`)
  if (counts?.word) lines.push(`I'll remember "${counts.word}" too.`)
  if (snacks) lines.push('Thanks for the snack. Yummy!')
  if (!lines.length) lines.push('Thanks for playing today!')
  return lines.join(' ')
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
    if (parts.length) out.push({ day, date: dayLabel(day), dateEn: dayLabelEn(day), parts, sentence: diarySentence(counts, given), voice: diaryVoice(counts, given), voiceEn: diaryVoiceEn(counts, given), ...(counts?.word ? { word: counts.word } : {}) })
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
  if (snacks.length) tail.push(`${eul(snacks.join(', '))} 먹었어요`)
  if (toys.length) tail.push(`${euro(toys.join(', '))} 놀았어요`)
  if (plays.length && tail.length) return `${plays.join(', ')} 놀고 ${tail.join(', ')}.`
  if (plays.length) return `영어 놀이를 ${plays.join(', ')} 했어요.`
  return `${tail.join(', ')}.`
}

/** 동료가 1인칭으로 말하는 하루 한 줄(실제 기록에서만). 그날 연습한 낱말이 기록에 있을 때만 그 낱말을 넣는다 — 지어내지 않는다. */
export function diaryVoice(counts: DayCounts | undefined, given: readonly string[]): string {
  const plays = counts ? SKILLS.filter(skill => counts[skill] > 0).map(skill => `${SKILL_NAME[skill]} ${counts[skill]}번`) : []
  const snacks = given.map(id => CARE_ITEMS.find(entry => entry.id === id)).filter((item): item is NonNullable<typeof item> => item?.kind === 'snack').map(item => item.name)
  const lines: string[] = []
  if (plays.length) lines.push(`오늘 너랑 ${plays.join(', ')} 해서 신났어!`)
  if (counts?.word) lines.push(`같이 연습한 「${counts.word}」, 나도 기억할게.`)
  if (snacks.length) lines.push(`${snacks.join(', ')} 고마워, 정말 맛있었어.`)
  if (!lines.length) lines.push('오늘 같이 놀아 줘서 고마워!')
  return lines.join(' ')
}

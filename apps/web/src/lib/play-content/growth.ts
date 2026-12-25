// apps/web/src/lib/play-content/growth.ts
import { receiptConfirmKeys } from './output-confirmations'
// 「나의 영어 나무」: 듣기·말하기·읽기·쓰기 네 가지가 나날이 자라는 것을 아이의 실제 기록으로만 보여 준다.
// 원칙(설계서 PLAY_GROWTH_DESIGN.md):
// - 매일 보이는 수치는 「실제로 한 학습량」(들은·말한·읽은·쓴 횟수)이다. 능력 점수를 매일 올려 보이지 않는다.
// - 능력 변화는 주 단위로만: 듣기 첫 시도 정답률(이번 주 vs 지난 주), 기억하는 낱말 수.
// - 비교는 아이 자신과만(다른 아이·미국 기준표와 비교하지 않는다).
// - 낱말 사다리 기준은 2022 개정 초등 영어 교육과정 권장 어휘(3–4학년 300 · 초등 누계 600).

import { countsAsIndependent, isReadyStair, STAIR_RULE, STAIRS, type Stair } from './motto'

export type Skill = 'listen' | 'speak' | 'read' | 'write'
export const SKILLS: readonly Skill[] = ['listen', 'speak', 'read', 'write']

/** 활동 틀 → 주로 키우는 기능. 목록에 없는 틀은 세지 않는다(모르는 것을 추측하지 않는다). */
export const SKILL_OF: Readonly<Record<string, Skill>> = {
  listen: 'listen', 'listen-find': 'listen', 'listen-color': 'listen', 'sound-compare': 'listen', 'rhyme-match': 'listen', initial: 'listen', 'odd-one-out': 'listen', 'picture-card': 'listen',
  repeat: 'speak', chant: 'speak',
  book: 'read', 'read-match': 'read', 'read-pick': 'read', 'sight-pop': 'read', 'sentence-picture': 'read', 'sentence-blank': 'read', 'scene-order': 'read', 'word-sort': 'read', 'case-match': 'read',
  trace: 'write', 'letter-tiles': 'write', 'missing-letter': 'write', 'spell-pick': 'write', 'word-change': 'write', 'sentence-build': 'write', shape: 'write',
}

/** 낱말 사다리: 교육과정 권장 어휘 기준의 이정표. 600 = 초등 누계 권장 어휘. */
export const WORD_MILESTONES = [10, 30, 60, 100, 150, 200, 300, 450, 600] as const
const WORD_MILESTONES_LADDER = [...WORD_MILESTONES, 800, 1000, 1300, 1600] as const

export interface GrowthReceipt { kind: string; correct: boolean | null; assisted: boolean; at: Date; activityId?: string; courseId?: string; revision?: string; independent?: boolean; unseen?: boolean; stair?: number; heard?: boolean; /** R16 전 섞는 종류의 코스 첫 응답(pre-shuffle.ts) — 계단·정답률 근거가 아니다. 리포트는 「섞기 전」으로 따로 */ preShuffle?: boolean }
/** everKnown 이 없으면(기기 계산 등) 지금 기억 기준만 본다. */
export interface GrowthMemory { retrievability: number; reviews: number; everKnown?: boolean }

export interface SkillGrowth { total: number; today: number; week: number }
export interface PlayGrowth {
  skills: Record<Skill, SkillGrowth>
  /**
   * known: 지금 기억하는 낱말(두 번 넘게 만나 지금 떠올릴 가능성 90% 이상, FSRS) — 쉬면 줄 수 있다. 「다시 만나기」 판단용.
   * learned: 한 번이라도 기억 기준을 넘은 낱말(누적) — 쉬어도 줄지 않는다. 금화·해금·전시·사다리 등 보상은 모두 이 값을 쓴다.
   * fading: learned 중 지금은 흐려진 낱말 수(learned − known, 0 이상) — 잃은 것이 아니라 「다시 만날 낱말」.
   * next/previous: learned 기준 낱말 사다리.
   */
  words: { known: number; learned?: number; fading?: number; met: number; next: number; previous: number }
  /** 듣기 첫 시도 정답률(도움 없이 한 번에) — 이번 주와 지난 주. 응답이 5개 미만이면 null(재지 않는다). */
  listening: { week: number | null; lastWeek: number | null }
  /** 읽기 첫 시도 정답률(읽기 활동 중 정답이 있는 응답 — 문장·낱말 고르기 등, 도움 없이 한 번에) — 이번 주와 지난 주.
   * 듣기와 같은 방식: 응답이 5개 미만이면 null(재지 않는다). 옛 저장값에는 없을 수 있다. */
  reading?: { week: number | null; lastWeek: number | null }
  /** 학습한 날(이번 주 월~일 중). 연속 일수가 아니다 — 끊겨도 잃지 않는다. */
  daysThisWeek: number
  /** 최근 4주 추이(오래된 주 → 이번 주): 기능별 활동 수와 듣기 첫 시도 정답률(5개 미만 null). */
  weeks?: GrowthWeek[]
  /** 지금까지 논 날의 누적 수(연속 아님 — 쉬어도 줄지 않는다) */
  playDays?: number
  /** 기억하는 낱말 목록(words.known 과 같은 기준, 소문자·가나다순). 서버 기록에서 왔을 때만 있다 — 낱말 박물관 전시용. */
  knownWords?: string[]
  /** 한 번이라도 기억한 낱말 목록(learned 기준, 소문자·정렬). 서버 기록에서 왔을 때만 있다. */
  learnedWords?: string[]
  /** 오늘(한국 날짜) 처음 만난 낱말 수 — 코스·놀이 기록의 첫 만남 + 책 앞 미리 만나기. 하루 새 낱말 상한(STEM §3.4)에 쓴다. 서버 기록에서 왔을 때만. */
  newToday?: number
  /** 코스·판을 못 읽어 증거에 넣지 못한 영수증이 있었다(missing = 그 수). 이때 낱말 수는 실제보다 작을 수 있다. 없으면 필드가 없다. */
  degraded?: { missing: number }
  /** 네 모습 계단(PLAY_MOTTO §4·§7.2) — 「스스로」 근거로만 오른다. 서버 기록에서 왔을 때만 있다. */
  stairs?: Record<Skill, SkillStair>
  /** 지난 7일 동안 기능마다 늘어난 「스스로」 수(계단과 같은 기준) — 보호자 리포트용. */
  selfWeek?: Record<Skill, number>
  /** 이번 달(한국 시간) 기능마다 「스스로」 한 날의 수(계단과 같은 기준) — 보호자 성장 단계 표의 「지금까지 한 것」. 서버 기록에서 왔을 때만. */
  selfMonthDays?: Record<Skill, number>
  /** 읽은 양(PLAY_METHOD_ALIGNMENT §3.4): Read 가지의 책장 한 줄(최근 읽은 책)과 지나온 낱말 이정표. 계단·보상 조건이 아니다. 서버 기록에서 왔을 때만. */
  readingShelf?: { books: { id: string; title: string; cover: string | null }[]; milestones: number[] }
}
export interface GrowthWeek { start: number; skills: Record<Skill, number>; listening: number | null; /** 그 주의 「섞기 전」 듣기 첫 시도 정답률(5회 미만 null) — 「듣고 한 번에」와 섞지 않는다 */ listeningBefore?: number | null }

const DAY = 86400000
const KNOWN_RETRIEVABILITY = 0.9
/**
 * 「기억하는 낱말」 기준 한 곳: 두 번 넘게 만나 지금 떠올릴 가능성 90% 이상.
 * everKnown 을 아는 기록(서버)에서는 기억 기준을 넘은 적이 있어야 한다 — 한 코스 안에서 연달아 맞히거나(간격 규칙 전)
 * 두 번 연달아 틀린 직후처럼 「지금 확률」만 높은 낱말을 기억으로 세지 않는다. 그래서 known ⊆ learned, fading ≥ 0 이 늘 맞는다.
 */
export const isKnownMemory = (item: GrowthMemory): boolean => item.reviews >= 2 && item.retrievability >= KNOWN_RETRIEVABILITY && item.everKnown !== false
/** 「한 번이라도 기억한 낱말」 기준: 지금 기억하거나(everKnown 을 모르는 기기 계산), 기억 기준을 넘은 적이 있다. */
export const isLearnedMemory = (item: GrowthMemory): boolean => isKnownMemory(item) || item.everKnown === true
/** 보상·해금이 읽는 누적 기억 낱말 수. 옛 저장값(learned 없음)은 known 으로 대신한다. */
export const learnedCount = (growth: Pick<PlayGrowth, 'words'>): number => Math.max(0, Math.floor(growth.words.learned ?? growth.words.known ?? 0))
/** 기억하는 낱말 목록(소문자, 중복 없음, 정렬) — words.known 과 같은 기준. */
export function knownWordList(memory: readonly (GrowthMemory & { word: string })[]): string[] {
  return [...new Set(memory.filter(isKnownMemory).map(item => item.word.trim().toLowerCase()).filter(Boolean))].sort()
}
/** 한 번이라도 기억한 낱말 목록(소문자, 중복 없음, 정렬) — words.learned 와 같은 기준. */
export function learnedWordList(memory: readonly (GrowthMemory & { word: string })[]): string[] {
  return [...new Set(memory.filter(isLearnedMemory).map(item => item.word.trim().toLowerCase()).filter(Boolean))].sort()
}
/**
 * 기기 바닥값: 이 기기에서 지금까지 본 가장 큰 「기억한 낱말」 수와 낱말 합집합.
 * 서버 계산이 (코스를 못 읽는 등으로) 잠시 작아져도 화면의 기억 낱말·사다리·보상 수가 줄어 보이지 않게 한다.
 * 모양은 최대값·합집합으로 바로 합칠 수 있게 단순하다(다른 기기 동기화에서도 combineGrowthFloors 로 합친다).
 */
export interface GrowthFloor { v: 1; learned: number; words: string[] }
/** 바닥값에 두는 낱말 수 상한(먼저 들어온 낱말을 남긴다 — 수는 learned 로 따로 지켜 상한 때문에 줄지 않는다). */
export const GROWTH_FLOOR_WORDS = 4000

const floorWord = (word: unknown): string | null => typeof word === 'string' && word.trim() ? word.trim().toLowerCase() : null
const floorWords = (cap: number, ...lists: readonly (readonly unknown[] | undefined)[]): string[] => {
  const seen = new Set<string>()
  for (const list of lists) for (const raw of list ?? []) {
    if (seen.size >= cap) break
    const word = floorWord(raw)
    if (word) seen.add(word)
  }
  return [...seen].sort()
}

/** 저장된 값 → 바닥값. 모양이 다르면 null(없는 것으로 본다). */
export function parseGrowthFloor(raw: unknown): GrowthFloor | null {
  if (!raw || typeof raw !== 'object') return null
  const value = raw as { v?: unknown; learned?: unknown; words?: unknown }
  if (value.v !== 1 || typeof value.learned !== 'number' || !Number.isFinite(value.learned) || !Array.isArray(value.words)) return null
  const words = floorWords(GROWTH_FLOOR_WORDS, value.words)
  return { v: 1, learned: Math.max(0, Math.floor(value.learned), words.length), words }
}

/** 두 바닥값 합치기: 수는 큰 쪽, 낱말은 합집합(a 의 낱말을 먼저 남긴다). */
export function combineGrowthFloors(a: GrowthFloor | null, b: GrowthFloor | null): GrowthFloor {
  const words = floorWords(GROWTH_FLOOR_WORDS, a?.words, b?.words)
  return { v: 1, learned: Math.max(a?.learned ?? 0, b?.learned ?? 0, words.length), words }
}

/** 지금 서버 성장을 바닥값에 더한다 — 바닥값은 절대 줄지 않는다. */
export function mergeGrowthFloor(floor: GrowthFloor | null, growth: Pick<PlayGrowth, 'words' | 'learnedWords'>): GrowthFloor {
  return combineGrowthFloors(floor, { v: 1, learned: learnedCount(growth), words: floorWords(GROWTH_FLOOR_WORDS, growth.learnedWords) })
}

/**
 * 화면에 넘길 성장: learned = max(서버, 바닥값), learnedWords = 합집합, fading = learned − known(0 이상), 사다리(next/previous)도 learned 기준으로 다시 잡는다.
 * 바닥값이 없으면 서버 값 그대로(같은 객체).
 */
export function applyGrowthFloor<T extends PlayGrowth>(growth: T, floor: GrowthFloor | null): T {
  if (!floor) return growth
  // 화면 목록은 상한 없이 합친다(서버 목록이 상한보다 길어도 잘라 보이지 않는다). 상한은 기기 저장에만 둔다.
  const words = floorWords(Infinity, growth.learnedWords, floor.words)
  const server = learnedCount(growth)
  const learned = Math.max(server, floor.learned, words.length)
  const sameWords = (growth.learnedWords?.length ?? 0) === words.length
  if (learned === server && sameWords && growth.words.learned !== undefined) return growth
  const known = Math.max(0, Math.floor(growth.words.known ?? 0))
  return {
    ...growth,
    words: { ...growth.words, learned, fading: Math.max(0, learned - known), ...ladder(learned) },
    ...(growth.learnedWords || words.length ? { learnedWords: words } : {}),
  }
}

/**
 * 낱말 사다리 칸(끝 없음): 모토 칸(…600, 800, 1,000, 1,300, 1,600) 뒤로는 500씩(STEM §3.3 사다리 · story-meet ladderNext).
 * 예전에는 600에서 멈춰 그 뒤로 「다음 칸」이 자라지 않았다. 배지·나무 칸(WORD_MILESTONES)은 그대로 둔다.
 */
export const LADDER_MARKS: readonly number[] = WORD_MILESTONES_LADDER
export function ladder(learned: number): { next: number; previous: number } {
  const n = Math.max(0, learned)
  const last = LADDER_MARKS[LADDER_MARKS.length - 1]
  if (n < last) return { next: LADDER_MARKS.find(mark => mark > n)!, previous: [...LADDER_MARKS].reverse().find(mark => mark <= n) ?? 0 }
  const step = 500
  const previous = last + Math.floor((n - last) / step) * step
  return { next: previous + step, previous }
}

export const TREND_WEEKS = 4

/** 날짜 칸(한국 시간 기준 하루). */
export function seoulDay(at: Date): number { return Math.floor((at.getTime() + 9 * 3600000) / DAY) }
/** 그 날이 속한 주의 월요일 날짜 칸. (seoulDay 0 = 1970-01-01 목요일 → +3 하면 월요일 기준 요일) */
export function seoulWeekStart(day: number): number { return day - (((day + 3) % 7) + 7) % 7 }

export function computeGrowth(receipts: readonly GrowthReceipt[], memory: readonly GrowthMemory[], now: Date): PlayGrowth {
  const today = seoulDay(now)
  // 이번 주 = 한국 시간 월요일부터
  const weekStart = seoulWeekStart(today)
  const skills = Object.fromEntries(SKILLS.map(skill => [skill, { total: 0, today: 0, week: 0 }])) as Record<Skill, SkillGrowth>
  const days = new Set<number>()
  const allDays = new Set<number>()
  const listenTries = { week: [0, 0], lastWeek: [0, 0] }
  const readTries = { week: [0, 0], lastWeek: [0, 0] }
  const weeks = Array.from({ length: TREND_WEEKS }, (_, i) => ({ start: weekStart - 7 * (TREND_WEEKS - 1 - i), skills: { listen: 0, speak: 0, read: 0, write: 0 } as Record<Skill, number>, tries: [0, 0], before: [0, 0] }))
  for (const receipt of receipts) {
    const day = seoulDay(receipt.at)
    if (day > today) continue
    const skill = SKILL_OF[receipt.kind]
    if (!skill) continue
    const growth = skills[skill]
    growth.total++
    if (day === today) growth.today++
    allDays.add(day)
    if (day >= weekStart) { growth.week++; days.add(day) }
    const bucketWeek = weeks.find(item => day >= item.start && day < item.start + 7)
    if (bucketWeek) { bucketWeek.skills[skill]++; if (skill === 'listen' && receipt.correct !== null) { const t = receipt.preShuffle ? bucketWeek.before : bucketWeek.tries; t[1]++; if (receipt.correct && !receipt.assisted) t[0]++ } }
    // 첫 시도 정답률: 듣기·읽기 중 정답이 있는 응답(correct 가 참/거짓)만 센다 — 그림책 넘기기처럼 정답이 없는 활동은 빠진다
    const tries = skill === 'listen' ? listenTries : skill === 'read' ? readTries : null
    // 「섞기 전」 응답은 정답 자리만 외워도 맞았다 — 첫 시도 정답률에 넣지 않는다(활동 수는 위에서 그대로 셈)
    if (tries && receipt.correct !== null && !receipt.preShuffle) {
      const bucket = day >= weekStart ? tries.week : day >= weekStart - 7 ? tries.lastWeek : null
      if (bucket) { bucket[1]++; if (receipt.correct && !receipt.assisted) bucket[0]++ }
    }
  }
  const known = memory.filter(isKnownMemory).length
  const learned = memory.filter(isLearnedMemory).length
  const { next, previous } = ladder(learned)
  const rate = ([right, all]: number[]) => (all >= 5 ? Math.round((right / all) * 100) : null)
  return {
    skills,
    words: { known, learned, fading: Math.max(0, learned - known), met: memory.length, next, previous },
    listening: { week: rate(listenTries.week), lastWeek: rate(listenTries.lastWeek) },
    reading: { week: rate(readTries.week), lastWeek: rate(readTries.lastWeek) },
    daysThisWeek: days.size,
    weeks: weeks.map(item => ({ start: item.start, skills: item.skills, listening: rate(item.tries), ...(item.before[1] ? { listeningBefore: rate(item.before) } : {}) })),
    playDays: allDays.size,
  }
}

/** 한 코스(오늘 마친 판)가 키운 기능별 활동 수 — 완료 화면 「오늘 자란 것」. 매핑 없는 틀은 세지 않는다. */
export function courseGrowth(kinds: readonly string[]): Record<Skill, number> {
  const counts = { listen: 0, speak: 0, read: 0, write: 0 } as Record<Skill, number>
  for (const kind of kinds) { const skill = SKILL_OF[kind]; if (skill) counts[skill]++ }
  return counts
}

/** 「그때 vs 지금」: 기기에 보관한 목소리 중 가장 오래된 것과 가장 최근 것. 7일 넘게 떨어져 있어야 비교한다. */
export function thenAndNow<T extends { createdAt: number }>(clips: readonly T[]): { then: T; now: T; days: number } | null {
  if (clips.length < 2) return null
  const sorted = [...clips].sort((a, b) => a.createdAt - b.createdAt)
  const then = sorted[0], now = sorted[sorted.length - 1]
  const days = Math.floor((now.createdAt - then.createdAt) / DAY)
  return days >= 7 ? { then, now, days } : null
}

/**
 * 기능별 성장 단계(씨앗 → 열매). 레벨 시험이 아니라 「얼마나 해 봤고, 듣기는 한 번에 맞히는가」의 기록 단계다.
 * 단계 기술은 2022 개정 초등 3–4학년 성취기준의 흐름(소리·낱말 → 어구 → 쉬운 문장)을 따른다(PLAY_GROWTH_DESIGN §9).
 */
export const STAGE_NAMES = ['씨앗', '새싹', '줄기', '꽃', '열매'] as const
/** 가로 패드 아이 화면에 보이는 단계 이름(한국어는 화면 읽기용) */
export const STAGE_NAMES_EN = ['Seed', 'Sprout', 'Stem', 'Flower', 'Fruit'] as const
export const STAGE_AT = [0, 10, 40, 100, 200] as const
/** 듣기 4단계(꽃) 이상은 이번 주 첫 시도 정답률이 이 값 이상일 때만 — 횟수만으로 듣기 실력을 올리지 않는다. */
export const LISTEN_STAGE_GATE = 70

export interface SkillStage { stage: number; name: (typeof STAGE_NAMES)[number]; next: number | null; gated: boolean }

export function skillStage(skill: Skill, growth: PlayGrowth): SkillStage {
  const total = growth.skills[skill].total
  let stage = STAGE_AT.filter(at => total >= at).length // 1..5
  let gated = false
  if (skill === 'listen' && stage >= 4) {
    const rate = growth.listening.week ?? growth.listening.lastWeek
    if (rate === null || rate < LISTEN_STAGE_GATE) { stage = 3; gated = true }
  }
  return { stage, name: STAGE_NAMES[stage - 1], next: stage < STAGE_AT.length ? STAGE_AT[stage] : null, gated }
}

/** 주간 목표: 일주일에 3일(쉬는 날 4일 허용 — 매일 강요하지 않는다). */
export const WEEKLY_DAY_GOAL = 3

/**
 * 이번 주 키울 가지: 이번 주 활동이 가장 적은 기능(같으면 듣기→말하기→읽기→쓰기 순).
 * 모든 가지가 고르게 자랐으면(최소가 최대의 절반 이상이고 3번 이상) null — 제안하지 않는다.
 */
export function nextSkillToGrow(growth: PlayGrowth): Skill | null {
  const counts = SKILLS.map(skill => growth.skills[skill].week)
  const min = Math.min(...counts), max = Math.max(...counts)
  if (min >= 3 && min * 2 >= max) return null
  return SKILLS[counts.indexOf(min)]
}

/** 축하할 오름: 이전에 본 단계·낱말 이정표보다 지금이 높아진 것. 처음 보는 아이(seen 없음)는 축하하지 않고 기준만 잡는다. */
export interface GrowthMarks { stages: Record<Skill, number>; words: number }
export function growthMarks(growth: PlayGrowth): GrowthMarks {
  return { stages: Object.fromEntries(SKILLS.map(skill => [skill, skillStage(skill, growth).stage])) as Record<Skill, number>, words: growth.words.previous }
}
export function growthCelebrations(seen: GrowthMarks | null, now: GrowthMarks): { skills: Skill[]; words: number | null } {
  if (!seen) return { skills: [], words: null }
  return { skills: SKILLS.filter(skill => now.stages[skill] > (seen.stages[skill] ?? 0)), words: now.words > seen.words ? now.words : null }
}

/**
 * 나무 다음 단계 게이지. 나무 단계 = 네 가지 단계 평균(내림)이므로 횟수가 다 차도 듣기 정답률 문턱에 막히면 자라지 않는다.
 * 그때는 100%·「0번 더」 대신 실제로 남은 조건(듣기 첫 시도 정답률)을 돌려주고, 게이지도 그 조건(정답률 ÷ 문턱)을 그린다.
 */
export interface TreeNext { stage: number; nextAt: number | null; percent: number; toGo: number; listenGate: { need: number; rate: number | null } | null }
export function treeNext(growth: PlayGrowth): TreeNext {
  const sum = SKILLS.reduce((total, skill) => total + skillStage(skill, growth).stage, 0)
  const stage = Math.max(1, Math.min(STAGE_NAMES.length, Math.floor(sum / SKILLS.length)))
  const nextAt = stage < STAGE_AT.length ? STAGE_AT[stage] : null
  if (nextAt === null) return { stage, nextAt, percent: 100, toGo: 0, listenGate: null }
  const toGo = SKILLS.reduce((total, skill) => total + Math.max(0, nextAt - growth.skills[skill].total), 0)
  let percent = Math.round((SKILLS.reduce((total, skill) => total + Math.min(1, growth.skills[skill].total / nextAt), 0) / SKILLS.length) * 100)
  // 다음 나무 단계가 「꽃」(4) 이상이고 듣기 가지가 문턱에 막혀 있으면 횟수만으로는 못 자란다
  const listen = skillStage('listen', growth)
  const blocked = stage + 1 >= 4 && listen.gated && listen.stage <= stage
  const listenGate = blocked ? { need: LISTEN_STAGE_GATE, rate: growth.listening.week ?? growth.listening.lastWeek } : null
  // 막혀 있으면 게이지는 정답률 ÷ 문턱(지금 62% · 문턱 70% → 89%) — 글자(지금 62% · 70%)와 막대가 같은 것을 말한다.
  // 놀이 횟수도 아직 모자라면 둘 중 더 먼 쪽(작은 값). 아직 재지 못했으면(5번 미만) 0%. 어느 쪽이든 99%를 넘지 않는다.
  if (listenGate) percent = Math.min(percent, listenGate.rate === null ? 0 : Math.round((Math.max(0, listenGate.rate) / listenGate.need) * 100), 99)
  else if (toGo > 0) percent = Math.min(percent, 99)
  return { stage, nextAt, percent, toGo, listenGate }
}

/** 「어제보다 기억 낱말 +N」: 기기에 둔 {day, known, base}로 오늘의 기준(어제까지 마지막으로 본 수)을 잡는다. 기준이 없으면 null.
 * count 는 한 번이라도 기억한 낱말 수(learnedCount) — 쉬어도 줄지 않는 값이다. 저장 칸 이름 known 은 옛 기록과 같은 모양을 지키려고 둔다.
 * 다른 기기·옛 기록 때문에 기준이 더 커도 「-N」은 만들지 않는다(늘어난 만큼만, 아니면 0). */
export interface WordsSeen { day: number; known: number; base: number | null }
export function wordsSinceYesterday(seen: WordsSeen | null, count: number, today: number): { next: WordsSeen; gain: number | null } {
  if (!seen || !Number.isFinite(seen.day) || !Number.isFinite(seen.known)) return { next: { day: today, known: count, base: null }, gain: null }
  const base = seen.day < today ? seen.known : seen.base
  return { next: { day: today, known: count, base }, gain: base === null || !Number.isFinite(base) ? null : Math.max(0, count - base) }
}

/** 「기억한 낱말 N · 지난주보다 +M」: 같은 기록 방식을 주 단위로 — day 칸에 그 주 월요일(seoulWeekStart)을 둔다.
 * 기준 = 지난주(또는 그 전)에 마지막으로 본 기억 낱말 수. 이 기기에서 지난주를 본 적이 없으면 null(재지 않는다). */
export function wordsSinceLastWeek(seen: WordsSeen | null, count: number, weekStart: number): { next: WordsSeen; gain: number | null } {
  return wordsSinceYesterday(seen, count, weekStart)
}

/** 이번 주 · 지난주 놀이 횟수(네 가지를 모두 더한 실제 활동 수). 주별 기록이 두 주 미만이면 null. */
export function weekActivity(growth: PlayGrowth): { now: number; last: number } | null {
  const weeks = growth.weeks
  if (!weeks || weeks.length < 2) return null
  const sum = (week: GrowthWeek) => SKILLS.reduce((total, skill) => total + week.skills[skill], 0)
  return { now: sum(weeks[weeks.length - 1]), last: sum(weeks[weeks.length - 2]) }
}

/** 4주 놀이 추이(오래된 주 → 이번 주): 주마다 네 가지를 더한 실제 활동 수와 가장 많은 주. 주별 기록이 두 주 미만이거나 모든 주가 0이면 null(그리지 않는다). */
export interface WeekTrendItem { start: number; total: number }
export function weekTrend(growth: PlayGrowth): { weeks: WeekTrendItem[]; max: number } | null {
  const weeks = growth.weeks
  if (!weeks || weeks.length < 2) return null
  const items = weeks.map(week => ({ start: week.start, total: SKILLS.reduce((total, skill) => total + week.skills[skill], 0) }))
  const max = Math.max(...items.map(item => item.total))
  return max > 0 ? { weeks: items, max } : null
}

/** 주간 목표(WEEKLY_DAY_GOAL 일)를 채운 주에 한 번만 축하한다. 기기에 {week, met}을 둔다.
 * 처음 보는 아이(seen 없음)는 기준만 잡고 축하하지 않는다 — 지난 기록을 새 일처럼 터뜨리지 않는다. */
export interface WeekGoalSeen { week: number; met: boolean }
export function weekGoalCheer(seen: WeekGoalSeen | null, daysThisWeek: number, weekStart: number): { next: WeekGoalSeen; cheer: boolean } {
  const met = daysThisWeek >= WEEKLY_DAY_GOAL
  const next = { week: weekStart, met }
  if (!seen || !Number.isFinite(seen.week) || seen.week > weekStart) return { next, cheer: false }
  const already = seen.week === weekStart && seen.met === true
  return { next: { week: weekStart, met: met || already }, cheer: met && !already }
}

/** 오늘 목표 한 줄(「오늘 2/3 · 이번 주 4일」): 미션 묶음(기능 목록)마다 오늘 한 놀이가 있으면 한 칸, 이번 주 논 날. 실제 기록에서만 센다. */
export interface TodayGoal { done: number; total: number; complete: boolean; days: number }
export function todayGoal(growth: PlayGrowth, missions: readonly (readonly Skill[])[]): TodayGoal {
  const done = missions.filter(skills => skills.some(skill => growth.skills[skill].today > 0)).length
  return { done, total: missions.length, complete: missions.length > 0 && done === missions.length, days: Math.max(0, Math.min(7, growth.daysThisWeek)) }
}

/** 오늘 미션을 다 채운 날 한 번만 나무가 반응한다. 기기에 마지막으로 반응한 날 칸(seoulDay)을 둔다 — 같은 날 다시 열어도 다시 터지지 않는다. */
export function todayGoalCheer(seenDay: number | null, complete: boolean, today: number): { next: number | null; cheer: boolean } {
  const seen = seenDay !== null && Number.isFinite(seenDay) ? seenDay : null
  if (!complete || seen === today) return { next: seen, cheer: false }
  return { next: today, cheer: true }
}

/** 「지난주보다 듣기 +3번」: 이번 주와 지난주 주별 기록에서 늘어난 기능만(줄어든 것은 말하지 않는다).
 * 주별 기록이 두 주 미만이거나 지난주 활동이 0이면 비교할 기준이 없으므로 null. */
export interface SkillGain { skill: Skill; n: number }
export function weekSkillGains(growth: PlayGrowth): SkillGain[] | null {
  const weeks = growth.weeks
  if (!weeks || weeks.length < 2) return null
  const now = weeks[weeks.length - 1], last = weeks[weeks.length - 2]
  if (SKILLS.every(skill => last.skills[skill] === 0)) return null
  return SKILLS.map(skill => ({ skill, n: now.skills[skill] - last.skills[skill] })).filter(gain => gain.n > 0)
}

// ── 네 모습 계단(PLAY_MOTTO_DESIGN §4 · §7.1 · §7.2) ──────────────────────────────
// 기존 다섯 단계(STAGE_AT·skillStage)는 그대로 두고, 「스스로」(independent && unseen) 근거로만 오르는 여섯 계단을 따로 센다.

/** 계단용 틀 → 기능: 기존 SKILL_OF 에 새 틀을 더한다(연습량 SKILL_OF 는 바꾸지 않는다). */
export const MOTTO_SKILL_OF: Readonly<Record<string, Skill>> = {
  ...SKILL_OF,
  'listen-story': 'listen', 'read-alone': 'read', 'say-picture': 'speak', 'say-frame': 'speak', 'write-picture': 'write', 'write-frame': 'write',
}
const mottoSkillOf = (kind: string): Skill | undefined => MOTTO_SKILL_OF[kind] ?? (kind.startsWith('say-') ? 'speak' : kind.startsWith('write-') ? 'write' : undefined)

/** 보호자가 「들었어요」로 확인한 말하기 산출 — 다른 갈래가 채운다. 없으면 확인 없음. */
export type OutputConfirmations = readonly string[]

export interface SkillStair {
  /** 지금 계단(1~6). */
  stair: Stair
  /** 「준비」 계단(말하기 1, 쓰기 1~2) — 스스로 근거를 쌓지 않는다. */
  ready: boolean
  /** 스스로 근거가 하나라도 있으면 참 — 거짓이면 「아직 재지 않음」. */
  measured: boolean
  /** 스스로 한 수(듣기·읽기 = 스스로 첫 응답 수, 말하기 = 확인된 말, 쓰기 = 맞게 쓴 것). */
  independentCount: number
  /** 다음 계단까지: 남은 과제 수와 지금 계단 첫 응답 정답률(듣기·읽기, %). 준비 계단·맨 위는 null. */
  nextNeed: { count: number; rate: number | null } | null
}

/**
 * 기능마다 지금 계단. 계단 s 는 그 계단에 기록된 스스로 근거가 STAIR_RULE 을 넘으면 지나간다.
 * 준비 계단은 그보다 위 계단(섬) 기록이 있으면 지나간다. 낮은 계단을 건너뛰지 않는다.
 */
export function independentStair(receipts: readonly GrowthReceipt[], confirmed?: OutputConfirmations): Record<Skill, SkillStair> {
  const confirmedSet = new Set(confirmed ?? [])
  const perStair = Object.fromEntries(SKILLS.map(skill => [skill, new Map<number, { tasks: number; right: number }>()])) as Record<Skill, Map<number, { tasks: number; right: number }>>
  const reached = Object.fromEntries(SKILLS.map(skill => [skill, 0])) as Record<Skill, number>
  const counts = Object.fromEntries(SKILLS.map(skill => [skill, 0])) as Record<Skill, number>
  for (const receipt of receipts) {
    const skill = mottoSkillOf(receipt.kind)
    const stair = receipt.stair
    if (!skill || !Number.isInteger(stair) || stair! < 1 || stair! > 6) continue
    reached[skill] = Math.max(reached[skill], stair!)
    const right = independentHit(receipt, skill, confirmedSet)
    if (right === null) continue
    const tally = perStair[skill].get(stair!) ?? { tasks: 0, right: 0 }
    tally.tasks++; if (right) tally.right++
    perStair[skill].set(stair!, tally)
    counts[skill]++
  }
  const result = {} as Record<Skill, SkillStair>
  for (const skill of SKILLS) {
    const output = skill === 'speak' || skill === 'write'
    let stair: Stair = 1
    let nextNeed: SkillStair['nextNeed'] = null
    for (const s of STAIRS) {
      stair = s
      if (isReadyStair(skill, s)) {
        if (reached[skill] > s) continue
        nextNeed = null
        break
      }
      const tally = perStair[skill].get(s) ?? { tasks: 0, right: 0 }
      const passed = output ? tally.right >= STAIR_RULE.minConfirmed : tally.tasks >= STAIR_RULE.minTasks && tally.right / tally.tasks >= STAIR_RULE.minRate
      if (passed && s < 6) continue
      nextNeed = passed ? null : output
        ? { count: STAIR_RULE.minConfirmed - tally.right, rate: null }
        : { count: Math.max(0, STAIR_RULE.minTasks - tally.tasks), rate: tally.tasks ? Math.round((tally.right / tally.tasks) * 100) : null }
      break
    }
    result[skill] = { stair, ready: isReadyStair(skill, stair), measured: counts[skill] > 0, independentCount: counts[skill], nextNeed }
  }
  return result
}

/**
 * 영수증 하나가 「스스로」 근거로 세어지는지(계단과 같은 기준). 세지 않으면 null, 세면 맞았는지.
 * 말하기·쓰기는 확인된 산출만 세고(맞음으로), 듣기·읽기는 정답이 있는 첫 응답만 센다.
 */
function independentHit(receipt: GrowthReceipt, skill: Skill, confirmedSet: ReadonlySet<string>): boolean | null {
  if (receipt.preShuffle) return null // 「섞기 전」 첫 응답은 스스로 근거가 아니다(pre-shuffle.ts)
  if (!countsAsIndependent({ independent: receipt.independent, unseen: receipt.unseen })) return null
  if (skill === 'speak' || skill === 'write') {
    // 말하기 확인 두 길(§7.3): 1) 기기 인식기가 첫 시도에 알아들음(heard) 2) 보호자 「들었어요」.
    const confirmedHere = receiptConfirmKeys(receipt).some(key => confirmedSet.has(key))
    const ok = skill === 'speak' ? receipt.heard === true || confirmedHere : receipt.correct === true || confirmedHere
    return ok ? true : null
  }
  return receipt.correct === null ? null : receipt.correct
}

/**
 * 이번 달(한국 시간 달력 달, now 기준) 기능마다 「스스로」 근거가 하나라도 있었던 날의 수 — 보호자 성장 단계 표의
 * 「지금까지 한 것」. 계단과 같은 기준·같은 확인으로 세고, 남은 수나 목표는 만들지 않는다.
 */
export function independentMonthDays(receipts: readonly GrowthReceipt[], confirmed: OutputConfirmations | undefined, now: Date): Record<Skill, number> {
  const confirmedSet = new Set(confirmed ?? [])
  const month = new Date(now.getTime() + 9 * 3600000).toISOString().slice(0, 7)
  const days = Object.fromEntries(SKILLS.map(skill => [skill, new Set<number>()])) as Record<Skill, Set<number>>
  for (const receipt of receipts) {
    if (receipt.at.getTime() > now.getTime()) continue
    if (new Date(receipt.at.getTime() + 9 * 3600000).toISOString().slice(0, 7) !== month) continue
    const skill = mottoSkillOf(receipt.kind)
    const stair = receipt.stair
    if (!skill || !Number.isInteger(stair) || stair! < 1 || stair! > 6) continue
    if (independentHit(receipt, skill, confirmedSet) === null) continue
    days[skill].add(seoulDay(receipt.at))
  }
  return Object.fromEntries(SKILLS.map(skill => [skill, days[skill].size])) as Record<Skill, number>
}

/** 지난 7일(now 기준) 동안 늘어난 「스스로」 수 — 지금 수에서 7일 전까지의 기록만으로 센 수를 뺀다(같은 기준·같은 확인). */
export function independentWeekGain(receipts: readonly GrowthReceipt[], confirmed: OutputConfirmations | undefined, now: Date): Record<Skill, number> {
  const cut = now.getTime() - 7 * 24 * 60 * 60 * 1000
  const nowStairs = independentStair(receipts, confirmed)
  const before = independentStair(receipts.filter(receipt => receipt.at.getTime() <= cut), confirmed)
  return Object.fromEntries(SKILLS.map(skill => [skill, Math.max(0, nowStairs[skill].independentCount - before[skill].independentCount)])) as Record<Skill, number>
}

// apps/web/src/app/kids/_data/start-finder.ts
// 시작 섬 찾기(M7 17 · 개발에 넣음) — 순수 판정. DB·시계를 읽지 않는다.
// 보호자가 「조금 아는 아이」를 고르면 3분 안의 짧은 찾기를 한다: 섬 1→4 차례로 섬마다 「듣고 고르기」 한 칸, 「읽고 고르기」 한 칸.
// 문항은 그 섬 코스에 이미 있는 낱말·그림만 쓴다(유닛 퀴즈 문항은 쓰지 않는다 — 미리 보면 유닛 퀴즈 첫 시도가 오염된다).
// 두 번 놓치면 멈춘다. 결과는 시작 섬 하나(1~4, 그 섬 첫 레벨). 아이에게 점수·통과·실패를 보이지 않는다.
import type { KidsActivity, KidsCourse, KidsUnit, KidsWord } from '@/components/kids/contracts'
import type { PlayIsland } from './bundles'
import type { QuizAnswer } from './curriculum'

/** 찾기가 정할 수 있는 가장 높은 시작 섬. */
export const START_FINDER_MAX_ISLAND = 4
/** 이만큼 놓치면 멈춘다. */
export const START_FINDER_MISS_LIMIT = 2
/** 한 문항의 보기 수(정답 포함). */
export const START_FINDER_CHOICES = 3

export type StartFinderKind = 'listen' | 'read'
/** 서버 문항(정답 포함). */
export interface StartFinderItem { id: string; island: number; kind: StartFinderKind; target: KidsWord; choices: KidsWord[] }
/** 아이 화면에 보내는 문항 — listen 은 소리만, read 는 글만 준다(정답 칸 없음). */
export interface PublicStartFinderItem { id: string; kind: StartFinderKind; promptAudio: string; text?: string; choices: KidsWord[] }
export interface StartFinderCatalog { islands: readonly Pick<PlayIsland, 'levels'>[]; units: readonly Pick<KidsUnit, 'id' | 'courseIds'>[]; courses: readonly Pick<KidsCourse, 'id' | 'activities'>[] }

/** 문자열 → 32비트 씨앗(FNV-1a). */
export function seedOf(text: string): number {
  let hash = 0x811c9dc5
  for (let index = 0; index < text.length; index++) { hash ^= text.charCodeAt(index); hash = Math.imul(hash, 0x01000193) >>> 0 }
  return hash >>> 0
}
/** 씨앗으로 정해지는 섞기(mulberry32 + Fisher–Yates) — 서버가 같은 문항을 다시 만들 수 있다. 원본은 바꾸지 않는다. */
export function seededShuffle<T>(items: readonly T[], seed: number): T[] {
  let state = seed >>> 0
  const next = () => { state = (state + 0x6d2b79f5) >>> 0; let t = state; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
  const out = [...items]
  for (let index = out.length - 1; index > 0; index--) { const swap = Math.floor(next() * (index + 1)); [out[index], out[swap]] = [out[swap], out[index]] }
  return out
}

/** 섬 하나(0부터 index)의 코스들, 코스 차례대로. */
export function islandCourses(catalog: StartFinderCatalog, islandIndex: number): Pick<KidsCourse, 'id' | 'activities'>[] {
  const unitIds = catalog.islands[islandIndex]?.levels.flatMap(level => level.unitIds) ?? []
  const courseIds = unitIds.flatMap(id => catalog.units.find(unit => unit.id === id)?.courseIds ?? [])
  return courseIds.flatMap(id => { const course = catalog.courses.find(row => row.id === id); return course ? [course] : [] })
}

type PickSource = { target: KidsWord; choices: KidsWord[] }
const PICK_KINDS = new Set<KidsActivity['kind']>(['listen', 'listen-find', 'word-find', 'read-pick'])
/** 낱말 그림 고르기 활동(정답 낱말 + 그림 보기)만. 소리가 있고 보기가 둘 이상인 것. */
function pickSource(activity: KidsActivity): PickSource | null {
  if (!PICK_KINDS.has(activity.kind) || !('target' in activity) || !('choices' in activity)) return null
  const target = activity.target as KidsWord, choices = (activity.choices as unknown[]).filter((word): word is KidsWord => !!word && typeof word === 'object' && typeof (word as KidsWord).word === 'string')
  if (!target?.audio || !target.word) return null
  const others = choices.filter(word => word.word !== target.word && !!word.audio)
  return others.length >= START_FINDER_CHOICES - 1 ? { target, choices: others } : null
}

/**
 * 찾기 문항 — 섬 1→min(4, 꾸러미 섬 수) 차례, 섬마다 듣고 고르기 → 읽고 고르기. 섬에 쓸 활동이 없으면 그 섬은 건너뛴다.
 * 고르는 활동·보기 자리는 씨앗(아이 id · 꾸러미 개정)으로 정한다 — 서버가 채점할 때 같은 문항을 다시 만든다.
 * 듣기 문항은 「듣고 고르기(listen)」 활동을, 읽기 문항은 「읽고 고르기(read-pick)」 활동을 먼저 쓰고 없으면 같은 섬의 다른 그림 고르기 활동으로 채운다.
 */
export function buildStartFinder(catalog: StartFinderCatalog, seed: string): StartFinderItem[] {
  const items: StartFinderItem[] = []
  const islands = Math.min(START_FINDER_MAX_ISLAND, catalog.islands.length)
  for (let index = 0; index < islands; index++) {
    const island = index + 1
    const sources = islandCourses(catalog, index).flatMap(course => course.activities.flatMap(activity => { const source = pickSource(activity); return source ? [{ courseId: course.id, activity, source }] : [] }))
    if (!sources.length) continue
    const ordered = seededShuffle(sources, seedOf(`${seed}:island:${island}`))
    const listen = ordered.find(row => row.activity.kind === 'listen') ?? ordered[0]
    const read = ordered.find(row => row.activity.kind === 'read-pick' && row.source.target.word !== listen.source.target.word) ?? ordered.find(row => row.source.target.word !== listen.source.target.word)
    for (const [kind, row] of [['listen', listen], ['read', read]] as const) {
      if (!row) continue
      const id = `${island}:${kind}:${row.courseId}:${row.activity.id}`
      const distractors = seededShuffle(row.source.choices, seedOf(`${seed}:${id}:pick`)).slice(0, START_FINDER_CHOICES - 1)
      items.push({ id, island, kind, target: row.source.target, choices: seededShuffle([row.source.target, ...distractors], seedOf(`${seed}:${id}:order`)) })
    }
  }
  return items
}

export function publicStartFinderItem(item: StartFinderItem): PublicStartFinderItem {
  return item.kind === 'listen' ? { id: item.id, kind: 'listen', promptAudio: item.target.audio, choices: item.choices } : { id: item.id, kind: 'read', promptAudio: '', text: item.target.word, choices: item.choices }
}

/**
 * 지금까지의 응답(문항 차례의 앞부분)으로 멈출 때인가 — 두 번 놓쳤거나 문항이 끝났다. 정답은 서버에만 있으므로 화면은 응답마다 이것을 서버에 묻는다.
 * 돌려주는 것은 멈춤 여부뿐이다(맞음·틀림·놓친 수를 화면에 주지 않는다). 형식이 틀리면 던진다.
 */
export function startFinderProgress(items: readonly StartFinderItem[], input: unknown): { stop: boolean } {
  if (!Array.isArray(input) || input.length > items.length) throw new Error('Invalid start finder responses')
  let misses = 0
  input.forEach((raw, index) => {
    const item = items[index], answer = raw as Partial<QuizAnswer> | null
    if (misses >= START_FINDER_MISS_LIMIT || !answer || answer.questionId !== item.id || typeof answer.choiceWord !== 'string' || !item.choices.some(word => word.word === answer.choiceWord)) throw new Error('Invalid start finder responses')
    if (answer.choiceWord !== item.target.word) misses++
  })
  return { stop: misses >= START_FINDER_MISS_LIMIT || input.length >= items.length }
}

/**
 * 서버 채점 — 응답은 문항 차례 그대로의 앞부분이어야 하고, 두 번째 놓침에서 끝나거나 문항을 다 마쳐야 한다. 형식이 틀리면 던진다.
 * 시작 섬 = 두 번째로 놓친 문항의 섬. 두 번 놓치지 않고 마쳤으면 찾기의 마지막 섬. 문항이 없으면 1.
 */
export function gradeStartFinder(items: readonly StartFinderItem[], input: unknown): { answers: QuizAnswer[]; island: number } {
  if (!Array.isArray(input) || input.length > items.length) throw new Error('Invalid start finder responses')
  let misses = 0, stopIsland: number | null = null
  const answers: QuizAnswer[] = []
  input.forEach((raw, index) => {
    const item = items[index], answer = raw as Partial<QuizAnswer> | null
    if (stopIsland !== null || !answer || answer.questionId !== item.id || typeof answer.choiceWord !== 'string' || !item.choices.some(word => word.word === answer.choiceWord)) throw new Error('Invalid start finder responses')
    answers.push({ questionId: item.id, choiceWord: answer.choiceWord })
    if (answer.choiceWord !== item.target.word && ++misses >= START_FINDER_MISS_LIMIT) stopIsland = item.island
  })
  if (stopIsland === null && answers.length !== items.length) throw new Error('Invalid start finder responses')
  return { answers, island: stopIsland ?? items.at(-1)?.island ?? 1 }
}

/** 꾸러미 밖 결과를 조용히 섬 1로 떨어뜨리지 않는다 — 꾸러미에 있는 가장 높은 섬(최대 4)으로 맞춘다. */
export function clampStartIsland(island: number, bundleIslands: number): number {
  const top = Math.max(1, Math.min(START_FINDER_MAX_ISLAND, Math.floor(bundleIslands) || 1))
  return Math.max(1, Math.min(top, Number.isInteger(island) ? island : 1))
}

/** 보호자 낮추기: 지금 시작 섬보다 낮은 섬만(올리기는 이 길에 없다). */
export function lowerStartIslands(current: number): number[] {
  return Array.from({ length: Math.max(0, Math.floor(current) - 1) }, (_, index) => index + 1)
}
export function validLowerStart(current: number, target: number): boolean {
  return Number.isInteger(target) && target >= 1 && target < current
}

/**
 * 건너뛴 섬(1 ~ start-1)의 코스 낱말, 코스 차례대로 · 중복 없이 · 소리가 있는 것만. 다시 만나기 씨앗이다 — 배운 낱말·아는 낱말로 세지 않는다.
 */
export function skippedIslandWords(catalog: StartFinderCatalog, startIsland: number, wordsOf: (activity: KidsActivity) => KidsWord[]): KidsWord[] {
  const out = new Map<string, KidsWord>()
  for (let index = 0; index < Math.min(startIsland - 1, catalog.islands.length); index++)
    for (const course of islandCourses(catalog, index)) for (const activity of course.activities) for (const word of wordsOf(activity))
      if (word?.word && word.audio && !out.has(word.word.toLowerCase())) out.set(word.word.toLowerCase(), word)
  return [...out.values()]
}

/**
 * 씨앗 낱말 → 「만난 때」. 시작을 정한 시각에서 1ms 씩 늘려 코스 차례를 지킨다(다시 만나기가 먼저 만난 순으로 고른다).
 * 기억 증거(정답·오답)가 아니다 — metReviewDue 가 「아직 증거 없음 · 오늘 전에 만남」일 때 첫 다시 만나기로 올린다.
 */
export function placementSeedMetAt(words: readonly KidsWord[], placedAt: Date): Map<string, Date> {
  return new Map(words.map((word, index) => [word.word.toLowerCase(), new Date(placedAt.getTime() + index)]))
}

/**
 * 개발에 넣음 · 운영 여부는 사용자 결정(M7 17). PLAY_START_FINDER='1' 이면 켜고 '0' 이면 끈다.
 * 값이 없으면 운영 배포(VERCEL_ENV · NEXT_PUBLIC_VERCEL_ENV = production)에서만 끈다 — 운영은 지금처럼 옛 배치 다섯 문항.
 */
export function playStartFinderEnabled(env: Record<string, string | undefined> = process.env): boolean {
  if (env.PLAY_START_FINDER === '1') return true
  if (env.PLAY_START_FINDER === '0') return false
  return env.VERCEL_ENV !== 'production' && env.NEXT_PUBLIC_VERCEL_ENV !== 'production'
}


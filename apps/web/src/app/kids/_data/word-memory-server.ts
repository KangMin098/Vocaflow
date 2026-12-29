// apps/web/src/app/kids/_data/word-memory-server.ts
import { guideMomentsStore } from './guide-moments-store'
import { guideGrowthReceipts, guideMetReview, guideMetReviewBooks, guideMetWords, type GuideMomentsRow } from '@/lib/play-content/guide-moments'
import 'server-only'
import type { SupabaseClient } from '@supabase/supabase-js'
import type { KidsActivity, KidsWord } from '@/components/kids/contracts'
import { activityWords, expectedActivityResponse } from '@/components/kids/contracts'
import { guardianClient, ownedChild } from './profiles'
import type { MetScene } from './guide-server'
import { loadKidsCourse } from './load-course'
import { confirmationKey } from '@/lib/play-content/output-confirmations'
import { createSupabaseBookReads, createSupabaseOutputConfirmations } from './play-motto-db'
import { passedMilestones, readingTotals, readShelfIds } from '@/lib/play-content/reading-amount'
import { createAdminClient } from '@/lib/supabase/admin'
import { kstDayStartOf, metReviewDue, sceneReviewDue, newWordsToday, REVIEW_DAILY_MIN, receiptEvidence, reviewChoiceCount, reviewWords, wordMemory, type WordEvidence } from './word-memory'
import { isPreShuffle } from '@/lib/play-content/pre-shuffle'
import { choiceShuffleSince } from './shuffle-since-server'
import { loadPlacementSeed, type PlacementSeed } from './start-finder-server'
import { seededReview } from './start-finder-server'
import { computeGrowth, independentMonthDays, independentStair, independentWeekGain, knownWordList, learnedWordList, SKILL_OF, SKILLS, type GrowthReceipt, type PlayGrowth, type Skill } from '@/lib/play-content/growth'

type ReceiptResponse = { kind?: unknown; correct?: unknown; assisted?: unknown; firstResponse?: unknown }
type ReceiptRow = { course_id: string; revision: string; activity_id: string; response: ReceiptResponse | null; created_at: string }
type GrowthRow = { course_id?: string; revision?: string;  response: { kind?: unknown; correct?: unknown; assisted?: unknown; activityId?: unknown; independent?: unknown; unseen?: unknown; stair?: unknown; heard?: unknown } | null; created_at: string }
export type ReviewRow = { word: string; correct: boolean; created_at: string; choice?: string }
/** 장면으로 다시 만나기 응답의 choice(낱말 자리에 남긴다 — 그림 낱말 증거와 섞지 않는다). */
export const SCENE_CHOICE = { yes: 'scene-yes', no: 'scene-no' } as const
export type PlayReviewWeekItem = { word: string; ko: string; correct: boolean; at: string }
export type PlayReviewState = { due: KidsWord[]; pool: KidsWord[]; week: PlayReviewWeekItem[]; choices?: Record<string, 2 | 3 | 4>; scenes?: MetScene[] }

/** 한 번에 읽는 기록 수 — Supabase(PostgREST) 기본 max-rows 와 같게 둔다(더 크게 요청해도 잘려 오므로 짧은 쪽을 끝으로 오해하지 않는다). */
export const RECEIPT_PAGE = 1000
/** 한 아이 기록을 읽는 상한. 넘으면 가장 오래된 기록을 버리고 가장 최근 기록을 남긴다(최근 기억·이번 주가 비지 않게). */
export const RECEIPT_CEILING = 20000

type PageResult<T> = PromiseLike<{ data: T[] | null; error: unknown }>

/**
 * 최근 → 오래된 순 쿼리를 쪽(range)으로 끝까지 읽는다. 돌려줄 때는 오래된 → 최근 순이다.
 * 짧은 쪽(요청보다 적게 온 쪽)이 끝이다. 상한을 넘으면 최근 ceiling 개만 남기고 truncated 를 알린다
 * (상한과 정확히 같은 수는 잘린 것이 아니다 — 한 줄 더 요청해 구분한다). 오류는 던진다(호출 쪽이 기존처럼 숨기거나 null).
 */
export async function readNewestRows<T>(page: (from: number, to: number) => PageResult<T>, ceiling = RECEIPT_CEILING, size = RECEIPT_PAGE): Promise<{ rows: T[]; truncated: boolean }> {
  const newest: T[] = []
  for (;;) {
    const want = Math.min(size, ceiling + 1 - newest.length)
    const { data, error } = await page(newest.length, newest.length + want - 1)
    if (error) throw new Error('receipts unavailable')
    const got = data ?? []
    newest.push(...got)
    if (newest.length > ceiling) return { rows: newest.slice(0, ceiling).reverse(), truncated: true }
    if (got.length < want) return { rows: newest.reverse(), truncated: false }
  }
}

/** 지난 7일의 다시 만나기 첫 응답(최근 순). 아이가 만난 낱말만, 저장된 판정 그대로. */
export function reviewWeek(rows: ReviewRow[], words: Map<string, KidsWord>, now: Date): PlayReviewWeekItem[] {
  const from = now.getTime() - 7 * 86400000
  return rows.filter(row => words.has(row.word) && new Date(row.created_at).getTime() >= from && new Date(row.created_at).getTime() <= now.getTime())
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
    .map(row => ({ word: row.word, ko: words.get(row.word)!.ko, correct: row.correct, at: row.created_at }))
}

/** 코스 첫 응답 + 다시 만나기 응답 → 낱말 증거와 이 아이가 만난 낱말 그림 모음. 기록은 쪽으로 끝까지 읽는다(최근 기록이 잘리지 않게). */
/**
 * missing: 코스·판을 못 읽었거나 활동을 찾지 못해(최신 판으로도 살리지 못해) 증거에 넣지 못한 영수증 수(다시 만나기 영수증 포함).
 * 0 이 아니면 낱말 수가 실제보다 작게 계산됐을 수 있다 — 나무가 degraded 로 알린다.
 */
/**
 * seed: 시작 정하기로 건너뛴 섬 낱말(start-finder-server) — 그 낱말의 다시 만나기 응답은 코스 영수증이 없어도 증거로 받는다.
 * 만난 낱말(words)에는 넣지 않는다(배운 낱말로 세지 않는다). 코스로 못 맞춘 다시 만나기 응답이 있을 때만 읽는다.
 */
export async function readPlayWordEvidence(db: SupabaseClient, guardianId: string, childId: string): Promise<{ evidence: WordEvidence[]; sceneEvidence: WordEvidence[]; words: Map<string, KidsWord>; reviews: ReviewRow[]; missing: number; seed: PlacementSeed | null }> {
  const [{ rows }, { rows: reviewRows }] = await Promise.all([
    // 같은 시각의 기록도 쪽 경계에서 빠지거나 겹치지 않게 기본 키로 순서를 고정한다
    readNewestRows<ReceiptRow>((from, to) => db.from('play_activity_receipts').select('course_id,revision,activity_id,response,created_at').eq('child_id', childId).eq('guardian_id', guardianId)
      .order('created_at', { ascending: false }).order('course_id', { ascending: false }).order('revision', { ascending: false }).order('activity_id', { ascending: false }).range(from, to)),
    readNewestRows<ReviewRow>((from, to) => db.from('play_review_receipts').select('word,correct,created_at,choice').eq('child_id', childId).eq('guardian_id', guardianId)
      .order('created_at', { ascending: false }).order('id', { ascending: false }).range(from, to)),
  ]).catch(() => { throw new Error('word evidence unavailable') })
  // 코스 하나를 못 읽어도(던짐·null) 그 코스만 건너뛴다 — 나머지 기록으로 계산한다.
  const courses = new Map<string, KidsCourse | null>()
  for (const key of new Set(rows.map(row => `${row.course_id}\u0000${row.revision}`))) {
    const [id, revision] = key.split('\u0000')
    courses.set(key, await safeCourse(id, revision, childId))
  }
  const latest = new Map<string, KidsCourse | null>()
  const shuffleSince = choiceShuffleSince()
  const evidence: WordEvidence[] = []
  const words = new Map<string, KidsWord>()
  let missing = 0
  for (const row of rows) {
    if (!row.response) continue
    let activity: KidsActivity | null = courses.get(`${row.course_id}\u0000${row.revision}`)?.activities.find(item => item.id === row.activity_id) ?? null
    if (!activity) {
      // 그 판을 못 읽었거나(정적 카탈로그에서 빠진 옛 판·사전 확인 실패) 활동이 없다 → 같은 코스의 최신 판에서 같은 활동을 찾아 살린다.
      if (!latest.has(row.course_id)) latest.set(row.course_id, await safeCourse(row.course_id, undefined, childId))
      activity = rescuedActivity(latest.get(row.course_id)?.activities.find(item => item.id === row.activity_id), row.response)
    }
    if (!activity) { missing++; continue }
    for (const word of activityWords(activity)) if (!words.has(word.word)) words.set(word.word, word)
    evidence.push(...receiptEvidence(activity, row.response, new Date(row.created_at), shuffleSince))
  }
  const sceneEvidence: WordEvidence[] = []
  const unmatched = reviewRows.filter(row => row.choice !== SCENE_CHOICE.yes && row.choice !== SCENE_CHOICE.no && !words.has(row.word))
  const seed = unmatched.length ? await loadPlacementSeed(db, guardianId, childId) : null
  for (const row of reviewRows) {
    if (row.choice === SCENE_CHOICE.yes || row.choice === SCENE_CHOICE.no) { sceneEvidence.push({ word: row.word, correct: row.correct, at: new Date(row.created_at) }); continue }
    if (words.has(row.word) || seed?.words.has(row.word.toLowerCase())) evidence.push({ word: row.word, correct: row.correct, at: new Date(row.created_at) })
    else missing++ // 받을 때는 만난 낱말이었다 — 지금 그 낱말의 코스를 못 읽어 빠진 증거다
  }
  return { evidence, sceneEvidence, words, reviews: reviewRows.filter(row => !row.choice?.startsWith('scene-')), missing, seed }
}

type KidsCourse = NonNullable<Awaited<ReturnType<typeof loadKidsCourse>>['course']>
async function safeCourse(id: string, revision?: string, childId?: string): Promise<KidsCourse | null> {
  try { return (await loadKidsCourse(id, revision, childId)).course } catch { return null }
}

/**
 * 옛 판의 영수증을 최신 판의 같은 활동(activity_id)으로 계산해도 되는지.
 * 판이 바뀌면 같은 id 라도 틀(kind)·정답 낱말(target)이 달라질 수 있다. 그래서 다음을 모두 만족할 때만 쓴다:
 * - 저장된 틀(response.kind)이 최신 활동의 틀과 같다.
 * - 저장된 첫 응답(firstResponse)을 최신 활동으로 다시 채점한 결과가 저장된 정답 여부(correct)와 같다
 *   → 맞힌 영수증은 아이가 고른 것이 최신 판의 정답과 같다는 뜻이라 같은 낱말의 증거다.
 * 판단할 수 없는 영수증(노출·도움·첫 응답 없음)은 살리지 않는다 — 만난 낱말 목록도 추측으로 늘리지 않는다.
 * 한계: 틀린 영수증은 옛 정답이 최신 판과 달라도 다시 채점이 「틀림」으로 같을 수 있다(그 낱말 기억을 조금 낮추는 쪽 — 보상을 부풀리지 않는다).
 */
export function rescuedActivity(activity: KidsActivity | undefined, response: ReceiptResponse): KidsActivity | null {
  if (!activity || response.kind !== activity.kind || typeof response.correct !== 'boolean' || response.assisted !== false) return null
  const first = response.firstResponse
  if (!Array.isArray(first) || first.some(value => typeof value !== 'string')) return null
  const expected = expectedActivityResponse(activity)
  if (!expected) return null
  const regraded = expected.length === first.length && expected.every((value, index) => value === first[index])
  return regraded === response.correct ? activity : null
}

/** 장면으로 다시 만날 낱말의 하루 수 */
export const SCENE_REVIEW_DAILY = 2

/** 서버 전용: 오늘 장면으로 다시 만날 낱말 → 처음 만난 책. 화면과 응답 판정이 같은 계산을 쓴다. */
/** room: 화면은 하루 SCENE_REVIEW_DAILY, 응답 판정은 넉넉히(앞 낱말 응답으로 순서가 바뀌어도 보인 낱말이 밀려나 거절되지 않게). */
export function sceneDueBooks(guideRows: readonly GuideMomentsRow[], sceneEvidence: readonly WordEvidence[], words: ReadonlyMap<string, KidsWord>, now: Date, room = SCENE_REVIEW_DAILY): Map<string, string> {
  const books = guideMetReviewBooks(guideRows)
  return new Map(sceneReviewDue(guideMetReview(guideRows), sceneEvidence, new Set(words.keys()), now, room).flatMap(word => books.has(word) ? [[word, books.get(word)!] as const] : []))
}

async function sceneItems(childId: string, guideRows: readonly GuideMomentsRow[], sceneEvidence: readonly WordEvidence[], words: ReadonlyMap<string, KidsWord>, now: Date): Promise<MetScene[]> {
  const { loadMetScenes } = await import('./guide-server')
  return (await loadMetScenes(childId, sceneDueBooks(guideRows, sceneEvidence, words, now))).map(item => ({ word: item.word, bookId: item.bookId, sound: item.sound, images: item.images }))
}

/**
 * 오늘 다시 만날 낱말(보호자 RLS 읽기, 읽기 전용). 고를 그림이 3개 이상 모일 때만 보인다.
 * 실패하면 다시 만나기를 숨긴다.
 */
export async function loadPlayReview(childId: string, now: Date, limit?: number): Promise<PlayReviewState> {
  try {
    const { db, guardianId } = await guardianClient()
    await ownedChild(db, guardianId, childId)
    const { evidence, sceneEvidence, words, reviews } = await readPlayWordEvidence(db, guardianId, childId)
    const week = reviewWeek(reviews, words, now)
    const guideRows = await guideMomentsStore(db, guardianId).list(childId).catch(() => [] as GuideMomentsRow[])
    const scenes = await sceneItems(childId, guideRows, sceneEvidence, words, now).catch(() => [] as MetScene[])
    // 건너뛴 섬 낱말(M7 17)은 보기 그림 모음(pool)과 다시 만나기 대상에만 더한다 — 만난 낱말(words) · 배운 낱말에는 넣지 않는다.
    const placement = await loadPlacementSeed(db, guardianId, childId)
    const reachable = new Map<string, KidsWord>([...placement.words.values()].map(word => [word.word, word]))
    for (const [key, word] of words) reachable.set(key, word)
    if (reachable.size < 3) return { due: [], pool: [], week, scenes }
    const memories = reviewWords(evidence, now, limit).filter(memory => reachable.has(memory.word))
    const due = memories.map(memory => reachable.get(memory.word)!)
    const choices: Record<string, 2 | 3 | 4> = Object.fromEntries(memories.map(memory => [memory.word, reviewChoiceCount(memory)]))
    // 미리 만난 낱말(3권 이상) — 하루 묶음에 남은 자리만큼 첫 다시 만나기로 올린다(보기 2개, 성공 경험).
    const room = (limit ?? REVIEW_DAILY_MIN) - due.length
    if (room > 0) for (const word of metReviewDue(guideMetReview(guideRows), evidence, new Set(words.keys()), now, room)) { due.push(words.get(word)!); choices[word] = 2 }
    // 시작 정하기로 건너뛴 섬 낱말(M7 17) — 남은 자리만큼 첫 다시 만나기로 올린다(보기 2개). 코스 차례대로, 시작을 정한 날 다음부터.
    for (const word of seededReview(placement, evidence, words, now, (limit ?? REVIEW_DAILY_MIN) - due.length)) { due.push(word); choices[word.word] = 2 }
    return { due, pool: [...reachable.values()], week, choices, scenes }
  } catch {
    return { due: [], pool: [], week: [] }
  }
}

/** 상한에 닿았을 때만: 기능별 전체 기록 수를 DB 에서 센다(행은 읽지 않는다). 세지 못한 기능은 빠진다 — 읽은 기록 수 아래로 내리지 않는다. */
async function skillTotals(db: SupabaseClient, guardianId: string, childId: string): Promise<Partial<Record<Skill, number>>> {
  const counted = await Promise.all(SKILLS.map(async skill => {
    const kinds = Object.keys(SKILL_OF).filter(kind => SKILL_OF[kind] === skill)
    const { count, error } = await db.from('play_activity_receipts').select('activity_id', { count: 'exact', head: true }).eq('child_id', childId).eq('guardian_id', guardianId).in('response->>kind', kinds)
    return [skill, error || typeof count !== 'number' ? null : count] as const
  }))
  return Object.fromEntries(counted.filter(([, count]) => count !== null))
}

/**
 * 나의 영어 나무(듣기·말하기·읽기·쓰기 성장) — 이 아이의 실제 기록으로만 계산한다(보호자 RLS 읽기 전용).
 * 실패하면 나무를 숨긴다(없는 성장을 0 으로 그리지 않는다).
 * 기록은 쪽으로 끝까지 읽는다. 상한을 넘는 아이는 최근 기록으로 이번 주·4주 추이를 세고, 기능별 누적 수는 DB 의 전체 수로 채워 이미 자란 만큼이 줄지 않게 한다.
 */
export async function loadPlayGrowth(childId: string, now: Date): Promise<PlayGrowth | null> {
  try {
    const { db, guardianId } = await guardianClient()
    await ownedChild(db, guardianId, childId)
    return await readPlayGrowth(db, guardianId, childId, now)
  } catch { return null }
}

/**
 * 성장 허브 한 번에: 나무(growth)와 다시 떠올리기 정답 누계(recallCorrect)를 같은 보호자 소유 확인 한 번으로 함께 읽는다.
 * 둘은 서로 실패를 옮기지 않는다 — 나무를 못 읽어도 누계는, 누계를 못 세도 나무는 그대로 온다. 소유 확인이 실패하면 둘 다 null.
 */
export async function loadPlayGrowthHub(childId: string, now: Date): Promise<{ growth: PlayGrowth | null; recallCorrect: number | null }> {
  try {
    const { db, guardianId } = await guardianClient()
    await ownedChild(db, guardianId, childId)
    const [growth, recallCorrect] = await Promise.all([
      readPlayGrowth(db, guardianId, childId, now).catch(() => null),
      countRecallCorrect(db, guardianId, childId),
    ])
    return { growth, recallCorrect }
  } catch { return { growth: null, recallCorrect: null } }
}

/**
 * 다시 떠올리기·다시 만나기 첫 응답 중 서버가 「맞음」으로 판정한 기록 수(play_review_receipts.correct = true, 행은 읽지 않는다).
 * 세지 못하면(오류·수 없음) null — 0 으로 삼키지 않는다(그 배지 묶음을 그리지 않는다).
 */
export async function countRecallCorrect(db: SupabaseClient, guardianId: string, childId: string): Promise<number | null> {
  try {
    const { count, error } = await db.from('play_review_receipts').select('id', { count: 'exact', head: true }).eq('child_id', childId).eq('guardian_id', guardianId).eq('correct', true).not('choice', 'like', 'scene-%')
    return error || typeof count !== 'number' || !Number.isFinite(count) || count < 0 ? null : count
  } catch { return null }
}

/**
 * 나무 Read 가지의 책장 한 줄과 지나온 낱말 이정표(§3.4). 읽은 책 표지·제목은 공개 도서 자료(library_books)에서 id 로만 읽는다.
 * 못 읽으면 null — 책장을 그리지 않는다(없는 기록을 0 으로 그리지 않는다). 계단·보상 계산에는 쓰지 않는다.
 */
async function readReadingShelf(db: SupabaseClient, guardianId: string, childId: string): Promise<NonNullable<PlayGrowth['readingShelf']> | null> {
  try {
    const reads = await createSupabaseBookReads(db, guardianId).list(childId)
    const ids = readShelfIds(reads)
    const milestones = passedMilestones(readingTotals(reads).words)
    if (!ids.length) return { books: [], milestones }
    const admin = createAdminClient() as unknown as SupabaseClient
    const { data, error } = await admin.from('library_books').select('id,title,cover_image_url').in('id', ids)
    if (error || !Array.isArray(data)) return { books: [], milestones }
    const byId = new Map((data as { id: string; title: string | null; cover_image_url: string | null }[]).map(row => [row.id, row]))
    const books = ids.flatMap(id => { const row = byId.get(id); return row?.title ? [{ id, title: row.title, cover: row.cover_image_url || null }] : [] })
    return { books, milestones }
  } catch { return null }
}

/** 소유 확인을 마친 뒤의 나무 계산. 실패는 던진다(부르는 쪽이 null 로 숨긴다). */
async function readPlayGrowth(db: SupabaseClient, guardianId: string, childId: string, now: Date): Promise<PlayGrowth> {
  const shelfRequest = readReadingShelf(db, guardianId, childId)
  const [{ evidence, missing }, receipts, confirmedActivityIds, guideReceipts, metWords, metToday] = await Promise.all([
    readPlayWordEvidence(db, guardianId, childId),
    readNewestRows<GrowthRow>((from, to) => db.from('play_activity_receipts').select('course_id,revision,response,created_at').eq('child_id', childId).eq('guardian_id', guardianId)
      .order('created_at', { ascending: false }).order('course_id', { ascending: false }).order('revision', { ascending: false }).order('activity_id', { ascending: false }).range(from, to)),
    // 보호자 「들었어요」로 확인된 활동 — 못 읽으면 확인 없음(말하기 계단은 오르지 않을 뿐, 나무는 그대로).
    createSupabaseOutputConfirmations(db, guardianId).list(childId).then(rows => [...new Set(rows.map(confirmationKey))]).catch(() => [] as string[]),
    // 이끎 책 짚기 첫 응답(A7) — 못 읽으면 더하지 않는다(나무·계단은 나머지 기록으로 그대로).
    guideMomentsStore(db, guardianId).list(childId).catch(() => []),
  ]).then(([evidenceResult, receiptRows, confirmed, guideRows]) => [evidenceResult, receiptRows, confirmed, guideGrowthReceipts(guideRows), guideMetWords(guideRows), guideMetWords(guideRows.filter(row => new Date(row.readAt).getTime() >= kstDayStartOf(now).getTime()))] as const)
  const shuffleSince = choiceShuffleSince()
  const growthReceipts: GrowthReceipt[] = receipts.rows.flatMap<GrowthReceipt>(row => typeof row.response?.kind === 'string'
    ? [{ kind: row.response.kind, correct: typeof row.response.correct === 'boolean' ? row.response.correct : null, assisted: row.response.assisted === true, at: new Date(row.created_at),
      ...(typeof row.response.activityId === 'string' ? { activityId: row.response.activityId } : {}), ...(row.course_id && row.revision ? { courseId: row.course_id, revision: row.revision } : {}), independent: row.response.independent === true, unseen: row.response.unseen === true, heard: row.response.heard === true, ...(typeof row.response.stair === 'number' ? { stair: row.response.stair } : {}),
      ...(isPreShuffle(row.response.kind, new Date(row.created_at), shuffleSince) ? { preShuffle: true } : {}) }]
    : []).concat(guideReceipts)
  const memory = [...wordMemory(evidence, now).values()]
  const growth = computeGrowth(growthReceipts, memory, now)
  // 미리 만난 낱말 가운데 아직 기억 기록이 없는 것은 「만난 낱말」에만 더한다(아는·기억한 낱말에는 넣지 않는다).
  const remembered = new Set(memory.map(item => item.word.toLowerCase()))
  growth.words.met += metWords.filter(word => !remembered.has(word)).length
  if (receipts.truncated) {
    const totals = await skillTotals(db, guardianId, childId)
    for (const skill of SKILLS) growth.skills[skill].total = Math.max(growth.skills[skill].total, totals[skill] ?? 0)
  }
  // 낱말 박물관은 기억한 낱말 이름이 있어야 실제 낱말로 진열한다 — 같은 보호자 소유 확인·같은 기록에서 같은 기준으로만 뽑는다.
  // 읽지 못한 영수증이 있으면 알린다(없으면 필드 생략) — 기기 쪽 바닥값(useGrowthFloor)이 줄어든 수를 그대로 그리지 않는다.
  // 네 모습 계단 — 말하기는 보호자 「들었어요」(play_output_confirmations)로 확인된 활동만 오른다.
  const readingShelf = await shelfRequest
  return { ...growth, ...(readingShelf ? { readingShelf } : {}), stairs: independentStair(growthReceipts, confirmedActivityIds), selfWeek: independentWeekGain(growthReceipts, confirmedActivityIds, now), selfMonthDays: independentMonthDays(growthReceipts, confirmedActivityIds, now), knownWords: knownWordList(memory), learnedWords: learnedWordList(memory), newToday: newWordsToday(evidence, metToday, now), ...(missing > 0 ? { degraded: { missing } } : {}) }
}

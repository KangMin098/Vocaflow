// apps/web/src/app/kids/_data/word-memory-server.ts
import 'server-only'
import type { SupabaseClient } from '@supabase/supabase-js'
import type { KidsWord } from '@/components/kids/contracts'
import { activityWords } from '@/components/kids/contracts'
import { guardianClient, ownedChild } from './profiles'
import { loadKidsCourse } from './load-course'
import { receiptEvidence, reviewChoiceCount, reviewWords, wordMemory, type WordEvidence } from './word-memory'
import { computeGrowth, knownWordList, learnedWordList, SKILL_OF, SKILLS, type GrowthReceipt, type PlayGrowth, type Skill } from '@/lib/play-content/growth'

type ReceiptRow = { course_id: string; revision: string; activity_id: string; response: { correct?: unknown; assisted?: unknown } | null; created_at: string }
type GrowthRow = { response: { kind?: unknown; correct?: unknown; assisted?: unknown } | null; created_at: string }
export type ReviewRow = { word: string; correct: boolean; created_at: string }
export type PlayReviewWeekItem = { word: string; ko: string; correct: boolean; at: string }
export type PlayReviewState = { due: KidsWord[]; pool: KidsWord[]; week: PlayReviewWeekItem[]; choices?: Record<string, 2 | 3 | 4> }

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
export async function readPlayWordEvidence(db: SupabaseClient, guardianId: string, childId: string): Promise<{ evidence: WordEvidence[]; words: Map<string, KidsWord>; reviews: ReviewRow[] }> {
  const [{ rows }, { rows: reviewRows }] = await Promise.all([
    // 같은 시각의 기록도 쪽 경계에서 빠지거나 겹치지 않게 기본 키로 순서를 고정한다
    readNewestRows<ReceiptRow>((from, to) => db.from('play_activity_receipts').select('course_id,revision,activity_id,response,created_at').eq('child_id', childId).eq('guardian_id', guardianId)
      .order('created_at', { ascending: false }).order('course_id', { ascending: false }).order('revision', { ascending: false }).order('activity_id', { ascending: false }).range(from, to)),
    readNewestRows<ReviewRow>((from, to) => db.from('play_review_receipts').select('word,correct,created_at').eq('child_id', childId).eq('guardian_id', guardianId)
      .order('created_at', { ascending: false }).order('id', { ascending: false }).range(from, to)),
  ]).catch(() => { throw new Error('word evidence unavailable') })
  const courses = new Map<string, Awaited<ReturnType<typeof loadKidsCourse>>['course']>()
  for (const key of new Set(rows.map(row => `${row.course_id}\u0000${row.revision}`))) {
    const [id, revision] = key.split('\u0000')
    courses.set(key, (await loadKidsCourse(id, revision)).course)
  }
  const evidence: WordEvidence[] = []
  const words = new Map<string, KidsWord>()
  for (const row of rows) {
    const activity = courses.get(`${row.course_id}\u0000${row.revision}`)?.activities.find(item => item.id === row.activity_id)
    if (!activity || !row.response) continue
    for (const word of activityWords(activity)) if (!words.has(word.word)) words.set(word.word, word)
    evidence.push(...receiptEvidence(activity, row.response, new Date(row.created_at)))
  }
  for (const row of reviewRows) if (words.has(row.word)) evidence.push({ word: row.word, correct: row.correct, at: new Date(row.created_at) })
  return { evidence, words, reviews: reviewRows }
}

/**
 * 오늘 다시 만날 낱말(보호자 RLS 읽기, 읽기 전용). 고를 그림이 3개 이상 모일 때만 보인다.
 * 실패하면 다시 만나기를 숨긴다.
 */
export async function loadPlayReview(childId: string, now: Date, limit = 2): Promise<PlayReviewState> {
  try {
    const { db, guardianId } = await guardianClient()
    await ownedChild(db, guardianId, childId)
    const { evidence, words, reviews } = await readPlayWordEvidence(db, guardianId, childId)
    const week = reviewWeek(reviews, words, now)
    if (words.size < 3) return { due: [], pool: [], week }
    const memories = reviewWords(evidence, now, limit).filter(memory => words.has(memory.word))
    const due = memories.map(memory => words.get(memory.word)!)
    const choices = Object.fromEntries(memories.map(memory => [memory.word, reviewChoiceCount(memory)]))
    return { due, pool: [...words.values()], week, choices }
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
    const [{ evidence }, receipts] = await Promise.all([
      readPlayWordEvidence(db, guardianId, childId),
      readNewestRows<GrowthRow>((from, to) => db.from('play_activity_receipts').select('response,created_at').eq('child_id', childId).eq('guardian_id', guardianId)
        .order('created_at', { ascending: false }).order('course_id', { ascending: false }).order('revision', { ascending: false }).order('activity_id', { ascending: false }).range(from, to)),
    ])
    const growthReceipts: GrowthReceipt[] = receipts.rows.flatMap(row => typeof row.response?.kind === 'string'
      ? [{ kind: row.response.kind, correct: typeof row.response.correct === 'boolean' ? row.response.correct : null, assisted: row.response.assisted === true, at: new Date(row.created_at) }]
      : [])
    const memory = [...wordMemory(evidence, now).values()]
    const growth = computeGrowth(growthReceipts, memory, now)
    if (receipts.truncated) {
      const totals = await skillTotals(db, guardianId, childId)
      for (const skill of SKILLS) growth.skills[skill].total = Math.max(growth.skills[skill].total, totals[skill] ?? 0)
    }
    // 낱말 박물관은 기억한 낱말 이름이 있어야 실제 낱말로 진열한다 — 같은 보호자 소유 확인·같은 기록에서 같은 기준으로만 뽑는다.
    return { ...growth, knownWords: knownWordList(memory), learnedWords: learnedWordList(memory) }
  } catch { return null }
}

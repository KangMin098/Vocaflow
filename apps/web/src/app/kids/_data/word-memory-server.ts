// apps/web/src/app/kids/_data/word-memory-server.ts
import 'server-only'
import type { SupabaseClient } from '@supabase/supabase-js'
import type { KidsWord } from '@/components/kids/contracts'
import { activityWords } from '@/components/kids/contracts'
import { guardianClient, ownedChild } from './profiles'
import { loadKidsCourse } from './load-course'
import { receiptEvidence, reviewChoiceCount, reviewWords, wordMemory, type WordEvidence } from './word-memory'
import { computeGrowth, knownWordList, type GrowthReceipt, type PlayGrowth } from '@/lib/play-content/growth'

type ReceiptRow = { course_id: string; revision: string; activity_id: string; response: { correct?: unknown; assisted?: unknown } | null; created_at: string }
export type ReviewRow = { word: string; correct: boolean; created_at: string }
export type PlayReviewWeekItem = { word: string; ko: string; correct: boolean; at: string }
export type PlayReviewState = { due: KidsWord[]; pool: KidsWord[]; week: PlayReviewWeekItem[]; choices?: Record<string, 2 | 3 | 4> }

/** 지난 7일의 다시 만나기 첫 응답(최근 순). 아이가 만난 낱말만, 저장된 판정 그대로. */
export function reviewWeek(rows: ReviewRow[], words: Map<string, KidsWord>, now: Date): PlayReviewWeekItem[] {
  const from = now.getTime() - 7 * 86400000
  return rows.filter(row => words.has(row.word) && new Date(row.created_at).getTime() >= from && new Date(row.created_at).getTime() <= now.getTime())
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
    .map(row => ({ word: row.word, ko: words.get(row.word)!.ko, correct: row.correct, at: row.created_at }))
}

/** 코스 첫 응답 + 다시 만나기 응답 → 낱말 증거와 이 아이가 만난 낱말 그림 모음. */
export async function readPlayWordEvidence(db: SupabaseClient, guardianId: string, childId: string): Promise<{ evidence: WordEvidence[]; words: Map<string, KidsWord>; reviews: ReviewRow[] }> {
  const [receipts, reviews] = await Promise.all([
    db.from('play_activity_receipts').select('course_id,revision,activity_id,response,created_at').eq('child_id', childId).eq('guardian_id', guardianId).order('created_at', { ascending: true }).limit(2000),
    db.from('play_review_receipts').select('word,correct,created_at').eq('child_id', childId).eq('guardian_id', guardianId).order('created_at', { ascending: true }).limit(2000),
  ])
  if (receipts.error || reviews.error) throw new Error('word evidence unavailable')
  const rows = (receipts.data ?? []) as ReceiptRow[]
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
  const reviewRows = (reviews.data ?? []) as ReviewRow[]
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

/**
 * 나의 영어 나무(듣기·말하기·읽기·쓰기 성장) — 이 아이의 실제 기록으로만 계산한다(보호자 RLS 읽기 전용).
 * 실패하면 나무를 숨긴다(없는 성장을 0 으로 그리지 않는다).
 */
export async function loadPlayGrowth(childId: string, now: Date): Promise<PlayGrowth | null> {
  try {
    const { db, guardianId } = await guardianClient()
    await ownedChild(db, guardianId, childId)
    const [{ evidence }, receipts] = await Promise.all([
      readPlayWordEvidence(db, guardianId, childId),
      db.from('play_activity_receipts').select('response,created_at').eq('child_id', childId).eq('guardian_id', guardianId).order('created_at', { ascending: false }).limit(4000),
    ])
    if (receipts.error) return null
    const rows = (receipts.data ?? []) as Array<{ response: { kind?: unknown; correct?: unknown; assisted?: unknown } | null; created_at: string }>
    const growthReceipts: GrowthReceipt[] = rows.flatMap(row => typeof row.response?.kind === 'string'
      ? [{ kind: row.response.kind, correct: typeof row.response.correct === 'boolean' ? row.response.correct : null, assisted: row.response.assisted === true, at: new Date(row.created_at) }]
      : [])
    const memory = [...wordMemory(evidence, now).values()]
    // 낱말 박물관은 기억한 낱말 이름이 있어야 실제 낱말로 진열한다 — 같은 보호자 소유 확인·같은 기록에서 같은 기준으로만 뽑는다.
    return { ...computeGrowth(growthReceipts, memory, now), knownWords: knownWordList(memory) }
  } catch { return null }
}

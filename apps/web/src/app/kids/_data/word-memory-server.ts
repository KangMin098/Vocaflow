// apps/web/src/app/kids/_data/word-memory-server.ts
import 'server-only'
import type { SupabaseClient } from '@supabase/supabase-js'
import type { KidsWord } from '@/components/kids/contracts'
import { activityWords } from '@/components/kids/contracts'
import { guardianClient, ownedChild } from './profiles'
import { loadKidsCourse } from './load-course'
import { receiptEvidence, reviewWords, type WordEvidence } from './word-memory'

type ReceiptRow = { course_id: string; revision: string; activity_id: string; response: { correct?: unknown; assisted?: unknown } | null; created_at: string }
type ReviewRow = { word: string; correct: boolean; created_at: string }
export type PlayReviewState = { due: KidsWord[]; pool: KidsWord[] }

/** 코스 첫 응답 + 다시 만나기 응답 → 낱말 증거와 이 아이가 만난 낱말 그림 모음. */
export async function readPlayWordEvidence(db: SupabaseClient, guardianId: string, childId: string): Promise<{ evidence: WordEvidence[]; words: Map<string, KidsWord> }> {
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
  for (const row of (reviews.data ?? []) as ReviewRow[]) if (words.has(row.word)) evidence.push({ word: row.word, correct: row.correct, at: new Date(row.created_at) })
  return { evidence, words }
}

/**
 * 오늘 다시 만날 낱말(보호자 RLS 읽기, 읽기 전용). 고를 그림이 3개 이상 모일 때만 보인다.
 * 실패하면 다시 만나기를 숨긴다.
 */
export async function loadPlayReview(childId: string, now: Date, limit = 2): Promise<PlayReviewState> {
  try {
    const { db, guardianId } = await guardianClient()
    await ownedChild(db, guardianId, childId)
    const { evidence, words } = await readPlayWordEvidence(db, guardianId, childId)
    if (words.size < 3) return { due: [], pool: [] }
    const due = reviewWords(evidence, now, limit).map(memory => words.get(memory.word)).filter((word): word is KidsWord => Boolean(word))
    return { due, pool: [...words.values()] }
  } catch {
    return { due: [], pool: [] }
  }
}

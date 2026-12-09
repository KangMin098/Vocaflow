// apps/web/src/app/kids/_data/word-memory-server.ts
import 'server-only'
import type { KidsWord } from '@/components/kids/contracts'
import { activityWords } from '@/components/kids/contracts'
import { guardianClient, ownedChild } from './profiles'
import { loadKidsCourse } from './load-course'
import { receiptEvidence, reviewWords, type WordEvidence } from './word-memory'

type ReceiptRow = { course_id: string; revision: string; activity_id: string; response: { correct?: unknown; assisted?: unknown } | null; created_at: string }

/**
 * 이 아이의 활동 첫 응답 기록(보호자 RLS 읽기)으로 오늘 다시 만날 낱말을 계산한다.
 * 읽기 전용 — 기억 상태를 저장하지 않는다. 실패하면 다시 만나기를 숨긴다(빈 배열).
 */
export async function loadPlayReviewWords(childId: string, now: Date, limit = 2): Promise<KidsWord[]> {
  try {
    const { db, guardianId } = await guardianClient()
    await ownedChild(db, guardianId, childId)
    const { data, error } = await db.from('play_activity_receipts').select('course_id,revision,activity_id,response,created_at').eq('child_id', childId).eq('guardian_id', guardianId).order('created_at', { ascending: true }).limit(2000)
    if (error || !data) return []
    const rows = data as ReceiptRow[]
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
    return reviewWords(evidence, now, limit).map(memory => words.get(memory.word)).filter((word): word is KidsWord => Boolean(word))
  } catch {
    return []
  }
}

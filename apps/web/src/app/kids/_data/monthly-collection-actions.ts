'use server'
// apps/web/src/app/kids/_data/monthly-collection-actions.ts
// 보호자 「한 달 모음」 읽기 — 보호자 본인 아이인지 확인한 뒤 이번 달 기록만 읽는다(쓰기 없음). 시각은 서버가 정한다.
import { guardianClient, ownedChild, UUID } from './profiles'
import { createSupabaseBookReads } from './play-motto-db'
import { loadTodayBookShelf } from './today-book-server'
import { kstMonthStart, monthlyCollection, type MonthlyCollection, type MonthlyReceiptRow } from './monthly-collection'

export async function readMonthlyCollection(childId: string): Promise<MonthlyCollection> {
  if (typeof childId !== 'string' || !UUID.test(childId)) throw new Error('잘못된 요청이에요.')
  const { db, guardianId } = await guardianClient()
  await ownedChild(db, guardianId, childId)
  const now = new Date(), since = kstMonthStart(now)
  const [bookReads, receipts, books] = await Promise.all([
    createSupabaseBookReads(db, guardianId).list(childId),
    db.from('play_activity_receipts').select('activity_id,response,created_at').eq('child_id', childId).eq('guardian_id', guardianId)
      .gte('created_at', since).order('created_at', { ascending: false }).limit(1000),
    loadTodayBookShelf(),
  ])
  if (receipts.error || !Array.isArray(receipts.data)) throw new Error('한 달 모음을 읽지 못했어요.')
  return monthlyCollection({ now, bookReads, receipts: receipts.data as MonthlyReceiptRow[], books })
}

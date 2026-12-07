// apps/web/src/app/kids/_data/rewards-server.ts
import 'server-only'
import type { SupabaseClient } from '@supabase/supabase-js'
import { kidsCurriculumContext } from './curriculum-server'
import { KIDS_COURSES } from './catalog'
import { KIDS_UNIT_QUIZZES } from './quiz-catalog'
import { kidsBookIdentity, previousKstWeek, projectKidsRewards, unavailableKidsRewards, type KidsBookReceipt, type KidsGuardianSettings, type KidsPurchaseReceipt, type KidsUsageReceipt, type KidsRewardsState, type KidsCourseStart } from './rewards'

export const REWARDS_ERROR = '별과 이용 기록을 확인하지 못했어요. 잠시 뒤 다시 열어 주세요.'
export function kidsRewardsEnabled(): boolean { return process.env.KIDS_REWARDS_ENABLED === '1' }

/** Exhaust pages rather than silently treating Supabase's row cap as a complete history. */
async function ownedRows(db: SupabaseClient, table: 'kids_book_reads' | 'kids_usage_receipts', childId: string, guardianId: string, since?: string) {
  const rows: Record<string, unknown>[] = []
  for (let offset = 0; ; offset += 1000) {
    let query = db.from(table).select('*', { count: 'exact' }).eq('child_id', childId).eq('guardian_id', guardianId)
    if (since) query = query.gte('received_at', since)
    const result = await query.order(table === 'kids_book_reads' ? 'opened_at' : 'received_at').order(table === 'kids_book_reads' ? 'read_id' : 'session_id').range(offset, offset + 999)
    if (result.error || !Array.isArray(result.data) || typeof result.count !== 'number') throw new Error(REWARDS_ERROR)
    rows.push(...result.data)
    if (result.data.length < 1000) { if (rows.length !== result.count) throw new Error(REWARDS_ERROR); return rows }
  }
}

export async function kidsRewardsContext(childId: string, now = new Date()) {
  if (!kidsRewardsEnabled()) throw new Error(REWARDS_ERROR)
  const curriculum = await kidsCurriculumContext(childId, now)
  const { db, guardianId } = curriculum
  const week = previousKstWeek(now)
  const since = new Date(Date.parse(`${week.from}T00:00:00+09:00`) - 30000).toISOString()
  const [settingsResult, purchasesResult, startsResult, bookRows, usageRows] = await Promise.all([
    db.from('kids_guardian_settings').select('*').eq('child_id', childId).eq('guardian_id', guardianId).maybeSingle(),
    db.from('kids_room_purchases').select('*', { count: 'exact' }).eq('child_id', childId).eq('guardian_id', guardianId),
    db.from('kids_course_starts').select('*', { count: 'exact' }).eq('child_id', childId).eq('guardian_id', guardianId),
    ownedRows(db, 'kids_book_reads', childId, guardianId),
    ownedRows(db, 'kids_usage_receipts', childId, guardianId, since),
  ])
  if (settingsResult.error || purchasesResult.error || startsResult.error || !Array.isArray(purchasesResult.data) || purchasesResult.count !== purchasesResult.data.length || !Array.isArray(startsResult.data) || startsResult.count !== startsResult.data.length) throw new Error(REWARDS_ERROR)
  for (const row of [...bookRows, ...usageRows, ...purchasesResult.data, ...startsResult.data, ...(settingsResult.data ? [settingsResult.data] : [])]) if (row.child_id !== childId || row.guardian_id !== guardianId) throw new Error(REWARDS_ERROR)
  const starts = startsResult.data as KidsCourseStart[]
  if (new Set(starts.map(row => row.course_id)).size !== starts.length || starts.some(row => !KIDS_COURSES.some(course => course.id === row.course_id && course.revision === row.revision) || !Number.isFinite(Date.parse(row.started_at)))) throw new Error(REWARDS_ERROR)
  const books = bookRows as unknown as KidsBookReceipt[]
  if (new Set(books.map(row => row.read_id)).size !== books.length) throw new Error(REWARDS_ERROR)
  for (const row of books) {
    const course = KIDS_COURSES.find(course => course.id === row.course_id)
    if (!course || course.revision !== row.revision || !Array.isArray(row.page_receipts)) throw new Error(REWARDS_ERROR)
    const identity = kidsBookIdentity(course)
    if (row.book_id !== identity.bookId || row.page_count !== identity.pages || row.page_receipts.length > identity.pages || (row.page_receipts.length === identity.pages) !== (row.completed_at !== null) || !Number.isFinite(Date.parse(row.opened_at))) throw new Error(REWARDS_ERROR)
    row.page_receipts.forEach((page, index) => {
      if (page.page !== index || !Number.isFinite(Date.parse(page.at)) || Date.parse(page.at) < Date.parse(index ? row.page_receipts[index - 1].at : row.opened_at)) throw new Error(REWARDS_ERROR)
    })
    if (row.completed_at && row.completed_at !== row.page_receipts.at(-1)?.at && Date.parse(row.completed_at) !== Date.parse(row.page_receipts.at(-1)!.at)) throw new Error(REWARDS_ERROR)
  }
  const usage = usageRows as unknown as KidsUsageReceipt[]
  if (new Set(usage.map(row => `${row.session_id}:${row.sequence}`)).size !== usage.length || usage.some(row => typeof row.active !== 'boolean' || !Number.isInteger(row.sequence) || row.sequence < 1 || !Number.isFinite(Date.parse(row.received_at)))) throw new Error(REWARDS_ERROR)
  const settings = settingsResult.data as KidsGuardianSettings | null
  if (settings && (!settings.equipped || typeof settings.equipped !== 'object' || Array.isArray(settings.equipped))) throw new Error(REWARDS_ERROR)
  const state = projectKidsRewards({ courses: KIDS_COURSES, progress: curriculum.progress, quizzes: curriculum.quizzes, books, purchases: purchasesResult.data as KidsPurchaseReceipt[], usage, starts, settings, curriculum: curriculum.state, quizKeys: KIDS_UNIT_QUIZZES }, now)
  return { ...curriculum, books, usage, starts, state, curriculumState: curriculum.state }
}

export async function loadKidsRewards(childId: string): Promise<KidsRewardsState> {
  const now = new Date()
  try { return (await kidsRewardsContext(childId, now)).state }
  catch { return unavailableKidsRewards(now) }
}

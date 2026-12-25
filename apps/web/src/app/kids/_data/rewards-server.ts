// apps/web/src/app/kids/_data/rewards-server.ts
import 'server-only'
import type { SupabaseClient } from '@supabase/supabase-js'
import { kidsCurriculumContext } from './curriculum-server'
import { kstDate } from './curriculum'
import { KIDS_COURSES } from './catalog'
import { KIDS_UNIT_QUIZZES } from './quiz-catalog'
import { catalogCourse } from './bundles'
import { readNewestRows } from './word-memory-server'
import { createSupabaseBookReads, createSupabaseOutputConfirmations, mottoEventsFrom, type MottoReceipt } from './play-motto-db'
import type { MottoEvent } from './rewards'
import { currentStage, loadSchoolGrade } from './day-plan-server'
import type { BookReadRecord } from '@/lib/play-content/book-reads'
import { readingWeek } from '@/lib/play-content/reading-amount'
import { choiceShuffleSince } from './shuffle-since-server'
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

/** 보호자 네 칸 근거(§7.4). 한 출처라도 못 읽으면 undefined — 네 칸은 「아직 재지 않아요」로 남고 별·리포트 나머지는 그대로 간다. */
async function readMottoEvents(db: SupabaseClient, guardianId: string, childId: string): Promise<{ events: MottoEvent[]; bookReads: BookReadRecord[] } | undefined> {
  try {
    type Row = { activity_id: string; course_id: string; revision: string; response: { kind?: unknown; correct?: unknown; independent?: unknown; unseen?: unknown; heard?: unknown } | null; created_at: string }
    const [receipts, bookReads, confirmations] = await Promise.all([
      readNewestRows<Row>((from, to) => db.from('play_activity_receipts').select('activity_id,course_id,revision,response,created_at').eq('child_id', childId).eq('guardian_id', guardianId)
        .eq('response->>independent', 'true').eq('response->>unseen', 'true').order('created_at', { ascending: false }).order('activity_id', { ascending: false }).range(from, to)),
      createSupabaseBookReads(db, guardianId).list(childId),
      createSupabaseOutputConfirmations(db, guardianId).list(childId),
    ])
    const rows: MottoReceipt[] = receipts.rows.flatMap(row => typeof row.response?.kind === 'string'
      ? [{ activityId: row.activity_id, courseId: row.course_id, revision: row.revision, kind: row.response.kind, correct: typeof row.response.correct === 'boolean' ? row.response.correct : null, independent: row.response.independent === true, unseen: row.response.unseen === true, heard: row.response.heard === true, at: row.created_at }]
      : [])
    return { events: mottoEventsFrom(rows, bookReads, confirmations, choiceShuffleSince()), bookReads }
  } catch { return undefined }
}

export async function kidsRewardsContext(childId: string, now = new Date()) {
  if (!kidsRewardsEnabled()) throw new Error(REWARDS_ERROR)
  const curriculum = await kidsCurriculumContext(childId, now)
  const { db, guardianId } = curriculum
  const catalog = curriculum.catalog
  const courses = catalog?.courses ?? KIDS_COURSES
  const allCourses = [...courses, ...(catalog?.history?.flatMap(bundle => bundle.courses) ?? [])]
  const courseFor = (id: string, revision: string) => catalog ? catalogCourse(catalog, id, revision) : courses.find(course => course.id === id && course.revision === revision)
  const week = previousKstWeek(now)
  const monthStart=`${new Date(now.getTime()+9*3600000).toISOString().slice(0,7)}-01`
  const since = new Date(Math.min(Date.parse(`${week.from}T00:00:00+09:00`),Date.parse(`${monthStart}T00:00:00+09:00`)) - 30000).toISOString()
  const [settingsResult, purchasesResult, startsResult, bookRows, usageRows, motto, schoolGrade] = await Promise.all([
    db.from('kids_guardian_settings').select('*').eq('child_id', childId).eq('guardian_id', guardianId).maybeSingle(),
    db.from('kids_room_purchases').select('*', { count: 'exact' }).eq('child_id', childId).eq('guardian_id', guardianId),
    db.from('kids_course_starts').select('*', { count: 'exact' }).eq('child_id', childId).eq('guardian_id', guardianId),
    ownedRows(db, 'kids_book_reads', childId, guardianId),
    ownedRows(db, 'kids_usage_receipts', childId, guardianId, since),
    readMottoEvents(db, guardianId, childId),
    loadSchoolGrade(db, guardianId, childId),
  ])
  if (settingsResult.error || purchasesResult.error || startsResult.error || !Array.isArray(purchasesResult.data) || purchasesResult.count !== purchasesResult.data.length || !Array.isArray(startsResult.data) || startsResult.count !== startsResult.data.length) throw new Error(REWARDS_ERROR)
  for (const row of [...bookRows, ...usageRows, ...purchasesResult.data, ...startsResult.data, ...(settingsResult.data ? [settingsResult.data] : [])]) if (row.child_id !== childId || row.guardian_id !== guardianId) throw new Error(REWARDS_ERROR)
  const starts = startsResult.data as KidsCourseStart[]
  if (new Set(starts.map(row => row.course_id)).size !== starts.length || starts.some(row => !courseFor(row.course_id,row.revision) || !Number.isFinite(Date.parse(row.started_at)))) throw new Error(REWARDS_ERROR)
  const books = bookRows as unknown as KidsBookReceipt[]
  if (new Set(books.map(row => row.read_id)).size !== books.length) throw new Error(REWARDS_ERROR)
  for (const row of books) {
    const course = courseFor(row.course_id,row.revision)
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
  const resolvedCourses = courses.map(course => { const revision = curriculum.progress.find(row => row.course_id === course.id)?.revision ?? starts.find(row => row.course_id === course.id)?.revision; return revision ? allCourses.find(row => row.id === course.id && row.revision === revision) ?? course : course })
  const quizKeys=catalog?[...catalog.quizzes,...(catalog.history?.flatMap(bundle=>bundle.quizzes)??[])]:KIDS_UNIT_QUIZZES
  const mottoEvents = motto?.events
  const state = projectKidsRewards({ courses: resolvedCourses, progress: curriculum.progress, quizzes: curriculum.quizzes, books, purchases: purchasesResult.data as KidsPurchaseReceipt[], usage, starts, settings, curriculum: curriculum.state, quizKeys, ...(mottoEvents ? { mottoEvents } : {}), day: { stage: currentStage(curriculum.state.unitId, catalog?.islands), schoolGrade } }, now)
  // 읽은 양(§3.4) — 보호자 리포트에만. 별·시간 문·계단 계산(projectKidsRewards)에는 넣지 않는다.
  if (motto) state.report.reading = readingWeek(motto.bookReads, week.from, week.to, kstDate(now))
  return { ...curriculum, books, usage, starts, state, curriculumState: curriculum.state }
}

export async function loadKidsRewards(childId: string): Promise<KidsRewardsState> {
  const now = new Date()
  try { return (await kidsRewardsContext(childId, now)).state }
  catch { return unavailableKidsRewards(now) }
}

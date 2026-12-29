// apps/web/src/app/kids/_data/rewards-actions.ts
'use server'
import type { SupabaseClient } from '@supabase/supabase-js'
import { createAdminClient } from '@/lib/supabase/admin'
import { guardianClient, ownedChild, UUID } from './profiles'
import { kidsRewardsContext, kidsRewardsEnabled, loadKidsRewards, REWARDS_ERROR } from './rewards-server'
import { loadKidsCourse } from './load-course'
import { ROOM_ITEMS, kidsBookIdentity, type DailyLimit, type KidsRewardsState, type KidsTimeBudget, type RoomSlot } from './rewards'
import { playBundlesEnabled } from './bundle-server'
import { markDailyLimitChosen } from './day-plan-server'
import { requireGuardianGrant } from './guardian-grant'

/** Every service invocation is preceded by cookie authentication + owned child validation. */
async function write(guardianId: string, childId: string, args: Record<string, unknown>) {
  const { db, guardianId: current } = await guardianClient()
  if (current !== guardianId) throw new Error(REWARDS_ERROR)
  await ownedChild(db, current, childId)
  const service = createAdminClient() as unknown as SupabaseClient
  const { data, error } = await service.rpc(playBundlesEnabled() ? 'play_rewards_write' : 'kids_rewards_write', { p_guardian: current, p_child: childId, ...args })
  if (error) throw new Error('기록을 저장하지 못했어요. 같은 동작으로 다시 확인해 주세요.')
  return data
}
async function confirmed(childId: string, guardianId: string) {
  const actual = await kidsRewardsContext(childId)
  if (actual.guardianId !== guardianId) throw new Error(REWARDS_ERROR)
  return actual
}

export async function reloadKidsRewards(childId: string): Promise<KidsRewardsState> { return loadKidsRewards(childId) }

export async function beginKidsCourse(childId: string, courseId: string, revision: string): Promise<void> {
  const context = await kidsRewardsContext(childId)
  const { course } = await loadKidsCourse(courseId, revision, childId)
  if (!course || course.revision !== revision || context.curriculumState.status !== 'course' || context.curriculumState.courseId !== courseId) throw new Error(REWARDS_ERROR)
  if (context.starts.some(row => row.course_id === courseId && row.revision === revision)) return
  if (!context.state.timeBudget.mayContinueCourse) throw new Error(REWARDS_ERROR)
  await write(context.guardianId, childId, { p_operation: 'course_begin', p_key: courseId, p_revision: revision })
  const actual = await confirmed(childId, context.guardianId)
  if (!actual.starts.some(row => row.course_id === courseId && row.revision === revision)) throw new Error(REWARDS_ERROR)
}

export async function purchaseKidsRoomItem(childId: string, itemId: string): Promise<KidsRewardsState> {
  const context = await kidsRewardsContext(childId)
  const item = ROOM_ITEMS.find(item => item.id === itemId)
  if (!item) throw new Error(REWARDS_ERROR)
  if (context.state.purchasedItemIds.includes(itemId)) return context.state
  if (context.state.balance < item.price) throw new Error('별이 조금 더 모이면 함께 꾸며요.')
  await write(context.guardianId, childId, { p_operation: 'purchase', p_key: itemId })
  const actual = await confirmed(childId, context.guardianId)
  if (!actual.state.purchasedItemIds.includes(itemId)) throw new Error(REWARDS_ERROR)
  return actual.state
}

export async function equipKidsRoomItem(childId: string, itemId: string | null, slot: RoomSlot): Promise<KidsRewardsState> {
  const context = await kidsRewardsContext(childId)
  if (!['seat', 'lamp', 'rug'].includes(slot) || (itemId !== null && (!ROOM_ITEMS.some(item => item.id === itemId && item.slot === slot) || !context.state.purchasedItemIds.includes(itemId)))) throw new Error(REWARDS_ERROR)
  await write(context.guardianId, childId, { p_operation: 'equip', p_key: itemId, p_revision: slot })
  const actual = await confirmed(childId, context.guardianId)
  if ((actual.state.equipped[slot] ?? null) !== itemId) throw new Error(REWARDS_ERROR)
  return actual.state
}

export async function setKidsDailyLimit(childId: string, minutes: DailyLimit): Promise<KidsRewardsState> {
  const context = await kidsRewardsContext(childId)
  if (![15, 30, 45].includes(minutes)) throw new Error(REWARDS_ERROR)
  // 보호자 설정 — 숫자 관문만으로는 열리지 않는다. 재확인 권한이 이 보호자 것이어야 한다(R64 검수 01).
  await requireGuardianGrant(context.guardianId)
  await write(context.guardianId, childId, { p_operation: 'limit', p_index: minutes })
  // 보호자가 직접 고른 값이 구간 기본(§3.2)보다 앞선다 — 표시 RPC 가 없는 옛 DB 에서는 조용히 넘긴다.
  await markDailyLimitChosen((await guardianClient()).db, childId)
  const actual = await confirmed(childId, context.guardianId)
  if (actual.state.timeBudget.limitMinutes !== minutes) throw new Error(REWARDS_ERROR)
  return actual.state
}

async function bookContext(childId: string, courseId: string, revision: string, readId: string) {
  if (!UUID.test(readId)) throw new Error(REWARDS_ERROR)
  const context = await kidsRewardsContext(childId)
  const { course } = await loadKidsCourse(courseId, revision, childId)
  const progress = context.progress.find(row => row.course_id === courseId && row.revision === revision)
  if (!course || course.revision !== revision || (!playBundlesEnabled() && context.curriculumState.courseId !== courseId && (!progress || progress.activity_index < course.activities.findIndex(activity => activity.kind === 'book')))) throw new Error(REWARDS_ERROR)
  const identity = kidsBookIdentity(course)
  const existing = context.books.find(row => row.read_id === readId)
  if (existing && (existing.course_id !== courseId || existing.revision !== revision || existing.book_id !== identity.bookId)) throw new Error(REWARDS_ERROR)
  return { ...context, identity, existing, progress, bookIndex: course.activities.findIndex(activity => activity.kind === 'book') }
}

export async function beginKidsBookRead(childId: string, courseId: string, revision: string, readId: string): Promise<{ readId: string; pageIndex: number }> {
  const context = await bookContext(childId, courseId, revision, readId)
  const matching = context.books.filter(row => row.course_id === courseId && row.revision === revision && row.book_id === context.identity.bookId)
    .sort((a, b) => Date.parse(b.opened_at) - Date.parse(a.opened_at) || b.read_id.localeCompare(a.read_id))
  // Exact request replay wins. Otherwise resume the latest unfinished read of this course only.
  // A completed final book can still be waiting for its separate course completion receipt.
  const resume = context.existing ?? matching.find(row => row.completed_at === null)
    ?? (context.progress?.activity_index === context.bookIndex ? matching.find(row => row.completed_at !== null) : undefined)
  if (resume) return { readId: resume.read_id, pageIndex: Math.min(resume.page_receipts.length, context.identity.pages - 1) }
  if (context.progress?.activity_index !== context.bookIndex && !context.state.timeBudget.mayStartFreeActivity) throw new Error('오늘은 여기까지, 내일 또 만나요.')
  await write(context.guardianId, childId, { p_operation: 'book_begin', p_key: courseId, p_revision: revision, p_reference: readId })
  const actual = await confirmed(childId, context.guardianId)
  const saved = actual.books.find(row => row.read_id === readId && row.course_id === courseId && row.revision === revision && row.book_id === context.identity.bookId)
  if (!saved) throw new Error(REWARDS_ERROR)
  return { readId: saved.read_id, pageIndex: Math.min(saved.page_receipts.length, context.identity.pages - 1) }
}

export async function recordKidsBookPage(childId: string, courseId: string, revision: string, readId: string, pageIndex: number): Promise<KidsRewardsState> {
  const context = await bookContext(childId, courseId, revision, readId)
  if (!context.existing || !Number.isInteger(pageIndex) || pageIndex < 0 || pageIndex >= context.identity.pages || pageIndex > context.existing.page_receipts.length) throw new Error(REWARDS_ERROR)
  if (pageIndex < context.existing.page_receipts.length) return context.state
  await write(context.guardianId, childId, { p_operation: 'book_page', p_key: courseId, p_revision: revision, p_reference: readId, p_index: pageIndex })
  const actual = await confirmed(childId, context.guardianId)
  if (!actual.books.some(row => row.read_id === readId && row.page_receipts.length > pageIndex)) throw new Error(REWARDS_ERROR)
  return actual.state
}

export async function beginKidsUsage(childId: string, sessionId: string): Promise<{ sessionId: string; nextSequence: number }> {
  if (!kidsRewardsEnabled() || !UUID.test(sessionId)) throw new Error(REWARDS_ERROR)
  const { db, guardianId } = await guardianClient()
  await ownedChild(db, guardianId, childId)
  const result = await write(guardianId, childId, { p_operation: 'usage_begin', p_reference: sessionId })
  if (!result || result.sessionId !== sessionId || !Number.isInteger(result.nextSequence) || result.nextSequence < 1) throw new Error(REWARDS_ERROR)
  return { sessionId: result.sessionId, nextSequence: result.nextSequence }
}

export async function recordKidsUsage(childId: string, sessionId: string, sequence: number, active: boolean): Promise<KidsTimeBudget> {
  if (!kidsRewardsEnabled() || !UUID.test(sessionId) || !Number.isInteger(sequence) || sequence < 1 || sequence > 1000000 || typeof active !== 'boolean') throw new Error(REWARDS_ERROR)
  const { db, guardianId } = await guardianClient()
  await ownedChild(db, guardianId, childId)
  await write(guardianId, childId, { p_operation: 'usage_tick', p_reference: sessionId, p_index: sequence, p_active: active })
  // Confirm the raw dedup key using the normal owner-bound client, not an RPC ack alone.
  const saved = await db.from('kids_usage_receipts').select('active').eq('guardian_id', guardianId).eq('child_id', childId).eq('session_id', sessionId).eq('sequence', sequence).maybeSingle()
  if (saved.error || saved.data?.active !== active) throw new Error(REWARDS_ERROR)
  return (await confirmed(childId, guardianId)).state.timeBudget
}

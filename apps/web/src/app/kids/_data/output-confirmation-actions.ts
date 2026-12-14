'use server'
// apps/web/src/app/kids/_data/output-confirmation-actions.ts
// 보호자 「들었어요」(PLAY_MOTTO_DESIGN §7.3) — 보호자 본인 아이인지 확인한 뒤 확인 표시만 쓴다. 소리는 받지 않는다(인자에 없다).
import { guardianClient, ownedChild, UUID } from './profiles'
import { createSupabaseOutputConfirmations } from './play-motto-db'
import { validCoursePair } from '@/lib/play-content/output-confirmations'

const ID = /^[a-zA-Z0-9:_-]{1,120}$/

async function port(childId: string) {
  if (!UUID.test(childId)) throw new Error('잘못된 요청이에요.')
  const { db, guardianId } = await guardianClient()
  await ownedChild(db, guardianId, childId)
  return createSupabaseOutputConfirmations(db, guardianId)
}

export async function confirmPlayOutput(childId: string, clipId: string, activityId: string, word?: string, course?: { courseId: string; revision: string }): Promise<{ confirmed: true }> {
  if (typeof clipId !== 'string' || !ID.test(clipId) || typeof activityId !== 'string' || !ID.test(activityId) || (word !== undefined && typeof word !== 'string')) throw new Error('잘못된 요청이에요.')
  const pair = course ? { courseId: course.courseId, revision: course.revision } : {}
  if (!validCoursePair(pair)) throw new Error('잘못된 요청이에요.')
  // 시각은 서버가 정한다(클라이언트 값을 믿지 않는다).
  await (await port(childId)).confirm({ childId, clipId, activityId, ...pair, ...(word ? { word } : {}), at: new Date().toISOString() })
  return { confirmed: true }
}

export async function playOutputConfirmed(childId: string, clipId: string): Promise<boolean> {
  if (typeof clipId !== 'string' || !ID.test(clipId)) return false
  return (await port(childId)).isConfirmed(childId, clipId)
}
